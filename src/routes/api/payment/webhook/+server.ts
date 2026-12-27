import { json } from '@sveltejs/kit';
import { gatewayConfig, verifyQrisNotification } from '$lib/server/qris';
import { serverEnv } from '$lib/server/secrets';
import type { RequestHandler } from './$types';
import { notifyPayment } from '$lib/server/order-events';

const MAX_BODY_BYTES = 16_384;

export const POST: RequestHandler = async ({ platform, request }) => {
	const env = serverEnv(platform);
	const gateway = request && gatewayConfig(env, new URL(request.url));
	if (!gateway || !env?.DB)
		return json({ result: 'rejected', why: 'payment_provider_not_configured' }, { status: 503 });
	// Content-length bisa tidak ada (chunked), jadi ukuran body tetap dicek setelah dibaca.
	if (Number(request.headers.get('content-length')) > MAX_BODY_BYTES)
		return new Response(null, { status: 413 });
	let event: unknown;
	try {
		const bytes = await request.arrayBuffer();
		if (bytes.byteLength > MAX_BODY_BYTES) return new Response(null, { status: 413 });
		event = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		event = null;
	}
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
