import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { OrderState } from '$lib/core/contracts';
import { getOutlet, isValidOutletId } from '$lib/core/outlets';
import { hasQrisOrSim } from '$lib/core/checkout-gate';
import { gatewayConfig, simulationEnabled, startQris } from '$lib/server/qris';
import { checkCartStock, getLiveMenu, releaseStock, stockReservation } from '$lib/server/pos-menu';
import { resolveMenu } from '$lib/server/pos-binding';
import { priceOrder } from '$lib/core/order-pricing';
import {
	getPublicOrder,
	listOpenCarts,
	moveState,
	reviewGroupOrder,
	STAFF_TARGETS
} from '$lib/server/orders-db';
import { serverEnv } from '$lib/server/secrets';
import { isOrderCode } from '$lib/core/order-code';
import { posAuthorized } from '../../../_auth';
import { notifyCustomer, notifyPayment, notifyPos } from '$lib/server/order-events';

// POS mengubah status pesanan web: CONFIRMED (Terima, uang QRIS cocok), CANCELLED (Tolak),
// lalu PREPARING / READY / COMPLETED mengikuti antrean POS. Body: { outletId, to, queueNumber? }.
// queueNumber = nomor antrean harian POS; disimpan sekali agar pelanggan melihat nomor yang sama.
export const POST: RequestHandler = async ({ request, params, platform }) => {
	const env = serverEnv(platform);
	if (!posAuthorized(request, env)) return json({ error: 'unauthorized' }, { status: 401 });
	const db = env?.DB;
	if (!env || !db) return json({ error: 'orders_unavailable' }, { status: 503 });
	if (!isOrderCode(params.id)) return json({ error: 'not_found' }, { status: 404 });
	let body: { outletId?: unknown; to?: unknown; queueNumber?: unknown; sale?: unknown };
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
		const simulation = simulationEnabled(env, url.hostname);
		const cashier = hasQrisOrSim(getOutlet(outletId), simulation);
		let reserved: ReturnType<typeof stockReservation> | undefined;
		const result = await reviewGroupOrder(
			db,
			params.id,
			outletId,
			body.to,
			{ CASHIER: cashier, GATEWAY: Boolean(config) },
			async (order, paymentStartedAt) => {
				const live = await getLiveMenu(env, outletId, { forCheckout: true });
				if (!live || !order.group) return false;
				if (cashier && !simulation && !live.webOrderIntake) return false;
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
				if (!result.ok || result.total !== order.total) return false;
				if (live.stockMode === 'ignored') return true;
				const open = await listOpenCarts(db, outletId, Date.now());
				const request = stockReservation(paymentStartedAt, params.id);
				if ((await checkCartStock(env, live, result.items, open, request)) !== 'available')
					return false;
				reserved = request;
				return true;
			}
		);
		if (!result.ok) {
			if (reserved) await releaseStock(env, outletId, reserved);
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
				const status = await startQris(db, config, params.id);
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
	let sale: { committedAt: number; total: number } | undefined;
	if (body.sale !== undefined) {
		const receipt = body.sale;
		if (
			to !== 'CONFIRMED' ||
			!receipt ||
			typeof receipt !== 'object' ||
			!('committedAt' in receipt) ||
			!('total' in receipt) ||
			typeof receipt.committedAt !== 'number' ||
			!Number.isSafeInteger(receipt.committedAt) ||
			typeof receipt.total !== 'number' ||
			!Number.isSafeInteger(receipt.total) ||
			receipt.total <= 0
		)
			return json({ error: 'bad_request' }, { status: 400 });
		sale = { committedAt: receipt.committedAt, total: receipt.total };
	}
	if (
		queue !== undefined &&
		!(Number.isSafeInteger(queue) && (queue as number) >= 1 && (queue as number) <= 99999)
	) {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const res = await moveState(
		db,
		params.id,
		body.outletId,
		to,
		Date.now(),
		typeof queue === 'number' ? queue : undefined,
		sale
	);
	if (res === 'not_found') return json({ error: 'not_found' }, { status: 404 });
	if (res === 'illegal') {
		// Konfirmasi POS yang terlambat tidak boleh dikira transisi yang sudah diterapkan.
		const current = await getPublicOrder(db, params.id);
		const progress: OrderState[] = ['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];
		if (
			current?.outletId === body.outletId &&
			progress.includes(to) &&
			progress.indexOf(current.state) >= progress.indexOf(to) &&
			(queue === undefined || current.queueNumber === queue)
		) {
			return json({ ok: true }, { headers: { 'cache-control': 'no-store' } });
		}
		if (
			(current?.paymentMode === 'KIOSK_QRIS' || current?.paymentMode === 'CASHIER') &&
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
