// Lapisan D1 untuk pesanan jalur kasir. Server adalah otoritas status; browser hanya membaca.
import type { OrderItem, OrderState, PaymentMode } from '$lib/core/contracts';
import { ALLOWED_ORDER_TRANSITIONS } from '$lib/core/contracts';
import { makeOrderCode } from '$lib/stores/orders';

export const RETAIN_MS = 60 * 24 * 60 * 60 * 1000; // 2 bulan, sesuai kebijakan data pelanggan
export const AWAITING_TTL_MS = 30 * 60 * 1000; // QRIS belum dicek/dibayar > 30 menit: kedaluwarsa, kode unik bebas lagi
export const MAX_UNIQUE_CODE = 99; // kode unik 1..99 per outlet, hanya untuk pesanan yang menunggu
export const MAX_PER_MINUTE = 20; // pelindung spam sederhana per outlet

// Hanya perpindahan ini yang boleh dilakukan kasir lewat panel.
export const STAFF_TARGETS: OrderState[] = [
	'CONFIRMED',
	'PREPARING',
	'READY',
	'COMPLETED',
	'CANCELLED'
];

export function staffCanMove(from: OrderState, to: OrderState): boolean {
	return STAFF_TARGETS.includes(to) && ALLOWED_ORDER_TRANSITIONS[from]?.includes(to) === true;
}

export interface StoredOrder {
	id: string;
	outletId: string;
	state: OrderState;
	name: string;
	pickupNote: string | null;
	note: string | null;
	total: number;
	uniqueCode: number;
	/** Nominal yang harus dibayar pelanggan lewat QRIS: total + kode unik. */
	payTotal: number;
	/** Nomor antrean harian dari POS, ada setelah kasir menerima pesanan. */
	queueNumber: number | null;
	items: OrderItem[];
	createdAt: number;
}

interface Row {
	id: string;
	payment_mode: PaymentMode;
	gateway_qr_url: string | null;
	outlet_id: string;
	state: OrderState;
	customer_name: string;
	pickup_note: string | null;
	note: string | null;
	total: number;
	unique_code: number;
	queue_number: number | null;
	items_json: string;
	created_at: number;
}

const fromRow = (r: Row): StoredOrder => ({
	id: r.id,
	outletId: r.outlet_id,
	state: r.state,
	name: r.customer_name,
	pickupNote: r.pickup_note,
	note: r.note,
	total: r.total,
	uniqueCode: r.unique_code,
	payTotal: r.total + r.unique_code,
	queueNumber: r.queue_number ?? null,
	items: JSON.parse(r.items_json) as OrderItem[],
	createdAt: r.created_at
});

export interface CheckoutIdentity {
	key: string;
	fingerprint: string;
}

export type CreateResult =
	| (Pick<
			StoredOrder,
			'id' | 'uniqueCode' | 'payTotal' | 'total' | 'items' | 'pickupNote' | 'note' | 'name'
	  > & {
			ok: true;
			expiresAt: number;
			paymentMode: PaymentMode;
	  })
	| { ok: false; error: 'rate_limited' | 'busy' | 'idempotency_conflict' };

// A retry must recover the original quote and pickup window even after POS prices change.
export async function findCheckout(
	db: D1Database,
	identity: CheckoutIdentity
): Promise<CreateResult | null> {
	const row = await db
		.prepare('SELECT * FROM orders WHERE checkout_key = ?')
		.bind(identity.key)
		.first<Row & { checkout_fingerprint: string; payment_mode: PaymentMode }>();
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
		expiresAt: row.created_at + AWAITING_TTL_MS
	};
}

