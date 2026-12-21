import {
	signStageWebIntake,
	stageWebIntakeEnabled,
	type ReadyOrderHint
} from './native-intake-proof';
import { posMenuConfig } from './pos-menu';
import type { ServerEnv } from './staff-session';

// D1 commits settle first. Delivery failures are recovered by the normal queue and status reads.
function afterCommit(platform: App.Platform | undefined, operation: () => Promise<void>) {
	if (!platform?.ctx?.waitUntil) return;
	platform.ctx.waitUntil(
		operation().catch(() => console.warn('[order-events] Pengiriman pembaruan gagal'))
	);
}

function posNotifyEndpoint(base: URL | string, outletId: string) {
	const url = new URL('/api/public/web-orders/notify', base);
	url.searchParams.set('outlet', outletId);
	return url;
}

export function notifyPos(
	platform: App.Platform | undefined,
	outletId: string,
	order?: ReadyOrderHint
) {
	const env = platform?.env as unknown as ServerEnv | undefined;
	const config = posMenuConfig(env);
	if (!config) return;
	afterCommit(platform, async () => {
		const endpoint = posNotifyEndpoint(config.base, outletId);
		const headers: Record<string, string> = { authorization: `Bearer ${config.token}` };
		if (order) {
			const proof = await signStageWebIntake(
				endpoint,
				env?.POS_ANDROID_WEB_INTAKE_KEY,
				env?.POS_ANDROID_WEB_INTAKE_OUTLET,
				order
			).catch(() => null);
			if (proof) headers['x-zpos-web-intake-proof'] = proof;
		}
		const result = await fetch(endpoint, {
			method: 'POST',
			headers,
			redirect: 'manual',
			signal: AbortSignal.timeout(3000)
		});
		if (!result.ok) throw new Error('POS notification failed');
	});
}

export function notifyCustomer(platform: App.Platform | undefined, id: string) {
	const rooms = platform?.env?.ORDER_EVENTS;
	if (!rooms) return;
	afterCommit(platform, async () => {
		const response = await rooms.getByName(id).fetch('https://order.internal/change', {
			method: 'POST',
			signal: AbortSignal.timeout(3000)
		});
		if (!response.ok) throw new Error('Order notification failed');
	});
}

export function notifyPayment(
	platform: App.Platform | undefined,
	id: string,
	knownOutlet?: string
) {
	notifyCustomer(platform, id);
	const env = platform?.env as unknown as ServerEnv | undefined;
	const pos = posMenuConfig(env);
	if (!pos) return;
	// Legacy invalidation with a known outlet stays zero-read. In staging, the signed hint
	// uses the persisted PAID transition rather than an HTTP request or a payment retry time.
	if (
		knownOutlet &&
		!stageWebIntakeEnabled(
			posNotifyEndpoint(pos.base, knownOutlet),
			env?.POS_ANDROID_WEB_INTAKE_KEY,
			env?.POS_ANDROID_WEB_INTAKE_OUTLET
		)
	) {
		notifyPos(platform, knownOutlet);
		return;
	}
	afterCommit(platform, async () => {
		const order = await env?.DB?.prepare(
			'SELECT outlet_id, state, updated_at FROM orders WHERE id = ?'
		)
			.bind(id)
			.first<{ outlet_id: string; state: string; updated_at: number }>();
		if (order)
			notifyPos(
				platform,
				order.outlet_id,
				order.state === 'PAID' ? { id, readyAt: order.updated_at } : undefined
			);
	});
}
