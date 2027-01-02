import { FINAL_ORDER_STATES } from '$lib/core/order-machine';
import { listOrders, syncOrderState } from '$lib/stores/orders';
import type { Order } from '$lib/core/contracts';

export function normalizeTrackCode(raw: string): string {
	return raw.trim().replace(/^#/, '').trim().toUpperCase();
}

export function hasActiveOrders(orders: Order[]): boolean {
	return orders.some((o) => o.paymentMode && !FINAL_ORDER_STATES.includes(o.state));
}

export async function refreshActiveOrders(
	orders: Order[]
): Promise<{ orders: Order[]; incomplete: boolean; missing: boolean } | null> {
	const active = orders
		.filter((o) => o.paymentMode && !FINAL_ORDER_STATES.includes(o.state))
		.slice(0, 5);
	if (active.length === 0) return null;

	const results = await Promise.all(
		active.map(async (o): Promise<'ok' | 'missing' | 'error'> => {
			try {
				const res = await fetch('/api/orders/' + encodeURIComponent(o.id), {
					cache: 'no-store',
					signal: AbortSignal.timeout(8000)
				});
				if (res.status === 404) return 'missing';
				if (!res.ok) return 'error';
				const p = (await res.json()) as Pick<
					Order,
					'state' | 'queueNumber' | 'uniqueCode' | 'payTotal' | 'expiresAt'
				>;
				try {
					syncOrderState(o.id, p.state, p.queueNumber, p);
				} catch {
					/* pertahankan tampilan meski localStorage dibatasi */
				}
				return 'ok';
			} catch {
				/* offline: pertahankan status lokal terakhir */
				return 'error';
			}
		})
	);
	return {
		orders: listOrders().slice().reverse(),
		incomplete: results.includes('error'),
		missing: results.includes('missing')
	};
}
