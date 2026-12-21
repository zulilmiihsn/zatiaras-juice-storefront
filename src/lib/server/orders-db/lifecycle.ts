import type { OrderState } from '$lib/core/contracts';
import { AWAITING_TTL_MS, RETAIN_MS, staffCanMove } from './types';

export async function expireStale(db: D1Database, outletId: string, now: number): Promise<void> {
	await db
		.prepare(
			`UPDATE orders SET state = 'EXPIRED', updated_at = ? WHERE outlet_id = ? AND ((state = 'AWAITING_CASHIER' AND COALESCE(payment_started_at,created_at) < ?) OR (state = 'PENDING_APPROVAL' AND pickup_at <= ?))`
		)
		.bind(now, outletId, now - AWAITING_TTL_MS, now)
		.run();
}

// Hapus pesanan dan riwayat statusnya yang lewat masa simpan 60 hari, di semua outlet.
export async function purgeOld(db: D1Database, now: number): Promise<void> {
	await db
		.prepare('DELETE FROM order_events WHERE at < ?')
		.bind(now - RETAIN_MS)
		.run();
	await db
		.prepare('DELETE FROM orders WHERE created_at < ?')
		.bind(now - RETAIN_MS)
		.run();
}

export async function moveState(
	db: D1Database,
	id: string,
	outletId: string,
	to: OrderState,
	now: number,
	queueNumber?: number
): Promise<'ok' | 'not_found' | 'illegal'> {
	const r = await db
		.prepare(
			'SELECT state, COALESCE(payment_started_at,created_at) AS created_at FROM orders WHERE id = ? AND outlet_id = ?'
		)
		.bind(id, outletId)
		.first<{ state: OrderState; created_at: number }>();
	if (!r) return 'not_found';
	// Pesanan QRIS yang sudah lewat batas waktu otomatis kedaluwarsa; jangan dikonfirmasi terlambat.
	if (r.state === 'AWAITING_CASHIER' && r.created_at < now - AWAITING_TTL_MS) {
		await expireStale(db, outletId, now);
		return 'illegal';
	}
	if (!staffCanMove(r.state, to)) return 'illegal';
	// Simpan nomor bersama konfirmasi, supaya transisi yang ditolak tidak mengubah antrean.
	const [, res] = await db.batch([
		db
			.prepare(
				`INSERT INTO order_events (order_id, from_state, to_state, at)
				 SELECT id, state, ?, ? FROM orders WHERE id = ? AND outlet_id = ? AND state = ?`
			)
			.bind(to, now, id, outletId, r.state),
		db
			.prepare(
				`UPDATE orders SET state = ?, updated_at = ?, queue_number = COALESCE(queue_number, ?)
				 WHERE id = ? AND outlet_id = ? AND state = ?`
			)
			.bind(to, now, to === 'CONFIRMED' ? (queueNumber ?? null) : null, id, outletId, r.state)
	]);
	if (!res.meta?.changes) return 'illegal';
	return 'ok';
}
