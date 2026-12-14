import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { MENU } from '$lib/data/menu';
import { isValidOutletId } from '$lib/core/outlets';
import { resolveMenu } from '$lib/server/pos-binding';
import { getLiveMenu } from '$lib/server/pos-menu';
import type { ServerEnv } from '$lib/server/staff-session';

// Harga dan ketersediaan hidup per outlet untuk tampilan keranjang. Sumbernya POS (lewat cache server).
// live=false berarti POS belum tersambung atau tak terjangkau: tampilan memakai data statis dan
// pemesanan tetap tertutup oleh server.
export const GET: RequestHandler = async ({ url, platform }) => {
	const outlet = url.searchParams.get('outlet') ?? '';
	if (!isValidOutletId(outlet)) return json({ error: 'outlet_invalid' }, { status: 400 });
	const env = platform?.env as unknown as ServerEnv | undefined;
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
			// Keep the normal time-bounded refresh path during an event service outage.
		}
	}
	const live = await getLiveMenu(env, outlet, { refresh, revision });
	const headers = { 'cache-control': refresh ? 'no-store' : 'public, max-age=30' };
	if (!live) return json({ live: false, items: [] }, { headers });
	const resolved = await resolveMenu(env, live);
	const items = MENU.map((menu) => {
		const pos = resolved.get(menu.slug);
		return {
			slug: menu.slug,
			posProductId: pos?.id,
			name: pos?.name,
			available: Boolean(pos?.available),
			price: pos?.price ?? null,
			jumboPrice: pos?.jumboPrice ?? null
		};
	});
	const slugById = new Map<string, string>();
	for (const { slug, posProductId } of items) {
		if (posProductId) slugById.set(posProductId, slug);
	}
	const catalog = live.catalog?.map((product) => ({
		...product,
		websiteSlug: slugById.get(product.id) ?? null
	}));
	return json({ live: true, items, catalog }, { headers });
};
