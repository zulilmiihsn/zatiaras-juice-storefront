import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { hasFeedback, parseFeedback, saveFeedback } from '$lib/server/feedback-db';
import { notifyPos } from '$lib/server/order-events';
import { admitVisitor } from '$lib/server/orders-db';
import { serverEnv, visitorHmacSecret } from '$lib/server/secrets';

const MAX_BODY_BYTES = 8192;

// Masukan pelanggan dari halaman Bantuan. Pemilik outlet membacanya lewat POS.
export const POST: RequestHandler = async ({ request, platform }) => {
	const env = serverEnv(platform);
	const secret = visitorHmacSecret(env);
	if (!env?.DB || !secret) return json({ error: 'feedback_unavailable' }, { status: 503 });
	if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES)
		return json({ error: 'bad_request' }, { status: 413 });
	const bytes = await request.arrayBuffer();
	if (bytes.byteLength > MAX_BODY_BYTES) return json({ error: 'bad_request' }, { status: 413 });
	let raw: unknown;
	try {
		raw = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return json({ error: 'bad_request' }, { status: 400 });
	}
	const feedback = parseFeedback(raw);
	if (typeof feedback === 'string') return json({ error: feedback }, { status: 400 });
	const now = Date.now();
	// Kiriman ulang setelah jawaban hilang tidak memakai jatah baru.
	if (!(await hasFeedback(env.DB, feedback.id))) {
		const ip = request.headers.get('cf-connecting-ip');
		if (ip && !(await admitVisitor(env.DB, secret, ip, 'FEEDBACK', now)))
			return json({ error: 'rate_limited' }, { status: 429 });
		await saveFeedback(env.DB, feedback, now);
		notifyPos(platform, feedback.outletId);
	}
	return json({ ok: true }, { status: 201 });
};
