import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getOutlet, isValidOutletId } from '$lib/core/outlets';
import { hasQrisOrSim } from '$lib/core/checkout-gate';
import { priceOrder, type OrderRequest } from '$lib/core/order-pricing';
import {
	admitVisitor,
	AWAITING_TTL_MS,
	createOrder,
	findCheckout,
	type CheckoutIdentity,
	type CreateResult
} from '$lib/server/orders-db';
import { getLiveMenu } from '$lib/server/pos-menu';
import { resolveMenu } from '$lib/server/pos-binding';
import type { ServerEnv } from '$lib/server/secrets';
import { gatewayConfig, simulationEnabled, startQris } from '$lib/server/qris';
import { notifyPayment, notifyPos } from '$lib/server/order-events';
import { MIN_GROUP_ORDER_TOTAL } from '$lib/group/limits';
import { KIOSK_COOKIE, kioskSecret, readKioskSession } from '$lib/server/kiosk-session';

const MAX_BODY_BYTES = 16_384;

async function checkoutResponse(
	result: CreateResult,
	env: ServerEnv,
	config: ReturnType<typeof gatewayConfig>,
	platform: App.Platform | undefined,
	outletId: string
) {
	if (!result.ok) {
		const status = { busy: 503, rate_limited: 429, idempotency_conflict: 409 };
		return json({ error: result.error }, { status: status[result.error] });
	}
	const {
		state,
		id,
		total,
		uniqueCode,
		payTotal,
		expiresAt,
		items,
		pickupNote,
		note,
		name,
		paymentMode
	} = result;
	if (paymentMode === 'GATEWAY' && !result.group) {
		if (!config || !env.DB) return json({ error: 'payment_unavailable' }, { status: 503 });
		try {
			const status = await startQris(env.DB, config, id);
			if (status === 'paid') notifyPayment(platform, id, outletId);
			if (status === 'expired') return json({ error: 'payment_expired' }, { status: 409 });
		} catch {
			console.error('[qris] Pembuatan pembayaran belum terkonfirmasi', { id });
			return json({ error: 'payment_unavailable' }, { status: 503 });
		}
	}
	return json(
		{
			state,
			id,
			total,
			uniqueCode,
			payTotal,
			expiresAt,
			items,
			pickupNote,
			note,
			name,
			paymentMode
		},
		{ headers: { 'cache-control': 'no-store' } }
	);
}

