import type { RequestHandler } from './$types';
import { isPosImageKey } from '$lib/core/live-menu';
import { posMenuConfig } from '$lib/server/pos-menu';
import type { ServerEnv } from '$lib/server/staff-session';

const allowedTypes = new Set(['image/webp', 'image/png', 'image/jpeg']);

export const GET: RequestHandler = async ({ url, platform }) => {
	const key = url.searchParams.get('key');
	if (!isPosImageKey(key)) return new Response(null, { status: 404 });
	const config = posMenuConfig(platform?.env as unknown as ServerEnv | undefined);
	if (!config) return new Response(null, { status: 404 });
	try {
		const source = new URL('/api/upload', config.base);
		source.searchParams.set('key', key);
		const image = await fetch(source.href, {
			signal: AbortSignal.timeout(5000),
			redirect: 'manual'
		});
		const type = image.headers.get('content-type');
		if (!image.ok || !type || !allowedTypes.has(type)) {
			await image.body?.cancel();
			console.warn('[pos-image] respons bukan gambar', image.status, type);
			return new Response(null, { status: image.status === 404 ? 404 : 502 });
		}
		return new Response(image.body, {
			headers: {
				'content-type': type,
				'cache-control': 'public, max-age=86400',
				'x-content-type-options': 'nosniff'
			}
		});
	} catch (error) {
		console.warn('[pos-image] gambar POS tidak tersedia', error);
		return new Response(null, { status: 502 });
	}
};
