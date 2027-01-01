import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isValidOutletId } from '$lib/core/outlets';
import { getLiveMenu } from '$lib/server/pos-menu';
import { publicMenu } from '$lib/server/public-menu';
import { serverEnv } from '$lib/server/secrets';

// Harga dan ketersediaan hidup per outlet untuk tampilan keranjang. Sumbernya POS (lewat cache server).
// live=false berarti POS belum tersambung atau tak terjangkau: tampilan memakai data statis dan
// pemesanan tetap tertutup oleh server.
export const GET: RequestHandler = async ({ url, platform }) => {
	const outlet = url.searchParams.get('outlet') ?? '';
	if (!isValidOutletId(outlet)) return json({ error: 'outlet_invalid' }, { status: 400 });
	const env = serverEnv(platform);
	const refresh = url.searchParams.get('refresh') === '1';
	let revision: string | undefined;
	const rooms = platform?.env?.ORDER_EVENTS;
	if (rooms && refresh) {
		try {
			const result = await rooms
				.getByName('menu:' + outlet)
				.fetch('https://events.internal/api/menu/revision', {
					signal: AbortSignal.timeout(1500)
				});
			if (result.ok) revision = await result.text();
		} catch {
			// Jalur refresh normal berbatas waktu tetap jalan saat layanan event sedang down.
		}
	}
	const live = await getLiveMenu(env, outlet, { refresh, revision });
	const headers = { 'cache-control': refresh ? 'no-store' : 'public, max-age=30' };
	if (!live) return json({ live: false, items: [] }, { headers });
	return json({ live: true, ...(await publicMenu(env, live)) }, { headers });
};
