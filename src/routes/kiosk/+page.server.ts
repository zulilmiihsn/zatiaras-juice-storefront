import { renderSVG } from 'uqr';
import type { PageServerLoad } from './$types';
import { OUTLETS, canAcceptWebOrders } from '$lib/core/outlets';
import { kioskSecret } from '$lib/server/kiosk-session';
import type { ServerEnv } from '$lib/server/staff-session';

export const load: PageServerLoad = ({ url, platform, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store' });
	const env = platform?.env as unknown as ServerEnv | undefined;
	const enabled = Boolean(env?.DB && kioskSecret(env, url));
	return {
		enabled,
		local: ['localhost', '127.0.0.1'].includes(url.hostname),
		outlets: OUTLETS.filter(canAcceptWebOrders).map(({ id, name, city }) => {
			const link = new URL('/kiosk/' + id, url.origin).href;
			const svg = renderSVG(link, { ecc: 'M', border: 4, pixelSize: 10 });
			return { id, name, city, link, qr: 'data:image/svg+xml,' + encodeURIComponent(svg) };
		})
	};
};
