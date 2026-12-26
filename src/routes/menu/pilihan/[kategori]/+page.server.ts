import { error } from '@sveltejs/kit';
import { menuKey } from '$lib/core/live-menu';
import { canAcceptWebOrders, OUTLETS, outletPath } from '$lib/core/outlets';
import { MENU_VERIFIED } from '$lib/data/menu';
import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
import { getLiveMenu, type MenuEnv } from '$lib/server/pos-menu';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, platform }) => {
	const guide = MENU_GUIDES.find((entry) => entry.slug === params.kategori);
	if (!guide) error(404, 'Pilihan menu tidak ditemukan.');
	const env = platform?.env as MenuEnv | undefined;
	const outlets = OUTLETS.filter((outlet) => outlet.verified && guide.selections[outlet.id]);
	const branches = await Promise.all(
		outlets.map(async (outlet) => {
			const live =
				MENU_VERIFIED && canAcceptWebOrders(outlet) ? await getLiveMenu(env, outlet.id) : null;
			// Feed yang tidak lengkap membuat /menu fallback ke katalog editorial tanpa item khusus POS.
			const choices = live?.catalog ? (guide.selections[outlet.id] ?? []) : [];
			const items = choices.flatMap((label) => {
				const product = live?.items.get(menuKey(label));
				if (!product) return [];
				const query = new URLSearchParams({ outlet: outlet.id, cari: product.name });
				return [
					{ label, price: product.price, available: product.available, href: `/menu?${query}` }
				];
			});
			return {
				id: outlet.id,
				name: outlet.name,
				city: outlet.city,
				path: outletPath(outlet),
				items
			};
		})
	);
	return {
		name: guide.name,
		title: guide.title,
		description: guide.description,
		fruit: guide.fruit,
		path: guidePath(guide),
		branches
	};
};
