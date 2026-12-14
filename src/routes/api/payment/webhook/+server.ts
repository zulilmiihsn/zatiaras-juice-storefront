import { json } from '@sveltejs/kit';
import { gatewayConfig, verifyQrisNotification } from '$lib/server/qris';
import type { ServerEnv } from '$lib/server/staff-session';
import type { RequestHandler } from './$types';
import { notifyPayment } from '$lib/server/order-events';

export const POST: RequestHandler = async ({ platform, request }) => {
	const env = platform?.env as unknown as ServerEnv | undefined;
	const gateway = request && gatewayConfig(env, new URL(request.url));
	if (!gateway || !env?.DB)
		return json({ result: 'rejected', why: 'payment_provider_not_configured' }, { status: 503 });
	if (Number(request.headers.get('content-length')) > 16384)
		return new Response(null, { status: 413 });
	const event = await request.json().catch(() => null);
	if (!event || typeof event !== 'object' || Array.isArray(event))
		return new Response(null, { status: 400 });
	try {
		const result = await verifyQrisNotification(env.DB, gateway, event as Record<string, unknown>);
		if (result === 'applied') {
			const id = String((event as Record<string, unknown>).order_id).slice(0, 9);
			notifyPayment(platform, id);
		}
		return json({ result }, { status: result === 'rejected' ? 403 : 200 });
	} catch {
		console.error('[qris] Konfirmasi pembayaran belum dapat diproses');
		return json({ result: 'retry' }, { status: 503 });
	}
};
