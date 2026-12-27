import { FINAL_ORDER_STATES } from '$lib/core/order-machine';
import type { Order, OrderState, PaymentMode } from '$lib/core/contracts';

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

export const ORDER_STEPS = ['Bayar', 'Dibuat', 'Siap diambil'] as const;

export function orderWatchStatus(
	order: Pick<PublicOrder, 'state' | 'paymentMode' | 'reviewExpired' | 'expiresAt'>,
	now: number
) {
	// POS masih bisa mengirim struk yang diterbitkan sebelum batas waktu pembayaran.
	if (
		order.state === 'EXPIRED' &&
		!order.reviewExpired &&
		(order.paymentMode === 'CASHIER' || order.paymentMode === 'KIOSK_QRIS')
	) {
		return now <= order.expiresAt + 24 * 60 * 60_000 ? ('reconcile' as const) : ('manual' as const);
	}
	return FINAL_ORDER_STATES.includes(order.state);
}

// Tiga tahap yang dipahami pelanggan: bayar, dibuat, siap diambil.
const STAGE: Partial<Record<OrderState, number>> = {
	AWAITING_CASHIER: 0,
	PENDING_PAYMENT: 0,
	PAID: 1,
	CONFIRMED: 1,
	PREPARING: 1,
	READY: 2,
	COMPLETED: 3
};

export function stageForState(state: OrderState | undefined): number {
	return state ? (STAGE[state] ?? -1) : -1;
}

// Pesanan dibuka di perangkat lain (atau data browser terhapus): pakai status publik dari server.
export function fromPublicOrder(p: PublicOrder, local?: Order): Order {
	return {
		id: p.id,
		outletId: p.outletId as Order['outletId'],
		paymentMode: p.paymentMode,
		state: p.state,
		total: p.total,
		uniqueCode: p.uniqueCode,
		payTotal: p.payTotal,
		expiresAt: p.expiresAt,
		queueNumber: p.queueNumber ?? local?.queueNumber,
		pickupNote: p.pickupNote ?? local?.pickupNote,
		contact: local?.contact ?? { name: '', whatsapp: '' },
		items: local?.items ?? [],
		pickupSlotId: local?.pickupSlotId ?? '',
		note: local?.note
	};
}

export type PublicOrderResult =
	{ kind: 'ok'; order: PublicOrder } | { kind: 'missing' } | { kind: 'offline' };

export async function fetchPublicOrder(
	id: string,
	signal: AbortSignal
): Promise<PublicOrderResult> {
	try {
		const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
			cache: 'no-store',
			signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
		});
		if (!res.ok) return { kind: res.status === 404 ? 'missing' : 'offline' };
		return { kind: 'ok', order: (await res.json()) as PublicOrder };
	} catch {
		return { kind: 'offline' }; // offline: tampilkan yang terakhir diketahui
	}
}

export function formatTimeLeft(expiresAt: number | undefined, clock: number): string {
	const remaining = Math.max(0, Math.ceil(((expiresAt ?? 0) - clock) / 1000));
	return `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
}
