import { listOrders, syncOrderState } from '$lib/stores/orders';
import type { Order, OrderState } from '$lib/core/contracts';

export const FINAL_ORDER_STATES: OrderState[] = [
	'COMPLETED',
	'REJECTED',
	'CANCELLED',
	'EXPIRED',
	'REFUNDED'
];

export function normalizeTrackCode(raw: string): string {
	return raw.trim().replace(/^#/, '').trim().toUpperCase();
}

export function isCompleteTrackCode(code: string): boolean {
	return /^ZT-[A-Z2-9]{6}$/.test(code);
}

export function hasActiveOrders(orders: Order[]): boolean {
	return orders.some((o) => o.paymentMode && !FINAL_ORDER_STATES.includes(o.state));
}

export async function refreshActiveOrders(
	orders: Order[]
): Promise<{ orders: Order[]; incomplete: boolean } | null> {
	const active = orders
		.filter((o) => o.paymentMode && !FINAL_ORDER_STATES.includes(o.state))
		.slice(0, 5);
	if (active.length === 0) return null;

	const results = await Promise.all(
		active.map(async (o) => {
			try {
				const res = await fetch('/api/orders/' + encodeURIComponent(o.id), {
					cache: 'no-store',
					signal: AbortSignal.timeout(8000)
				});
				if (!res.ok) return false;
				const p = (await res.json()) as Pick<
					Order,
					'state' | 'queueNumber' | 'uniqueCode' | 'payTotal' | 'expiresAt'
				>;
				syncOrderState(o.id, p.state, p.queueNumber, p);
				return true;
			} catch {
				/* offline: pertahankan status lokal terakhir */
				return false;
			}
		})
	);
	return {
		orders: listOrders().slice().reverse(),
		incomplete: results.includes(false)
	};
}
