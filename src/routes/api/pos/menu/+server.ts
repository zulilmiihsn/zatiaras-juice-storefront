import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isValidOutletId } from '$lib/core/outlets';
import { invalidateDisplayMenu } from '$lib/server/public-menu';
import { posAuthorized } from '../_auth';

// POS hanya mengirim invalidasi. Harga dan ketersediaan tetap diambil dari menu publiknya.
export const POST: RequestHandler = async ({ request, platform, url }) => {
	const env = platform?.env;
	if (!posAuthorized(request, env)) return json({ error: 'unauthorized' }, { status: 401 });
	const outlet = url.searchParams.get('outlet') ?? '';
	if (!isValidOutletId(outlet)) return json({ error: 'unknown_outlet' }, { status: 400 });
	await invalidateDisplayMenu(platform, outlet);
	if (!env?.ORDER_EVENTS) return new Response(null, { status: 503 });
	return env.ORDER_EVENTS.getByName('menu:' + outlet).fetch(
		'https://events.internal/api/menu/change',
		{
			method: 'POST'
		}
	);
};
