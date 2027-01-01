import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isValidOutletId } from '$lib/core/outlets';
import { listFeedback } from '$lib/server/feedback-db';
import { serverEnv } from '$lib/server/secrets';
import { posAuthorized } from '../_auth';

// POS membaca masukan pelanggan: GET /api/pos/feedback?outlet=juanda
export const GET: RequestHandler = async ({ request, url, platform }) => {
	const env = serverEnv(platform);
	if (!posAuthorized(request, env)) return json({ error: 'unauthorized' }, { status: 401 });
	if (!env?.DB) return json({ error: 'feedback_unavailable' }, { status: 503 });
	const outletId = url.searchParams.get('outlet') ?? '';
	if (!isValidOutletId(outletId)) return json({ error: 'unknown_outlet' }, { status: 400 });
	return json(
		{ outletId, items: await listFeedback(env.DB, outletId, Date.now()) },
		{ headers: { 'cache-control': 'no-store' } }
	);
};
