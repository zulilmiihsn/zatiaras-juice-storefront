import { displayMenu } from '$lib/server/public-menu';
import { parseMenuOutlet } from '$lib/components/menu/menu-url';
import type { PageServerLoad } from './$types';

// Harga di HTML awal untuk mesin pencari dan asisten AI. Navigasi di browser memakai menu langsung.
export const load: PageServerLoad = async ({ platform, isDataRequest, url }) => {
	const outlet = parseMenuOutlet(url.searchParams) ?? 'juanda';
	return { outlet, live: isDataRequest ? null : await displayMenu(platform, outlet) };
};
