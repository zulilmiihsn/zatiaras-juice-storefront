import type { OrderItem, PaymentMode } from '$lib/core/contracts';
import type { GroupPickup } from '$lib/core/order-pricing';
import { makeOrderCode } from '$lib/core/order-code';
import { expireStale, needsExpiryCheck } from './lifecycle';
import {
	AWAITING_TTL_MS,
	expiresAt,
	fromRow,
	IN_POS_QUEUE,
	MAX_PER_MINUTE,
	POS_QUEUE_LIMIT,
	type CheckoutIdentity,
	type CreateResult,
	type Row
} from './types';
import { availableCode } from './unique-code';

// Retry harus memulihkan quote dan jendela ambil yang asli meskipun harga POS sudah berubah.
export async function findCheckout(
	db: D1Database,
	identity: CheckoutIdentity,
	now: number = Date.now()
): Promise<CreateResult | null> {
	type CheckoutRow = Row & { checkout_fingerprint: string };
	const lookup = db.prepare('SELECT * FROM orders WHERE checkout_key = ?').bind(identity.key);
	let row = await lookup.first<CheckoutRow>();
	if (row && row.checkout_fingerprint === identity.fingerprint && needsExpiryCheck(row, now)) {
		await expireStale(db, row.outlet_id, now);
		row = await lookup.first<CheckoutRow>();
	}
	if (!row) return null;
	if (row.checkout_fingerprint !== identity.fingerprint) {
		return { ok: false, error: 'idempotency_conflict' };
	}
	const { id, uniqueCode, payTotal, total, items, pickupNote, note, name } = fromRow(row);
	return {
		ok: true,
		id,
		uniqueCode,
		payTotal,
		total,
		items,
		pickupNote,
		note,
		name,
		paymentMode: row.payment_mode,
		state: row.state,
		group: !!row.pickup_at,
		expiresAt: expiresAt(row)
	};
}

export async function createOrder(
	db: D1Database,
	o: {
		outletId: string;
		name: string;
		pickupNote: string;
		note?: string;
		total: number;
		items: OrderItem[];
		paymentMode?: PaymentMode;
		identity?: CheckoutIdentity;
		group?: GroupPickup;
		whatsapp?: string;
		/** Dari listOpenCarts. Tolak kalau outlet ini menerima pesanan lain setelah stok dicek. */
		stockSeen?: number;
		reservedOrderId?: string;
	},
	now: number
): Promise<CreateResult> {
	const recent = await db
		.prepare('SELECT COUNT(*) AS n FROM orders WHERE outlet_id = ? AND created_at > ?')
		.bind(o.outletId, now - 60_000)
		.first<{ n: number }>();
	if ((recent?.n ?? 0) >= MAX_PER_MINUTE) {
		if (o.identity) {
			const prior = await findCheckout(db, o.identity, now);
			if (prior) return prior;
		}
		return { ok: false, error: 'rate_limited' };
	}

	// Bebaskan kode unik milik pesanan yang sudah lewat batas waktu sebelum memilih kode baru.
	await expireStale(db, o.outletId, now);

	const mode = o.paymentMode ?? 'CASHIER';
	if (mode === 'KIOSK_QRIS' && (o.group || !o.identity)) {
		throw new Error('Kiosk checkout requires a single, session-bound order');
	}
	const initial = o.group
		? 'PENDING_APPROVAL'
		: mode === 'GATEWAY'
			? 'PENDING_PAYMENT'
			: 'AWAITING_CASHIER';
	for (let attempt = 0; attempt < 8; attempt++) {
		let code = 0;
		if (initial === 'AWAITING_CASHIER' && mode === 'CASHIER') {
			const free = await availableCode(db, o.outletId, o.total);
			if (free === null) {
				if (o.identity) {
					const prior = await findCheckout(db, o.identity, now);
					if (prior) return prior;
				}
				return { ok: false, error: 'busy' };
			}
			code = free;
		}
		const id = o.reservedOrderId ?? makeOrderCode();
		try {
			const [inserted] = await db.batch([
				db
					.prepare(
						`INSERT INTO orders (id, outlet_id, state, payment_mode, customer_name, pickup_note, note, total, unique_code, items_json, created_at, updated_at, checkout_key, checkout_fingerprint, group_whatsapp, pickup_at, customer_whatsapp)
						 SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
						 WHERE (? <> 'KIOSK_QRIS' OR
						 (SELECT COUNT(*) FROM orders WHERE outlet_id = ? AND ${IN_POS_QUEUE}) < ?)
						 AND NOT EXISTS (SELECT 1 FROM orders WHERE rowid > ? AND +outlet_id = ?)`
					)
					.bind(
						id,
						o.outletId,
						initial,
						mode,
						o.name,
						o.pickupNote,
						o.note ?? null,
						o.total,
						code,
						JSON.stringify(o.items),
						now,
						now,
						o.identity?.key ?? null,
						o.identity?.fingerprint ?? null,
						o.group?.whatsapp ?? null,
						o.group?.pickupAt ?? null,
						mode === 'KIOSK_QRIS' || o.group ? null : (o.whatsapp ?? null),
						mode,
						o.outletId,
						POS_QUEUE_LIMIT,
						o.stockSeen ?? Number.MAX_SAFE_INTEGER,
						o.outletId
					),
				db
					.prepare(
						`INSERT INTO order_events (order_id, from_state, to_state, at)
						 SELECT id, 'DRAFT', state, created_at FROM orders
						 WHERE id = ? AND outlet_id = ? AND checkout_key IS ?`
					)
					.bind(id, o.outletId, o.identity?.key ?? null)
			]);
			if (!inserted.meta.changes) {
				const replay = o.identity && (await findCheckout(db, o.identity, now));
				return replay || { ok: false, error: o.stockSeen === undefined ? 'busy' : 'stock_changed' };
			}
			return {
				ok: true,
				id,
				paymentMode: mode,
				name: o.name,
				note: o.note ?? null,
				pickupNote: o.pickupNote,
				total: o.total,
				items: o.items,
				uniqueCode: code,
				payTotal: o.total + code,
				state: initial,
				group: !!o.group,
				expiresAt: o.group?.pickupAt ?? now + AWAITING_TTL_MS
			};
		} catch (error) {
			if (o.identity) {
				const prior = await findCheckout(db, o.identity, now);
				if (prior) return prior;
			}
			// kode pesanan atau kode unik bentrok (dua pelanggan bersamaan): ulangi dengan pilihan baru
			if (
				o.reservedOrderId &&
				error instanceof Error &&
				/UNIQUE constraint failed: orders\.id\b/i.test(error.message)
			)
				return { ok: false, error: 'stock_changed' };
			if (
				!(error instanceof Error) ||
				!/UNIQUE constraint failed: (?:orders\.(?:id|outlet_id)\b|index 'uq_orders_open_code')/i.test(
					error.message
				)
			) {
				throw error;
			}
		}
	}
	return { ok: false, error: 'busy' };
}