async function fingerprint(body: OrderRequest): Promise<string> {
	// Urutan field di objek JSON bisa berbeda saat dikirim ulang. Pertahankan urutan baris.
	const input = JSON.stringify([
		body.outletId,
		body.name,
		body.note ?? '',
		body.pickupChoiceId,
		Array.isArray(body.items)
			? body.items.map((item) => [
					item?.slug,
					item?.posProductId,
					item?.qty,
					item?.size,
					item?.sweet,
					item?.ice,
					item?.expectedUnitPrice,
					// Fingerprint keranjang lama tanpa kustomisasi harus tetap bisa di-replay.
					...(item?.addOnIds !== undefined || item?.note !== undefined
						? [
								Array.isArray(item?.addOnIds) && item.addOnIds.every((id) => typeof id === 'string')
									? [...item.addOnIds].sort()
									: item?.addOnIds,
								item?.note
							]
						: [])
				])
			: null,
		...(body.group !== undefined ? [[body.group?.whatsapp, body.group?.pickupAt]] : []),
		...(body.whatsapp !== undefined ? [['whatsapp', body.whatsapp]] : []),
		...(body.pickupAt !== undefined ? [['pickupAt', body.pickupAt]] : [])
	]);
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Pelanggan membuat pesanan. Harga dihitung ulang di server; id dibuat server.
export const POST: RequestHandler = async ({ request, platform, cookies }) => {
	const env = platform?.env as unknown as ServerEnv | undefined;
	if (!env?.DB) return json({ error: 'orders_unavailable' }, { status: 503 });

	const contentLength = Number(request.headers.get('content-length') ?? 0);
	if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
		return json({ error: 'bad_request' }, { status: 413 });
	}

	let body: OrderRequest;
	try {
		const bytes = await request.arrayBuffer();
		if (bytes.byteLength > MAX_BODY_BYTES) return json({ error: 'bad_request' }, { status: 413 });
		const parsed = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return json({ error: 'bad_request' }, { status: 400 });
		}
		body = parsed as OrderRequest;
	} catch {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const outletId = String(body.outletId ?? '');
	if (!isValidOutletId(outletId)) return json({ error: 'outlet_invalid' }, { status: 400 });

	const url = new URL(request.url);
	const sessionId = request.headers.get('x-kiosk-session');
	let kiosk;
	if (sessionId !== null) {
		const secret = kioskSecret(env, url);
		if (!secret) return json({ error: 'kiosk_unavailable' }, { status: 503 });
		if (request.headers.get('origin') !== url.origin || body.outletId !== outletId)
			return json({ error: 'kiosk_invalid' }, { status: 403 });
		kiosk = await readKioskSession(
			secret,
			cookies.get(KIOSK_COOKIE),
			outletId,
			sessionId,
			request.headers.get('x-kiosk-menu')
		);
		if (!kiosk) return json({ error: 'kiosk_invalid' }, { status: 403 });
	}
	const gateway = gatewayConfig(env, url);
	// QRIS kiosk dibayar di kasir dan dikonfirmasi kasir, bukan lewat callback gateway.
	const simulation = simulationEnabled(env, url.hostname);
	const cashier = hasQrisOrSim(getOutlet(outletId), simulation);
	const paymentMode = kiosk ? 'KIOSK_QRIS' : cashier ? 'CASHIER' : gateway ? 'GATEWAY' : null;
	const key = request.headers.get('idempotency-key');
	if ((paymentMode === 'GATEWAY' || body.group !== undefined) && !key)
		return json({ error: 'idempotency_key_required' }, { status: 400 });
	let identity: CheckoutIdentity | undefined;
	if (kiosk) {
		// Checkout key yang unik membatasi satu scan untuk satu pesanan, bahkan pada retry bersamaan.
		identity = { key: kiosk.key, fingerprint: await fingerprint(body) };
	} else if (key !== null) {
		if (!/^[A-Za-z0-9_-]{16,128}$/.test(key))
			return json({ error: 'bad_request' }, { status: 400 });
		identity = { key, fingerprint: await fingerprint(body) };
	}
	if (identity) {
		const replay = await findCheckout(env.DB, identity);
		if (replay) return checkoutResponse(replay, env, gateway, platform, outletId);
	}
	if (!paymentMode) return json({ error: 'payment_unavailable' }, { status: 503 });
	if (kiosk && kiosk.checkoutUntil <= Date.now())
		return json({ error: 'kiosk_expired' }, { status: 410 });
	const live = await getLiveMenu(env, outletId, { forCheckout: true });
	if ((kiosk || (cashier && !simulation)) && !live?.webOrderIntake)
		return json({ error: 'ordering_closed' }, { status: 503 });
	const resolved = live ? await resolveMenu(env, live) : undefined;
	const now = new Date();
	if (kiosk && kiosk.checkoutUntil <= now.getTime())
		return json({ error: 'kiosk_expired' }, { status: 410 });
	const priced = priceOrder(body, now, live, resolved, kiosk ? 'KIOSK' : 'WEB');
	if (!priced.ok) {
		return json(
			{ error: priced.error },
			{
				status:
					priced.error === 'ordering_closed'
						? 503
						: priced.error === 'price_changed' || priced.error === 'add_on_unavailable'
							? 409
							: 400
			}
		);
	}
	if (priced.group && priced.total < MIN_GROUP_ORDER_TOTAL) {
		return json({ error: 'group_minimum_not_met' }, { status: 400 });
	}
	// Cloudflare selalu menimpa header ini, jadi pengunjung tidak bisa memalsukannya.
	const ip = request.headers.get('cf-connecting-ip');
	const secret = env.POS_API_TOKEN?.trim();
	if (
		ip &&
		secret &&
		!(await admitVisitor(env.DB, secret, ip, kiosk ? 'KIOSK' : 'WEB', now.getTime()))
	)
		return json({ error: 'rate_limited' }, { status: 429 });
	const made = await createOrder(
		env.DB,
		{
			identity,
			paymentMode,
			outletId,
			name: priced.name,
			whatsapp: priced.whatsapp,
			group: priced.group,
			pickupNote: priced.pickupNote,
			note: priced.note,
			total: priced.total,
			items: priced.items
		},
		now.getTime()
	);
	if (made.ok && made.state === 'PENDING_APPROVAL') notifyPos(platform, outletId);
	else if (made.ok && made.state === 'AWAITING_CASHIER') {
		notifyPos(platform, outletId, { id: made.id, readyAt: made.expiresAt - AWAITING_TTL_MS });
	}
	return checkoutResponse(made, env, gateway, platform, outletId);
};
