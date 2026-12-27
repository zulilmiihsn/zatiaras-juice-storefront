import { isOrderCode } from '$lib/core/order-code';
import { hmac } from './secrets';

const STAGING_POS = 'https://zatiaraspos-staging.pages.dev';
const PATH = '/api/public/web-orders/notify';
const KEY = /^[a-f0-9]{64}$/;
const TTL_MS = 120_000;

export interface ReadyOrderHint {
	id: string;
	readyAt: number;
}

export function stageWebIntakeEnabled(
	endpoint: URL,
	secret: unknown,
	outlet: string | undefined
): secret is string {
	return (
		endpoint.origin === STAGING_POS &&
		endpoint.pathname === PATH &&
		endpoint.searchParams.size === 1 &&
		typeof outlet === 'string' &&
		/^[a-z0-9-]{1,32}$/.test(outlet) &&
		endpoint.searchParams.get('outlet') === outlet &&
		typeof secret === 'string' &&
		KEY.test(secret)
	);
}

/** Tandatangani waktu transisi yang sudah di-commit, bukan waktu retry terakhir. */
export async function signStageWebIntake(
	endpoint: URL,
	secret: unknown,
	outlet: string | undefined,
	order: ReadyOrderHint,
	now = Date.now()
): Promise<string | null> {
	if (
		!stageWebIntakeEnabled(endpoint, secret, outlet) ||
		!isOrderCode(order.id) ||
		!Number.isSafeInteger(order.readyAt) ||
		order.readyAt > now ||
		now - order.readyAt >= TTL_MS
	)
		return null;
	const message = `zpos-web-intake-v1\nPOST\n${endpoint.origin}${endpoint.pathname}\n${outlet}\n${order.id}\n${order.readyAt}`;
	return `v1.${order.id}.${order.readyAt}.${await hmac(secret, message)}`;
}
