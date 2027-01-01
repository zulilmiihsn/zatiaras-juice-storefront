import { displayMenu } from '$lib/server/public-menu';
import type { PageServerLoad } from './$types';

// Harga di HTML awal untuk mesin pencari dan asisten AI. Navigasi di browser memakai menu langsung.
export const load: PageServerLoad = async ({ platform, isDataRequest }) => ({
	live: isDataRequest ? null : await displayMenu(platform, 'juanda')
});
