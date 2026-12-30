import type { OrderItem } from '$lib/core/contracts';
import { CASHIER_PAYMENT, expireStale } from './lifecycle';
import {
	AWAITING_TTL_MS,
	expiresAt,
	fromRow,
	IN_POS_QUEUE,
	POS_QUEUE_LIMIT,
	type PublicOrder,
	type Row,
	type StoredOrder
} from './types';

export async function getPublicOrder(
	db: D1Database,
	id: string,
	now: number = Date.now()
): Promise<PublicOrder | null> {
	let r = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>();
	if (!r) return null;
	if (
		(r.state === 'AWAITING_CASHIER' && expiresAt(r) < now) ||
		(r.state === 'PENDING_APPROVAL' && expiresAt(r) <= now)
	) {
		await expireStale(db, r.outlet_id, now);
		r = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>();
		if (!r) return null;
	}
	return {
		id: r.id,
		paymentMode: r.payment_mode,
		...(r.state === 'PENDING_PAYMENT' && r.gateway_qr_url && now < expiresAt(r)
			? { qrUrl: r.gateway_qr_url }
			: {}),
		outletId: r.outlet_id,
		state: r.state,
		total: r.total,
		uniqueCode: r.unique_code,
		payTotal: r.total + r.unique_code,
		pickupNote: r.pickup_note,
		expiresAt: expiresAt(r),
		...(r.pickup_at
			? { group: true, reviewExpired: r.state === 'EXPIRED' && !r.payment_started_at }
			: {}),
		queueNumber: r.queue_number ?? null
	};
}

// Untuk antrean POS: pesanan yang menunggu cek QRIS di satu outlet, terlama dulu.
export async function listAwaiting(
	db: D1Database,
	outletId: string,
	now: number
): Promise<StoredOrder[]> {
	await expireStale(db, outletId, now);
	const { results } = await db
		.prepare(
			`SELECT * FROM orders WHERE outlet_id = ? AND ${IN_POS_QUEUE}
			 ORDER BY state = 'PENDING_APPROVAL', created_at ASC LIMIT ?`
		)
		.bind(outletId, POS_QUEUE_LIMIT)
		.all<Row>();
	return (results ?? []).map((row): StoredOrder => {
		const order = fromRow(row);
		if (row.customer_whatsapp && !row.pickup_at && order.channel !== 'KIOSK')
			order.whatsapp = row.customer_whatsapp;
		if (row.state === 'AWAITING_CASHIER') order.expiresAt = expiresAt(row);
		if (!row.pickup_at || !row.group_whatsapp) return order;
		const retry = row.state === 'PENDING_PAYMENT';
		return {
			...order,
			state: retry ? 'PENDING_APPROVAL' : row.state,
			group: {
				whatsapp: row.group_whatsapp,
				pickupAt: row.pickup_at,
				...(retry ? { retryPayment: true } : {})
			}
		};
	});
}

/**
 * Isi pesanan yang sedang dibayar atau menunggu diterima kasir, urut dari yang paling lama.
 * Pengajuan grup belum memegang stok sampai kasir menyetujuinya. `seen` dibaca lebih dulu, jadi
 * createOrder bisa menolak kalau ada pesanan yang masuk setelah daftar ini dibuat.
 */
export async function listOpenCarts(db: D1Database, outletId: string, now: number) {
	const last = await db
		.prepare('SELECT COALESCE(MAX(rowid), 0) AS seen FROM orders')
		.first<{ seen: number }>();
	const { results } = await db
		.prepare(
			`SELECT id, items_json FROM orders WHERE outlet_id = ? AND (state = 'PAID' OR
			 (state IN ('AWAITING_CASHIER', 'PENDING_PAYMENT') AND COALESCE(payment_started_at, created_at) >= ?))
			 ORDER BY created_at, id LIMIT ?`
		)
		.bind(outletId, now - AWAITING_TTL_MS, POS_QUEUE_LIMIT)
		.all<{ id: string; items_json: string }>();
	const carts: OrderItem[][] = [];
	const heldIds: string[] = [];
	for (const row of results) {
		const cart = (JSON.parse(row.items_json) as OrderItem[]).filter((item) => item.posProductId);
		if (!cart.length) continue;
		carts.push(cart);
		heldIds.push(row.id);
	}
	return { seen: last?.seen ?? 0, carts, heldIds };
}

// Kontak hanya untuk antrean kasir outlet terkait. Jangan salin ke struk atau status publik.
export async function listActiveContacts(db: D1Database, outletId: string, now = Date.now()) {
	const { results } = await db
		.prepare(
			`SELECT id, outlet_id AS outletId, COALESCE(customer_whatsapp, group_whatsapp) AS whatsapp
		 FROM orders WHERE outlet_id = ? AND payment_mode <> 'KIOSK_QRIS'
		 AND state IN ('CONFIRMED', 'PREPARING', 'READY') AND updated_at >= ?
		 AND (customer_whatsapp IS NOT NULL OR group_whatsapp IS NOT NULL)
		 ORDER BY updated_at DESC LIMIT ?`
		)
		.bind(outletId, now - 24 * 60 * 60_000, POS_QUEUE_LIMIT)
		.all<{ id: string; outletId: string; whatsapp: string }>();
	return results ?? [];
}

// Gilir update status yang tertunda supaya satu pesanan lama tidak menahan yang sesudahnya.
export async function listReconciliation(db: D1Database, outletId: string, now = Date.now()) {
	const { results } = await db
		.prepare(
			`WITH active AS (
				SELECT id, outlet_id AS outletId, state, created_at FROM orders
				WHERE outlet_id = ? AND (state IN ('CONFIRMED', 'PREPARING')
					OR (${CASHIER_PAYMENT} AND state = 'EXPIRED' AND updated_at >= ?))
			)
			SELECT id, outletId, state FROM active ORDER BY created_at, id
			LIMIT 100 OFFSET (? % MAX(1, (SELECT (COUNT(*) + 99) / 100 FROM active))) * 100`
		)
		.bind(outletId, now - 24 * 60 * 60_000, Math.floor(now / 30_000))
		.all<{ id: string; outletId: string; state: 'CONFIRMED' | 'PREPARING' | 'EXPIRED' }>();
	return results ?? [];
}