function pickFree(used: Set<number>): number | null {
	const free: number[] = [];
	for (let c = 1; c <= MAX_UNIQUE_CODE; c++) if (!used.has(c)) free.push(c);
	if (!free.length) return null;
	return free[crypto.getRandomValues(new Uint32Array(1))[0] % free.length];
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
	},
	now: number
): Promise<CreateResult> {
	const recent = await db
		.prepare('SELECT COUNT(*) AS n FROM orders WHERE outlet_id = ? AND created_at > ?')
		.bind(o.outletId, now - 60_000)
		.first<{ n: number }>();
	if ((recent?.n ?? 0) >= MAX_PER_MINUTE) {
		if (o.identity) {
			const prior = await findCheckout(db, o.identity);
			if (prior) return prior;
		}
		return { ok: false, error: 'rate_limited' };
	}

	// Masa simpan 60 hari (Kebijakan Privasi): setiap pesanan baru ikut membersihkan data lama.
	await purgeOld(db, now);

	// Bebaskan kode unik milik pesanan yang sudah lewat batas waktu sebelum memilih kode baru.
	await expireStale(db, o.outletId, now);

	const mode = o.paymentMode ?? 'CASHIER';
	const initial = mode === 'GATEWAY' ? 'PENDING_PAYMENT' : 'AWAITING_CASHIER';
	for (let attempt = 0; attempt < 8; attempt++) {
		let code = 0;
		if (mode === 'CASHIER') {
			const { results } = await db
				.prepare(
					`SELECT unique_code FROM orders WHERE outlet_id = ? AND state = 'AWAITING_CASHIER'`
				)
				.bind(o.outletId)
				.all<{ unique_code: number }>();
			const free = pickFree(new Set((results ?? []).map((r) => r.unique_code)));
			if (free === null) {
				if (o.identity) {
					const prior = await findCheckout(db, o.identity);
					if (prior) return prior;
				}
				return { ok: false, error: 'busy' };
			}
			code = free;
		}
		const id = makeOrderCode();
		try {
			await db.batch([
				db
					.prepare(
						`INSERT INTO orders (id, outlet_id, state, payment_mode, customer_name, pickup_note, note, total, unique_code, items_json, created_at, updated_at, checkout_key, checkout_fingerprint)
						 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
						o.identity?.fingerprint ?? null
					),
				db
					.prepare(
						`INSERT INTO order_events (order_id, from_state, to_state, at) VALUES (?, 'DRAFT', ?, ?)`
					)
					.bind(id, initial, now)
			]);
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
				expiresAt: now + AWAITING_TTL_MS
			};
		} catch (error) {
			if (o.identity) {
				const prior = await findCheckout(db, o.identity);
				if (prior) return prior;
			}
			// kode pesanan atau kode unik bentrok (dua pelanggan bersamaan): ulangi dengan pilihan baru
			if (
				!(error instanceof Error) ||
				!/UNIQUE constraint failed: orders\.(id|outlet_id)\b/i.test(error.message)
			) {
				throw error;
			}
		}
	}
	return { ok: false, error: 'busy' };
}

export async function expireStale(db: D1Database, outletId: string, now: number): Promise<void> {
	await db
		.prepare(
			`UPDATE orders SET state = 'EXPIRED', updated_at = ? WHERE outlet_id = ? AND state = 'AWAITING_CASHIER' AND created_at < ?`
		)
		.bind(now, outletId, now - AWAITING_TTL_MS)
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

// Status publik: tanpa nama pelanggan dan catatan.
export interface PublicOrder {
	id: string;
	paymentMode: PaymentMode;
	qrUrl?: string;
	outletId: string;
	state: OrderState;
	total: number;
	uniqueCode: number;
	payTotal: number;
	pickupNote: string | null;
	expiresAt: number;
	queueNumber: number | null;
}

export async function getPublicOrder(
	db: D1Database,
	id: string,
	now: number = Date.now()
): Promise<PublicOrder | null> {
	let r = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first<Row>();
	if (!r) return null;
	if (r.state === 'AWAITING_CASHIER' && r.created_at < now - AWAITING_TTL_MS) {
		await expireStale(db, r.outlet_id, now);
		r = { ...r, state: 'EXPIRED' };
	}
	return {
		id: r.id,
		paymentMode: r.payment_mode,
		...(r.state === 'PENDING_PAYMENT' && r.gateway_qr_url && now < r.created_at + AWAITING_TTL_MS
			? { qrUrl: r.gateway_qr_url }
			: {}),
		outletId: r.outlet_id,
		state: r.state,
		total: r.total,
		uniqueCode: r.unique_code,
		payTotal: r.total + r.unique_code,
		pickupNote: r.pickup_note,
		expiresAt: r.created_at + AWAITING_TTL_MS,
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
			`SELECT * FROM orders WHERE outlet_id = ? AND state IN ('AWAITING_CASHIER','PAID') ORDER BY created_at ASC LIMIT 100`
		)
		.bind(outletId)
		.all<Row>();
	return (results ?? []).map(fromRow);
}

// Rotate through outstanding status updates so an old order cannot block later ones.
export async function listReconciliation(db: D1Database, outletId: string, now = Date.now()) {
	const { results } = await db
		.prepare(
			`WITH active AS (
				SELECT id, outlet_id AS outletId, state, created_at FROM orders
				WHERE outlet_id = ? AND state IN ('CONFIRMED', 'PREPARING')
			)
			SELECT id, outletId, state FROM active ORDER BY created_at, id
			LIMIT 100 OFFSET (? % MAX(1, (SELECT (COUNT(*) + 99) / 100 FROM active))) * 100`
		)
		.bind(outletId, Math.floor(now / 30_000))
		.all<{ id: string; outletId: string; state: 'CONFIRMED' | 'PREPARING' }>();
	return results ?? [];
}

// Daftar kerja panel kasir web lama (/outlet/kasir). Pesanan kini dikelola di antrean ZatiarasPOS;
// fungsi ini dipertahankan sampai route panel lama dihapus dari repo.
export async function listActive(
	db: D1Database,
	outletId: string,
	now: number
): Promise<StoredOrder[]> {
	await expireStale(db, outletId, now);
	const { results } = await db
		.prepare(
			`SELECT * FROM orders WHERE outlet_id = ? AND (state IN ('AWAITING_CASHIER','CONFIRMED','PREPARING','READY') OR (state = 'COMPLETED' AND updated_at > ?)) ORDER BY created_at ASC LIMIT 100`
		)
		.bind(outletId, now - 3 * 60 * 60 * 1000)
		.all<Row>();
	return (results ?? []).map(fromRow);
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
		.prepare('SELECT state, created_at FROM orders WHERE id = ? AND outlet_id = ?')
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
