import { canAcceptWebOrders, OUTLETS, outletPath } from '$lib/core/outlets';
import { getMenuItem } from '$lib/data/menu';
import { displayMenu } from '$lib/server/public-menu';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, platform, isDataRequest }) => {
	const item = getMenuItem(params.slug);
	if (!item) return { branches: [], first: null };
	const loading = Promise.all(
		OUTLETS.filter(canAcceptWebOrders).map(async (outlet) => {
			const menu = await displayMenu(platform, outlet.id);
			const pos = menu?.items.find((row) => row.slug === item.slug);
			if (!menu || !pos || pos.price === null) return [];
			const { price, jumboPrice, available } = pos;
			const { id, name, city } = outlet;
			return [
				{ menu, branch: { id, name, city, path: outletPath(outlet), price, jumboPrice, available } }
			];
		})
	).then((rows) => rows.flat());
	const branches = loading.then((rows) => rows.map((row) => row.branch));
	// Navigasi di browser tidak menunggu POS; daftar harga menyusul lewat streaming.
	if (isDataRequest) return { branches, first: null };
	const [first] = await loading;
	return {
		branches: await branches,
		first: first ? { ...first.branch, menu: first.menu } : null
	};
};
