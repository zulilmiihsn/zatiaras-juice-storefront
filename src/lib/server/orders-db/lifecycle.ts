import type { OrderState } from '$lib/core/contracts';
import { AWAITING_TTL_MS, expiresAt, RETAIN_MS, staffCanMove, type Row } from './types';

export function needsExpiryCheck(r: Row, now: number): boolean {
	return (
		(r.state === 'AWAITING_CASHIER' && expiresAt(r) < now) ||
		(r.state === 'PENDING_APPROVAL' && expiresAt(r) <= now)
	);
}

// Grup yang menunggu persetujuan belum punya jendela pembayaran atau nominal unik.
export const CASHIER_PAYMENT = `(payment_mode = 'KIOSK_QRIS' OR
	(payment_mode = 'CASHIER' AND unique_code > 0 AND (pickup_at IS NULL OR payment_started_at IS NOT NULL)))`;

export async function expireStale(db: D1Database, outletId: string, now: number): Promise<void> {
	const stale = `outlet_id = ? AND (
		(state = 'AWAITING_CASHIER' AND COALESCE(payment_started_at, created_at) < ?)
		OR (state = 'PENDING_APPROVAL' AND pickup_at <= ?))`;
	const scope = [outletId, now - AWAITING_TTL_MS, now];
	// Batch D1 menjamin dua pemanggil serentak hanya mencatat satu transisi per pesanan.
	await db.batch([
		db
			.prepare(
				`INSERT INTO order_events (order_id, from_state, to_state, at)
			 SELECT id, state, 'EXPIRED',
			        CASE WHEN state = 'PENDING_APPROVAL' THEN pickup_at
			             ELSE COALESCE(payment_started_at, created_at) + ? END
			 FROM orders WHERE ${stale}`
			)
			.bind(AWAITING_TTL_MS, ...scope),
		db
			.prepare(`UPDATE orders SET state = 'EXPIRED', updated_at = ? WHERE ${stale}`)
			.bind(now, ...scope)
	]);
}

export const FEEDBACK_RETAIN_MS = 90 * 24 * 60 * 60 * 1000;

// Dijalankan cron harian di worker/order-events.ts, untuk semua outlet. Janji Kebijakan Privasi:
// pesanan dan riwayat statusnya 60 hari, masukan pelanggan 90 hari. Batas pengunjung 30 menit.
export async function purgeOld(db: D1Database, now: number): Promise<void> {
	await db
		.prepare('DELETE FROM order_events WHERE at < ?')
		.bind(now - RETAIN_MS)
		.run();
	await db
		.prepare('DELETE FROM orders WHERE created_at < ?')
		.bind(now - RETAIN_MS)
		.run();
	await db
		.prepare('DELETE FROM order_visitors WHERE at <= ?')
		.bind(now - AWAITING_TTL_MS)
		.run();
	await db
		.prepare('DELETE FROM feedback WHERE created_at < ?')
		.bind(now - FEEDBACK_RETAIN_MS)
		.run();
}

export async function moveState(
	db: D1Database,
	id: string,
	outletId: string,
	to: OrderState,
	now: number,
	queueNumber?: number,
	sale?: { committedAt: number; total: number }
): Promise<'ok' | 'not_found' | 'illegal'> {
	const r = await db
		.prepare(
			`SELECT state, ${CASHIER_PAYMENT} AS cashier_payment, total,
			 COALESCE(payment_started_at,created_at) AS created_at FROM orders WHERE id = ? AND outlet_id = ?`
		)
		.bind(id, outletId)
		.first<{ state: OrderState; cashier_payment: number; total: number; created_at: number }>();
	if (!r) return 'not_found';
	// Kasir bisa saja sudah commit sebelum kedaluwarsa, sementara notifikasinya baru tiba belakangan.
	// Hanya endpoint POS terautentikasi yang memberi bukti struk. Jangan pernah hidupkan lagi pembatalan.
	const confirmedInTime =
		r.cashier_payment === 1 &&
		to === 'CONFIRMED' &&
		queueNumber !== undefined &&
		sale !== undefined &&
		sale.total === r.total &&
		sale.committedAt >= r.created_at &&
		sale.committedAt <= r.created_at + AWAITING_TTL_MS &&
		sale.committedAt <= now;
	if (r.state === 'AWAITING_CASHIER' && sale && !confirmedInTime) return 'illegal';
	// Pesanan QRIS yang sudah lewat batas waktu otomatis kedaluwarsa; jangan dikonfirmasi terlambat.
	if (r.state === 'AWAITING_CASHIER' && r.created_at < now - AWAITING_TTL_MS && !confirmedInTime) {
		await expireStale(db, outletId, now);
		return 'illegal';
	}
	if (!staffCanMove(r.state, to) && !(r.state === 'EXPIRED' && confirmedInTime)) return 'illegal';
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
