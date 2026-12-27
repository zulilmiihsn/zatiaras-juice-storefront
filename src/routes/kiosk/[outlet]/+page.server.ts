import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { canAcceptWebOrders, getOutlet } from '$lib/core/outlets';
import { formatQueueNumber } from '$lib/core/order-number';
import { outletWindow } from '$lib/group/schedule';
import { getLiveMenu } from '$lib/server/pos-menu';
import { AWAITING_TTL_MS, getPublicOrder } from '$lib/server/orders-db';
import {
	KIOSK_COOKIE,
	issueKioskSession,
	kioskMenuProof,
	kioskSecret,
	readKioskSession
} from '$lib/server/kiosk-session';
import type { ServerEnv } from '$lib/server/secrets';

export const load: PageServerLoad = async ({ params, url, platform, cookies, setHeaders }) => {
	const outlet = getOutlet(params.outlet);
	if (!outlet) error(404, 'Outlet tidak ditemukan.');
	setHeaders({ 'cache-control': 'private, no-store', 'referrer-policy': 'no-referrer' });
	const env = platform?.env as unknown as ServerEnv | undefined;
	const secret = kioskSecret(env, url);
	const now = Date.now();
	const tablet = url.searchParams.get('tablet') === '1';
	const base = { outlet, tablet, now };
	if (!secret || !env?.DB || !canAcceptWebOrders(outlet))
		return { ...base, view: 'unavailable' as const };

	const id = url.searchParams.get('s');
	if (id !== null) {
		const token = cookies.get(KIOSK_COOKIE);
		const session = token && (await readKioskSession(secret, token, outlet.id, id));
		if (!session || tablet !== session.tablet) return { ...base, view: 'expired' as const };
		// Pulihkan pesanan yang sudah tersimpan saat reload meski browser tidak menerima respons POST.
		const order = await env.DB.prepare(
			"SELECT id FROM orders WHERE checkout_key = ? AND outlet_id = ? AND payment_mode = 'KIOSK_QRIS'"
		)
			.bind(session.key, outlet.id)
			.first<{ id: string }>();
		if (order) {
			if (!tablet) redirect(303, '/order/' + order.id);
			const receipt = await getPublicOrder(env.DB, order.id, now);
			if (!receipt || receipt.expiresAt <= now) redirect(303, '/kiosk/' + outlet.id + '?tablet=1');
			const queueLabel = ['CONFIRMED', 'PREPARING', 'READY'].includes(receipt.state)
				? formatQueueNumber(receipt.queueNumber)
				: null;
			if (!queueLabel && receipt.state !== 'AWAITING_CASHIER')
				redirect(303, '/kiosk/' + outlet.id + '?tablet=1');
			return {
				...base,
				view: 'receipt' as const,
				order: { id: receipt.id, total: receipt.total, expiresAt: receipt.expiresAt, queueLabel }
			};
		}
		if (session.linkExpiresAt <= Date.now()) return { ...base, view: 'expired' as const };
		if (!(await getLiveMenu(env, outlet.id))?.webOrderIntake)
			return { ...base, view: 'unavailable' as const };
		return {
			...base,
			view: 'menu' as const,
			sessionId: session.id,
			menuProof: await kioskMenuProof(secret, token)
		};
	}

	if (tablet && !url.searchParams.has('start')) {
		cookies.delete(KIOSK_COOKIE, { path: '/', secure: url.protocol === 'https:' });
		return { ...base, view: 'idle' as const };
	}
	const window = outletWindow(outlet.hours, now);
	if (!window || now < window.opens || now >= window.latest)
		return { ...base, view: 'closed' as const };
	const session = await issueKioskSession(secret, outlet.id, tablet, now);
	cookies.set(KIOSK_COOKIE, session.token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: url.protocol === 'https:',
		// Menu yang sudah terbuka boleh diselesaikan sampai tutup. Struk tetap tersedia untuk retry.
		maxAge: Math.ceil((window.latest - now + AWAITING_TTL_MS) / 1000)
	});
	redirect(303, `/kiosk/${outlet.id}?s=${session.id}${tablet ? '&tablet=1' : ''}`);
};
