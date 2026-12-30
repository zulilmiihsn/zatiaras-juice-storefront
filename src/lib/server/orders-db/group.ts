import type { OrderState } from '$lib/core/contracts';
import { expireStale } from './lifecycle';
import { fromRow, type Row, type StoredOrder } from './types';
import { availableCode } from './unique-code';

// Review adalah operasi terpisah dalam lingkup outlet. Tidak ada konfirmasi penjualan atau pembayaran di sini.
export async function reviewGroupOrder(
	db: D1Database,
	id: string,
	outletId: string,
	decision: 'APPROVED' | 'REJECTED',
	available: { CASHIER: boolean; GATEWAY: boolean },
	stillAvailable: (order: StoredOrder, paymentStartedAt: number) => Promise<boolean>
): Promise<
	| { ok: true; state: OrderState; at: number }
	| {
			ok: false;
			error: 'not_found' | 'illegal_transition' | 'menu_changed' | 'payment_unavailable' | 'busy';
	  }
> {
	const approve = decision === 'APPROVED';
	await expireStale(db, outletId, Date.now());
	const read = () =>
		db
			.prepare('SELECT * FROM orders WHERE id=? AND outlet_id=? AND pickup_at IS NOT NULL')
			.bind(id, outletId)
			.first<Row>();
	const row = await read();
	if (!row || !row.pickup_at || !row.group_whatsapp) return { ok: false, error: 'not_found' };
	const target = approve
		? row.payment_mode === 'CASHIER'
			? 'AWAITING_CASHIER'
			: 'PENDING_PAYMENT'
		: 'REJECTED';
	if (approve && (row.payment_mode === 'KIOSK_QRIS' || !available[row.payment_mode])) {
		return { ok: false, error: 'payment_unavailable' };
	}
	if (row.state === target)
		return { ok: true, state: target, at: row.payment_started_at ?? row.created_at };
	if (row.state !== 'PENDING_APPROVAL') return { ok: false, error: 'illegal_transition' };
	const paymentStartedAt = Date.now();
	if (
		approve &&
		!(await stillAvailable(
			{
				...fromRow(row),
				group: { pickupAt: row.pickup_at, whatsapp: row.group_whatsapp }
			},
			paymentStartedAt
		))
	) {
		const current = await read();
		if (current?.state === target)
			return { ok: true, state: target, at: current.payment_started_at ?? current.created_at };
		return { ok: false, error: 'menu_changed' };
	}
	for (let attempt = 0; attempt < 8; attempt++) {
		const code = target === 'AWAITING_CASHIER' ? await availableCode(db, outletId, row.total) : 0;
		if (code === null) return { ok: false, error: 'busy' };
		const now = Date.now();
		const guard = "id=? AND outlet_id=? AND state='PENDING_APPROVAL' AND pickup_at>?";
		try {
			const [, changed] = await db.batch([
				db
					.prepare(
						`INSERT INTO order_events (order_id,from_state,to_state,at) SELECT id,state,?,? FROM orders WHERE ${guard}`
					)
					.bind(target, now, id, outletId, now),
				db
					.prepare(
						`UPDATE orders SET state=?,updated_at=?,payment_started_at=?,unique_code=? WHERE ${guard}`
					)
					.bind(target, now, approve ? paymentStartedAt : null, code, id, outletId, now)
			]);
			if (changed.meta.changes)
				return { ok: true, state: target, at: approve ? paymentStartedAt : now };
			const current = await read();
			if (current?.state === target)
				return { ok: true, state: target, at: current.payment_started_at ?? now };
			return { ok: false, error: 'illegal_transition' };
		} catch (error) {
			if (
				!(error instanceof Error) ||
				!/UNIQUE constraint failed: (?:orders\.outlet_id\b|index 'uq_orders_open_code')/i.test(
					error.message
				)
			)
				throw error;
		}
	}
	return { ok: false, error: 'busy' };
}
