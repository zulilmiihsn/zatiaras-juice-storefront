import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { finishFeedback } from '$lib/server/feedback-db';
import { serverEnv } from '$lib/server/secrets';
import { posAuthorized } from '../../../_auth';

// POS menandai masukan selesai: POST /api/pos/feedback/<id>/done?outlet=juanda
export const POST: RequestHandler = async ({ request, url, params, platform }) => {
	const env = serverEnv(platform);
	if (!posAuthorized(request, env)) return json({ error: 'unauthorized' }, { status: 401 });
	if (!env?.DB) return json({ error: 'feedback_unavailable' }, { status: 503 });
	const outletId = url.searchParams.get('outlet') ?? '';
	if (!(await finishFeedback(env.DB, params.id, outletId, Date.now())))
		return json({ error: 'not_found' }, { status: 404 });
	return json({ ok: true });
};
