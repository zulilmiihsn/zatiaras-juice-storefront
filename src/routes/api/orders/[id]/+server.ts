import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getPublicOrder } from '$lib/server/orders-db';
import { serverEnv } from '$lib/server/secrets';
import { isOrderCode } from '$lib/core/order-code';

// Status publik berdasarkan kode pesanan. Tanpa nama dan catatan.
export const GET: RequestHandler = async ({ params, platform }) => {
	const env = serverEnv(platform);
	if (!env?.DB) return json({ error: 'orders_unavailable' }, { status: 503 });
	if (!isOrderCode(params.id)) return json({ error: 'not_found' }, { status: 404 });
	const o = await getPublicOrder(env.DB, params.id);
	if (!o) return json({ error: 'not_found' }, { status: 404 });
	return json(o, { headers: { 'cache-control': 'no-store' } });
};
