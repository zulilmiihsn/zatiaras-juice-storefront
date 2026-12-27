import type { Order, OrderItem, Outlet, OutletId, PaymentMode } from '$lib/core/contracts';
import { validateCheckout } from '$lib/core/checkout';
import type { checkoutLines, Line } from '$lib/stores/cart-logic';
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

export function validateCheckoutSubmission(
	name: string,
	live: Outlet,
	slotId: string,
	lines: Line[],
	whatsapp = ''
): string[] {
	const errors = validateCheckout({
		name,
		whatsapp,
		outlet: live,
		pickupSlotId: slotId,
		paymentMode: 'CASHIER',
		cart: lines.map((l) => ({
			menuItemId: l.menuItemId,
			qty: l.qty,
			outletId: l.outletId,
			availability: l.availability,
			price: l.price
		}))
	});
	if (lines.length > 20) errors.push('too_many_lines');
	return errors;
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

export function getCheckoutErrorMessage(code: string): string {
	switch (code) {
		case 'note_too_long':
			return 'Catatan terlalu panjang. Persingkat catatan pesanan.';
		case 'add_on_unavailable':
			return 'Tambahan berubah atau habis. Cek kembali keranjang.';
		case 'too_many_lines':
			return 'Maksimal 20 pilihan menu per pesanan.';
		case 'name_required':
			return 'Nama pemesan wajib diisi.';
		case 'whatsapp_invalid':
			return 'Periksa nomor WhatsApp. Gunakan awalan 08 atau +628.';
		case 'slot_required':
			return 'Silakan pilih perkiraan waktu ambil.';
		case 'cart_empty':
			return 'Keranjang pesanan masih kosong.';
		case 'single_outlet_only':
		case 'outlet_mismatch':
			return 'Pesanan harus berasal dari satu outlet yang sama.';
		case 'soldout_blocked':
			return 'Ada item yang stoknya habis di outlet ini.';
		case 'outlet_paused':
			return 'Outlet sedang jeda menerima pesanan saat ini.';
		default:
			return 'Mohon periksa kembali data pesanan.';
	}
}

export async function postCheckoutOrder(payload: CheckoutPayload): Promise<SubmitCheckoutResult> {
	try {
		const key = beginCheckout(payload);
		const res = await fetch('/api/orders', {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'idempotency-key': key },
			body: JSON.stringify(payload)
		});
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
			const reviewCart =
				e?.error === 'price_changed' ||
				e?.error === 'item_sold_out' ||
				e?.error === 'add_on_unavailable';
			const message =
				e?.error === 'note_too_long' ||
				e?.error === 'whatsapp_invalid' ||
				e?.error === 'add_on_unavailable' ||
				e?.error === 'too_many_lines'
					? getCheckoutErrorMessage(e.error)
					: e?.error === 'price_changed'
						? 'Harga menu berubah. Periksa kembali total pesanan sebelum melanjutkan.'
						: res.status === 429
							? 'Terlalu banyak pesanan sekaligus. Coba lagi sebentar lagi.'
							: res.status === 503
								? 'Pemesanan online sedang tidak tersedia. Coba lagi sebentar atau pesan langsung di outlet.'
								: e?.error === 'item_sold_out'
									? 'Ada item yang habis di outlet ini. Periksa keranjang.'
									: 'Pesanan belum bisa dikirim. Periksa data lalu coba lagi.';
			return { ok: false, kind: 'error', message, reviewCart };
		}
		const server = (await res.json()) as ServerOrderResponse;
		return { ok: true, key, server };
	} catch {
		return {
			ok: false,
			kind: 'error',
			reviewCart: false,
			message: 'Tidak ada koneksi ke server pesanan. Periksa internet lalu coba lagi.'
		};
	}
}
