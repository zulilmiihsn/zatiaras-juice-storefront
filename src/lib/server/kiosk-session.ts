import type { OutletId } from '$lib/core/contracts';
import { getOutlet } from '$lib/core/outlets';
import { outletWindow } from '$lib/group/schedule';
import { simulationEnabled } from './qris';
import { hmac, safeEqual, type ServerEnv } from './staff-session';

export const KIOSK_COOKIE = 'zj_kiosk';
export const KIOSK_LINK_TTL_MS = 5 * 60_000;

export function kioskSecret(env: ServerEnv | undefined, url: URL) {
	const productionSecret = env?.KIOSK_SESSION_SECRET?.trim();
	if (productionSecret && productionSecret.length >= 32) return productionSecret;
	if (!simulationEnabled(env, url.hostname)) return null;
	const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
	const key = local && env?.POS_API_TOKEN?.trim();
	return key && key.length >= 32 ? key : null;
}

export async function issueKioskSession(
	secret: string,
	outlet: OutletId,
	tablet: boolean,
	now: number
) {
	const id = crypto.randomUUID();
	const expiresAt = now + KIOSK_LINK_TTL_MS;
	const body = [outlet, id, expiresAt, tablet ? 'tablet' : 'phone'].join('.');
	const token = body + '.' + (await hmac(secret, 'kiosk:v1:' + body));
	return { id, expiresAt, token };
}

// Only an open menu receives this proof. Neither the QR URL nor a bookmark contains it.
export function kioskMenuProof(secret: string, token: string) {
	return hmac(secret, 'kiosk:menu:v1:' + token);
}

// The URL contains only an identifier. The signature never leaves the HttpOnly cookie.
export async function readKioskSession(
	secret: string,
	token: string | undefined,
	outlet: OutletId,
	id: string,
	menuProof?: string | null
) {
	if (!token || !id) return null;
	const [branch, session, expiry, mode, signature, ...rest] = token.split('.');
	if (branch !== outlet || id !== session || !signature || rest.length) return null;
	const body = [branch, session, expiry, mode].join('.');
	if (!safeEqual(signature, await hmac(secret, 'kiosk:v1:' + body))) return null;
	const linkExpiresAt = Number(expiry);
	const issuedAt = linkExpiresAt - KIOSK_LINK_TTL_MS;
	const branchInfo = getOutlet(outlet);
	if (!branchInfo || !Number.isSafeInteger(issuedAt)) return null;
	const window = outletWindow(branchInfo.hours, issuedAt);
	const closing =
		window && issuedAt >= window.opens && issuedAt < window.latest ? window.latest : linkExpiresAt;
	const openMenu = menuProof && safeEqual(menuProof, await kioskMenuProof(secret, token));
	return {
		id,
		linkExpiresAt: Math.min(linkExpiresAt, closing),
		checkoutUntil: openMenu ? closing : Math.min(linkExpiresAt, closing),
		tablet: mode === 'tablet',
		key: 'kiosk:' + id
	};
}
