import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isValidOutletId } from '$lib/core/outlets';
import { priceOrder, type OrderRequest } from '$lib/core/order-pricing';
import {
	createOrder,
	findCheckout,
	type CheckoutIdentity,
	type CreateResult
} from '$lib/server/orders-db';
import { getLiveMenu } from '$lib/server/pos-menu';
import { resolveMenu } from '$lib/server/pos-binding';
import type { ServerEnv } from '$lib/server/staff-session';
import { gatewayConfig, simulationEnabled, startQris } from '$lib/server/qris';
import { notifyCustomer, notifyPos } from '$lib/server/order-events';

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
	const { id, total, uniqueCode, payTotal, expiresAt, items, pickupNote, note, name, paymentMode } =
		result;
	if (paymentMode === 'GATEWAY') {
		if (!config || !env.DB) return json({ error: 'payment_unavailable' }, { status: 503 });
		try {
			const status = await startQris(env.DB, config, id);
			if (status === 'paid') {
				notifyCustomer(platform, id);
				notifyPos(platform, outletId);
			}
			if (status === 'expired') return json({ error: 'payment_expired' }, { status: 409 });
		} catch {
			console.error('[qris] Pembuatan pembayaran belum terkonfirmasi', { id });
			return json({ error: 'payment_unavailable' }, { status: 503 });
		}
	}
	return json(
		{ id, total, uniqueCode, payTotal, expiresAt, items, pickupNote, note, name, paymentMode },
		{ headers: { 'cache-control': 'no-store' } }
	);
}

async function fingerprint(body: OrderRequest): Promise<string> {
	// Field order in the JSON object may differ on resend. Preserve the order of lines.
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
					item?.expectedUnitPrice
				])
			: null
	]);
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

// Pelanggan membuat pesanan. Harga dihitung ulang di server; id dibuat server.
export const POST: RequestHandler = async ({ request, platform }) => {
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
	const gateway = gatewayConfig(env, url);
	if (!gateway && !simulationEnabled(env, url.hostname)) {
		return json({ error: 'payment_unavailable' }, { status: 503 });
	}
	const key = request.headers.get('idempotency-key');
	if (gateway && !key) return json({ error: 'idempotency_key_required' }, { status: 400 });
	let identity: CheckoutIdentity | undefined;
	if (key !== null) {
		if (!/^[A-Za-z0-9_-]{16,128}$/.test(key))
			return json({ error: 'bad_request' }, { status: 400 });
		identity = { key, fingerprint: await fingerprint(body) };
		const replay = await findCheckout(env.DB, identity);
		if (replay) return checkoutResponse(replay, env, gateway, platform, outletId);
	}
	const now = new Date();
	const live = await getLiveMenu(env, outletId, { forCheckout: true });
	const priced = priceOrder(body, now, live, live ? await resolveMenu(env, live) : undefined);
	if (!priced.ok) {
		return json(
			{ error: priced.error },
			{
				status:
					priced.error === 'ordering_closed' ? 503 : priced.error === 'price_changed' ? 409 : 400
			}
		);
	}
	const made = await createOrder(
		env.DB,
		{
			identity,
			paymentMode: gateway ? 'GATEWAY' : 'CASHIER',
			outletId,
			name: priced.name,
			pickupNote: priced.pickupNote,
			note: priced.note,
			total: priced.total,
			items: priced.items
		},
		now.getTime()
	);
	if (made.ok && made.paymentMode === 'CASHIER') notifyPos(platform, outletId);
	return checkoutResponse(made, env, gateway, platform, outletId);
};
