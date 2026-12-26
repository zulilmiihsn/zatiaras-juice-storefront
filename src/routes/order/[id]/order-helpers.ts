import type { Order, OrderState, Outlet, PaymentMode } from '$lib/core/contracts';
import { outletMapPoint } from '$lib/location/map';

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

export const FINAL_ORDER_STATES: OrderState[] = [
	'COMPLETED',
	'REJECTED',
	'CANCELLED',
	'EXPIRED',
	'REFUNDED'
];

export const ORDER_STEPS = ['Bayar', 'Dibuat', 'Siap diambil'] as const;

export function orderWatchStatus(
	order: Pick<PublicOrder, 'state' | 'paymentMode' | 'reviewExpired' | 'expiresAt'>,
	now: number
) {
	// The POS may still send a receipt issued before the payment deadline.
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

export async function fetchPublicOrder(
	id: string,
	signal: AbortSignal
): Promise<PublicOrder | null> {
	try {
		const res = await fetch(`/api/orders/${encodeURIComponent(id)}`, {
			cache: 'no-store',
			signal: AbortSignal.any([signal, AbortSignal.timeout(8000)])
		});
		return res.ok ? ((await res.json()) as PublicOrder) : null;
	} catch {
		return null; // offline: tampilkan yang terakhir diketahui
	}
}

export function routeUrlForOutlet(outlet: Outlet | undefined): string | undefined {
	const point = outlet && outletMapPoint(outlet);
	return point
		? `https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`
		: outlet?.mapsUrl;
}

export function formatTimeLeft(expiresAt: number | undefined, clock: number): string {
	const remaining = Math.max(0, Math.ceil(((expiresAt ?? 0) - clock) / 1000));
	return `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
}
