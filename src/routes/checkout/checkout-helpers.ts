import type { Order, OrderItem, Outlet, OutletId, PaymentMode } from '$lib/core/contracts';
import { validateCheckout } from '$lib/core/checkout';
import { MAX_LINE_QTY, MAX_ORDER_LINES } from '$lib/core/options';
import { checkoutLines, type Line } from '$lib/stores/cart-logic';
import { createDraft, listOrders, saveOrder } from '$lib/stores/orders';
import { beginCheckout, finishCheckout } from '$lib/stores/pending-checkout';

export interface CheckoutPayload {
	outletId: OutletId;
	name: string;
	whatsapp?: string;
	pickupChoiceId: string;
	pickupAt?: number;
	note: string;
	items: ReturnType<typeof checkoutLines>;
}

export interface CheckoutSubmissionSnapshot {
	cartRevision: string;
	outletId: OutletId;
	slotId: string;
	name: string;
	pickupLabel: string;
	note: string;
	lines: Line[];
	payload: CheckoutPayload;
}

export function buildCheckoutSubmissionSnapshot(params: {
	cartRevision: string;
	outletId: OutletId;
	slotId: string;
	name: string;
	whatsapp?: string;
	pickupChoiceId: string;
	pickupAt?: number;
	pickupLabel: string;
	note: string;
	lines: readonly Line[];
}): CheckoutSubmissionSnapshot {
	const lines = params.lines.map((line) => ({
		...line,
		...(line.addOns ? { addOns: line.addOns.map((extra) => ({ ...extra })) } : {})
	}));
	const name = params.name.trim();
	const payload: CheckoutPayload = {
		outletId: params.outletId,
		name,
		...(params.whatsapp ? { whatsapp: params.whatsapp } : {}),
		pickupChoiceId: params.pickupChoiceId,
		...(params.pickupAt !== undefined ? { pickupAt: params.pickupAt } : {}),
		note: params.note,
		items: checkoutLines(lines)
	};
	return {
		cartRevision: params.cartRevision,
		outletId: params.outletId,
		slotId: params.slotId,
		name,
		pickupLabel: params.pickupLabel,
		note: params.note,
		lines,
		payload
	};
}

export function validateCheckoutSubmission(
	name: string,
	live: Outlet,
	slotId: string,
	lines: Line[],
	whatsapp = ''
): string[] {
	return validateCheckout({ name, whatsapp, outlet: live, pickupSlotId: slotId, cart: lines });
}

export function saveServerCheckoutOrder(params: {
	outletId: OutletId;
	name: string;
	slotId: string;
	lines: Line[];
	pickupLabel: string;
	note: string;
	server: ServerOrderResponse;
}): Order {
	const draft = createDraft({
		outletId: params.outletId,
		name: params.name,
		// Kontak untuk kasir cukup di server. Riwayat pada perangkat hanya memerlukan nama.
		whatsapp: '',
		slotId: params.slotId,
		lines: params.lines,
		paymentMode: 'CASHIER',
		pickupNote: params.pickupLabel,
		note: params.note,
		existingIds: listOrders().map((o) => o.id)
	});
	const s = params.server;
	const saved: Order = {
		...draft,
		id: s.id,
		total: s.total,
		items: s.items,
		pickupNote: s.pickupNote,
		paymentMode: s.paymentMode,
		state: s.state,
		uniqueCode: s.uniqueCode,
		payTotal: s.payTotal,
		expiresAt: s.expiresAt
	};
	saveOrder(saved);
	return saved;
}

export interface ServerOrderResponse {
	id: string;
	state: Order['state'];
	paymentMode: PaymentMode;
	total: number;
	items: OrderItem[];
	pickupNote: string;
	uniqueCode: number;
	payTotal: number;
	expiresAt: number;
}

export type SubmitCheckoutResult =
	| { ok: true; key: string; server: ServerOrderResponse }
	| { ok: false; kind: 'pickup_invalid' }
	| { ok: false; kind: 'error'; message: string; reviewCart: boolean };

export const CHECKOUT_STORAGE_ERROR_MESSAGE =
	'Penyimpanan browser sedang bermasalah. Kosongkan ruang browser atau pakai tab normal, lalu kirim ulang.';

export const CHECKOUT_INVALID_RESPONSE_MESSAGE =
	'Respons server pesanan tidak dapat dibaca. Periksa status pesanan sebelum mencoba lagi.';

