import { getMenuItem } from '$lib/data/menu';
import { resolveMenu } from '$lib/server/pos-binding';
import { getLiveMenu } from '$lib/server/pos-menu';
import type { ServerEnv } from '$lib/server/staff-session';
import type { PageServerLoad } from './$types';

// Harga POS untuk JSON-LD di HTML awal, memakai outlet bawaan halaman produk.
export const load: PageServerLoad = async ({ params, platform, isDataRequest }) => {
	const item = getMenuItem(params.slug);
	// Navigasi di browser memakai menu langsung, jadi tidak perlu menunggu POS di sini.
	if (!item || isDataRequest) return { offer: undefined };
	const env = platform?.env as unknown as ServerEnv | undefined;
	const live = await getLiveMenu(env, 'juanda');
	const pos = live && (await resolveMenu(env, live)).get(item.slug);
	return { offer: pos ? { price: pos.price, available: pos.available } : undefined };
};
