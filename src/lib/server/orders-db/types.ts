import type { OrderItem, OrderState, PaymentMode } from '$lib/core/contracts';
import { ALLOWED_ORDER_TRANSITIONS } from '$lib/core/contracts';
import type { GroupPickup } from '$lib/core/order-pricing';
import { ORDER_RETENTION_MS } from '$lib/group/schedule';

export const RETAIN_MS = ORDER_RETENTION_MS; // 2 bulan, sesuai kebijakan data pelanggan
export const AWAITING_TTL_MS = 30 * 60 * 1000; // QRIS belum dicek/dibayar > 30 menit: kedaluwarsa, kode unik bebas lagi
export const MAX_UNIQUE_CODE = 50; // kode unik 1..50; unik per nominal bayar (total + kode) di satu outlet
export const MAX_PER_MINUTE = 20; // pelindung spam sederhana per outlet
// POS membaca satu batch. Sediakan tempat sebelum meminta pelanggan di outlet membayar.
export const POS_QUEUE_LIMIT = 100;
export const IN_POS_QUEUE = `(state IN ('AWAITING_CASHIER','PAID','PENDING_APPROVAL') OR
	(state = 'PENDING_PAYMENT' AND pickup_at IS NOT NULL AND gateway_qr_url IS NULL))`;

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
	whatsapp?: string;
	channel?: 'KIOSK';
	expiresAt?: number;
	group?: GroupPickup & { retryPayment?: boolean };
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

export interface Row {
	id: string;
	payment_mode: PaymentMode;
	gateway_qr_url: string | null;
	group_whatsapp: string | null;
	customer_whatsapp: string | null;
	pickup_at: number | null;
	payment_started_at: number | null;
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

export const fromRow = (r: Row): StoredOrder => ({
	...(r.payment_mode === 'KIOSK_QRIS' ? { channel: 'KIOSK' } : {}),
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

export function expiresAt(r: Row): number {
	return r.pickup_at && !r.payment_started_at
		? r.pickup_at
		: (r.payment_started_at ?? r.created_at) + AWAITING_TTL_MS;
}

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
			state: OrderState;
			group: boolean;
			expiresAt: number;
			paymentMode: PaymentMode;
	  })
	| { ok: false; error: 'rate_limited' | 'busy' | 'stock_changed' | 'idempotency_conflict' };

// Status publik: tanpa nama pelanggan dan catatan.
export interface PublicOrder {
	id: string;
	paymentMode: PaymentMode;
	qrUrl?: string;
	group?: boolean;
	reviewExpired?: boolean;
	outletId: string;
	state: OrderState;
	total: number;
	uniqueCode: number;
	payTotal: number;
	pickupNote: string | null;
	expiresAt: number;
	queueNumber: number | null;
}
