// FR-ORDER-004 + FR-SUPPORT + FR-FEEDBACK. Bahasa polos. Tanpa secret ke WA.
import { browser } from '$app/environment';
import type { Order, OrderState, SupportCategory } from '$lib/core/contracts';
import { getOutlet } from '$lib/core/outlets';
import { normalizeWaNumber, rupiah, waOrderLink } from '$lib/core/format';

export const STATUS_LABEL: Record<OrderState, string> = {
	DRAFT: 'Draf',
	PENDING_APPROVAL: 'Menunggu persetujuan',
	REJECTED: 'Pesanan ditolak',
	PENDING_PAYMENT: 'Menunggu pembayaran',
	AWAITING_CASHIER: 'Menunggu pembayaran QRIS',
	PAID: 'Pembayaran diterima',
	CONFIRMED: 'Pesanan diterima',
	PREPARING: 'Sedang dibuat',
	READY: 'Siap diambil',
	COMPLETED: 'Pesanan selesai',
	FULFILLMENT_FAILED: 'Ada kendala pesanan',
	REFUND_PENDING: 'Pengembalian dana diproses',
	REFUNDED: 'Dana dikembalikan',
	EXPIRED: 'Waktu pesanan habis',
	CANCELLED: 'Pesanan dibatalkan'
};

export function statusLabel(s: OrderState): string {
	return STATUS_LABEL[s];
}

// Konteks aman: id, outlet, status bayar, total. Tanpa secret.
export function buildWaMessage(order: Order, reason: string): string {
	const outlet = getOutlet(order.outletId)?.name ?? order.outletId;
	return `Halo Zatiaras Juice ${outlet}, saya ${reason} untuk pesanan ${order.id}. Status: ${statusLabel(order.state)}. Total: ${rupiah(order.payTotal ?? order.total)}.`;
}

// Nomor outlet tempat pesanan dibuat. Null bila outlet belum punya nomor terverifikasi:
// UI menampilkan rute ke outlet, bukan link mati.
export function waLink(order: Order, reason: string): string | null {
	const outlet = getOutlet(order.outletId);
	if (!outlet?.phone || outlet.phone.startsWith('VERIFY')) return null;
	return waOrderLink(normalizeWaNumber(outlet.phone), buildWaMessage(order, reason));
}

export const FEEDBACK_CATS: { id: SupportCategory; label: string }[] = [
	{ id: 'TASTE', label: 'Rasa' },
	{ id: 'BITTER', label: 'Pahit' },
	{ id: 'SWEETNESS', label: 'Manis' },
	{ id: 'WRONG_ORDER', label: 'Salah pesanan' },
	{ id: 'SPILL_OR_LEAK', label: 'Tumpah/bocor' },
	{ id: 'DELAY', label: 'Lama' },
	{ id: 'SERVICE', label: 'Pelayanan' },
	{ id: 'CLEANLINESS', label: 'Kebersihan' },
	{ id: 'STOCK_OR_FULFILLMENT', label: 'Stok/pesanan' },
	{ id: 'PAYMENT', label: 'Pembayaran' },
	{ id: 'OTHER', label: 'Lainnya' }
];

export interface Feedback {
	orderId: string;
	category: SupportCategory;
	note: string;
	at: string;
}

const FKEY = 'z-feedback';

export function saveFeedback(f: Feedback): void {
	if (!browser) return;
	const all = listFeedback();
	all.push(f);
	localStorage.setItem(FKEY, JSON.stringify(all));
}

export function listFeedback(): Feedback[] {
	if (!browser) return [];
	try {
		return JSON.parse(localStorage.getItem(FKEY) ?? '[]');
	} catch {
		return [];
	}
}
