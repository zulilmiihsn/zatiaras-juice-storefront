import { posMenuConfig } from './pos-menu';
import type { ServerEnv } from './staff-session';

// D1 commits settle first. Delivery failures are recovered by the normal queue and status reads.
function afterCommit(platform: App.Platform | undefined, operation: () => Promise<void>) {
	if (!platform?.ctx?.waitUntil) return;
	platform.ctx.waitUntil(
		operation().catch(() => console.warn('[order-events] Pengiriman pembaruan gagal'))
	);
}

export function notifyPos(platform: App.Platform | undefined, outletId: string) {
	const config = posMenuConfig(platform?.env as unknown as ServerEnv | undefined);
	if (!config) return;
	afterCommit(platform, async () => {
		const endpoint = new URL('/api/public/web-orders/notify', config.base);
		endpoint.searchParams.set('outlet', outletId);
		const result = await fetch(endpoint, {
			method: 'POST',
			headers: { authorization: `Bearer ${config.token}` },
			redirect: 'manual',
			signal: AbortSignal.timeout(3000)
		});
		if (!result.ok) throw new Error('POS notification failed');
	});
}

export function notifyCustomer(platform: App.Platform | undefined, id: string) {
	const rooms = (platform?.env as unknown as { ORDER_EVENTS?: DurableObjectNamespace })
		?.ORDER_EVENTS;
	if (!rooms) return;
	afterCommit(platform, async () => {
		const response = await rooms.getByName(id).fetch('https://order.internal/change', {
			method: 'POST',
			signal: AbortSignal.timeout(3000)
		});
		if (!response.ok) throw new Error('Order notification failed');
	});
}

export function notifyPayment(platform: App.Platform | undefined, id: string) {
	notifyCustomer(platform, id);
	afterCommit(platform, async () => {
		const order = await platform?.env.DB.prepare('SELECT outlet_id FROM orders WHERE id = ?')
			.bind(id)
			.first<{ outlet_id: string }>();
		if (order) notifyPos(platform, order.outlet_id);
	});
}
