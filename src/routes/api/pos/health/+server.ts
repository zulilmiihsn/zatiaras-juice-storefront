import { json } from '@sveltejs/kit';
import { posAuthorized } from '../_auth';
import { AWAITING_TTL_MS } from '$lib/server/orders-db';
import { gatewayConfig, simulationEnabled } from '$lib/server/qris';
import { OUTLETS } from '$lib/core/outlets';
import { staticQrisImage } from '$lib/core/static-qris';
import type { ServerEnv } from '$lib/server/staff-session';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ request, platform, url }) => {
	const env = platform?.env as unknown as ServerEnv | undefined;
	const headers = { 'cache-control': 'no-store' };
	if (!posAuthorized(request, env)) return new Response(null, { status: 401, headers });
	if (!env?.DB) return new Response(null, { status: 503, headers });
	const staticOutlets = OUTLETS.filter((outlet) => staticQrisImage(outlet)).map(
		(outlet) => outlet.id
	);
	const payments = simulationEnabled(env, url.hostname)
		? 'simulation'
		: gatewayConfig(env, url)
			? env.MIDTRANS_ENVIRONMENT
			: staticOutlets.length
				? 'static'
				: 'disabled';
	const now = Date.now();
	const { results } = await env.DB.prepare(
		`SELECT outlet_id AS outlet, state, COUNT(*) AS count, MIN(updated_at) AS oldest
		 FROM orders WHERE
		 (state = 'PENDING_PAYMENT' AND COALESCE(payment_started_at, created_at) < ?) OR
		 (state IN ('PAID', 'CONFIRMED', 'PREPARING') AND updated_at < ?) OR
		 state = 'REFUND_PENDING'
		 GROUP BY outlet_id, state`
	)
		.bind(now - AWAITING_TTL_MS, now - 30 * 60_000)
		.all();
	const ok = payments !== 'disabled' && results.length === 0;
	return json(
		{ ok, payments, staticOutlets, overdue: results },
		{ headers, status: ok ? 200 : 503 }
	);
};