const ERROR_MESSAGE: Record<string, string> = {
	note_too_long: 'Catatan terlalu panjang. Persingkat catatan pesanan.',
	name_required: 'Nama pemesan wajib diisi.',
	whatsapp_invalid: 'Periksa nomor WhatsApp. Gunakan awalan 08 atau +628.',
	slot_required: 'Silakan pilih perkiraan waktu ambil.',
	outlet_paused: 'Outlet sedang jeda menerima pesanan saat ini.',
	cart_empty: 'Keranjang pesanan masih kosong.',
	single_outlet_only: 'Pesanan harus berasal dari satu outlet yang sama.',
	outlet_mismatch: 'Pesanan harus berasal dari satu outlet yang sama.',
	too_many_lines: `Maksimal ${MAX_ORDER_LINES} pilihan menu per pesanan.`,
	qty_invalid: `Maksimal ${MAX_LINE_QTY} item per pilihan.`,
	soldout_blocked: 'Ada item yang stoknya habis di outlet ini.',
	item_sold_out: 'Ada item yang habis di outlet ini.',
	item_unknown: 'Ada menu yang sudah tidak tersedia di outlet ini.',
	option_invalid: 'Pilihan ukuran, gula, atau es berubah.',
	add_on_unavailable: 'Tambahan berubah atau habis.',
	price_changed: 'Harga menu berubah. Periksa kembali total pesanan sebelum melanjutkan.'
};

// Kesalahan yang hanya bisa diperbaiki di keranjang.
const CART_ERRORS = new Set([
	'single_outlet_only',
	'outlet_mismatch',
	'too_many_lines',
	'qty_invalid',
	'soldout_blocked',
	'item_sold_out',
	'item_unknown',
	'option_invalid',
	'add_on_unavailable',
	'price_changed'
]);

export function needsCartReview(code: string | undefined): boolean {
	return code !== undefined && CART_ERRORS.has(code);
}

export function getCheckoutErrorMessage(code: string): string {
	return ERROR_MESSAGE[code] ?? 'Mohon periksa kembali data pesanan.';
}

function serverErrorMessage(code: string | undefined, status: number): string {
	if (code && ERROR_MESSAGE[code]) return ERROR_MESSAGE[code];
	if (status === 429) return 'Terlalu banyak pesanan sekaligus. Coba lagi sebentar lagi.';
	if (status === 503)
		return 'Pemesanan online sedang tidak tersedia. Coba lagi sebentar atau pesan langsung di outlet.';
	return 'Pesanan belum bisa dikirim. Periksa data lalu coba lagi.';
}

export async function postCheckoutOrder(payload: CheckoutPayload): Promise<SubmitCheckoutResult> {
	let key: string;
	try {
		key = beginCheckout(payload);
	} catch {
		return {
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: CHECKOUT_STORAGE_ERROR_MESSAGE
		};
	}

	let res: Response;
	try {
		res = await fetch('/api/orders', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'idempotency-key': key },
			body: JSON.stringify(payload),
			// Kiriman ulang memakai kunci yang sama, jadi batas waktu tidak membuat pesanan ganda.
			signal: AbortSignal.timeout(20_000)
		});
	} catch {
		return {
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: 'Tidak ada koneksi ke server pesanan. Periksa internet lalu coba lagi.'
		};
	}

	if (!res.ok) {
		const e = (await res.json().catch(() => null)) as { error?: string } | null;
		if (e?.error === 'payment_expired') {
			finishCheckout(key);
			return {
				ok: false,
				kind: 'error',
				reviewCart: false,
				message: 'Pembayaran sebelumnya kedaluwarsa. Kirim ulang untuk membuat pesanan baru.'
			};
		}
		if (
			e?.error === 'pickup_invalid' ||
			e?.error === 'pickup_outside_hours' ||
			e?.error === 'pickup_closed'
		) {
			return { ok: false, kind: 'pickup_invalid' };
		}
		return {
			ok: false,
			kind: 'error',
			message: serverErrorMessage(e?.error, res.status),
			reviewCart: needsCartReview(e?.error)
		};
	}

	try {
		const server = (await res.json()) as ServerOrderResponse;
		return { ok: true, key, server };
	} catch {
		return {
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: CHECKOUT_INVALID_RESPONSE_MESSAGE
		};
	}
}
