import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { OrderState } from '$lib/core/contracts';
import { isValidOutletId } from '$lib/core/outlets';
import { gatewayConfig, simulationEnabled, startQris } from '$lib/server/qris';
import { getLiveMenu } from '$lib/server/pos-menu';
import { resolveMenu } from '$lib/server/pos-binding';
import { priceOrder } from '$lib/core/order-pricing';
import { getPublicOrder, moveState, reviewGroupOrder, STAFF_TARGETS } from '$lib/server/orders-db';
import type { ServerEnv } from '$lib/server/staff-session';
import { posAuthorized } from '../../../_auth';
import { notifyCustomer, notifyPayment, notifyPos } from '$lib/server/order-events';

// POS mengubah status pesanan web: CONFIRMED (Terima, uang QRIS cocok), CANCELLED (Tolak),
// lalu PREPARING / READY / COMPLETED mengikuti antrean POS. Body: { outletId, to, queueNumber? }.
// queueNumber = nomor antrean harian POS; disimpan sekali agar pelanggan melihat nomor yang sama.
export const POST: RequestHandler = async ({ request, params, platform }) => {
	const env = platform?.env as unknown as ServerEnv | undefined;
	if (!posAuthorized(request, env)) return json({ error: 'unauthorized' }, { status: 401 });
	if (!env?.DB) return json({ error: 'orders_unavailable' }, { status: 503 });
	if (!/^ZT-[A-Z2-9]{6}$/.test(params.id)) return json({ error: 'not_found' }, { status: 404 });
	let body: { outletId?: unknown; to?: unknown; queueNumber?: unknown };
	try {
		const parsed = (await request.json()) as unknown;
		if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
			return json({ error: 'bad_request' }, { status: 400 });
		}
		body = parsed as typeof body;
	} catch {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const to = body.to as OrderState;
	if (
		typeof body.outletId !== 'string' ||
		!isValidOutletId(body.outletId) ||
		(body.to !== 'APPROVED' && body.to !== 'REJECTED' && !STAFF_TARGETS.includes(to))
	) {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	if (body.to === 'APPROVED' || body.to === 'REJECTED') {
		if (body.queueNumber !== undefined) return json({ error: 'bad_request' }, { status: 400 });
		const outletId = body.outletId;
		const url = new URL(request.url);
		const config = gatewayConfig(env, url);
		const mode = config ? 'GATEWAY' : simulationEnabled(env, url.hostname) ? 'CASHIER' : null;
		const result = await reviewGroupOrder(
			env.DB,
			params.id,
			outletId,
			body.to,
			mode,
			async (order) => {
				const live = await getLiveMenu(env, outletId, { forCheckout: true });
				if (!live || !order.group) return false;
				const result = priceOrder(
					{
						outletId,
						name: order.name,
						group: order.group,
						items: order.items.map((it) => ({
							...it,
							slug: it.menuItemId.startsWith('pos:') ? undefined : it.menuItemId,
							expectedUnitPrice: it.unitPrice,
							addOnIds: it.addOns?.map((extra) => extra.id)
						}))
					},
					new Date(),
					live,
					await resolveMenu(env, live)
				);
				return result.ok && result.total === order.total;
			}
		);
		if (!result.ok) {
			const status = {
				not_found: 404,
				illegal_transition: 409,
				menu_changed: 409,
				payment_unavailable: 503,
				busy: 503
			};
			return json({ error: result.error }, { status: status[result.error] });
		}
		if (result.state === 'PENDING_PAYMENT' && config) {
			try {
				const status = await startQris(env.DB, config, params.id);
				if (status === 'paid') notifyPayment(platform, params.id, outletId);
				if (status === 'expired') {
					notifyCustomer(platform, params.id);
					notifyPos(platform, outletId);
					return json({ error: 'payment_expired' }, { status: 409 });
				}
			} catch {
				notifyCustomer(platform, params.id);
				notifyPos(platform, outletId);
				return json({ error: 'payment_unavailable' }, { status: 503 });
			}
		}
		notifyCustomer(platform, params.id);
		notifyPos(
			platform,
			outletId,
			result.state === 'AWAITING_CASHIER' ? { id: params.id, readyAt: result.at } : undefined
		);
		return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
	}
	const queue = body.queueNumber;
	if (
		queue !== undefined &&
		!(Number.isSafeInteger(queue) && (queue as number) >= 1 && (queue as number) <= 99999)
	) {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const res = await moveState(
		env.DB,
		params.id,
		body.outletId,
		to,
		Date.now(),
		typeof queue === 'number' ? queue : undefined
	);
	if (res === 'not_found') return json({ error: 'not_found' }, { status: 404 });
	if (res === 'illegal') {
		// A late POS confirmation must not be mistaken for a transition already applied.
		const current = await getPublicOrder(env.DB, params.id);
		if (
			current?.paymentMode === 'KIOSK_QRIS' &&
			to !== 'CANCELLED' &&
			(current.state === 'EXPIRED' || current.state === 'CANCELLED')
		)
			return json({ error: 'order_closed' }, { status: 410 });
		return json({ error: 'illegal_transition' }, { status: 409 });
	}
	notifyCustomer(platform, params.id);
	if (to === 'CONFIRMED' || to === 'CANCELLED') notifyPos(platform, body.outletId);
	return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
};
