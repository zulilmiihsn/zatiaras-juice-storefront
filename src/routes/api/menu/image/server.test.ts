import { afterEach, describe, expect, it, vi } from 'vitest';
import { GET } from './+server';

const validKey = 'produk/juanda/550e8400-e29b-41d4-a716-446655440000.webp';
const env = {
	POS_MENU_URL: 'https://pos.example.test',
	POS_API_TOKEN: 'a'.repeat(32)
};

function callGet(key: string | null, customEnv: unknown = env) {
	const url = new URL('https://web.example.test/api/menu/image');
	if (key !== null) url.searchParams.set('key', key);
	return GET({
		url,
		platform: customEnv === null ? undefined : { env: customEnv }
	} as unknown as Parameters<typeof GET>[0]);
}

describe('/api/menu/image', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('returns 404 for missing or invalid key without calling fetch', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);

		expect((await callGet(null)).status).toBe(404);
		expect((await callGet('../secret.png')).status).toBe(404);
		expect((await callGet('produk/juanda/evil.svg')).status).toBe(404);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('returns 404 when POS menu config is missing or invalid', async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);

		expect((await callGet(validKey, null)).status).toBe(404);
		expect((await callGet(validKey, {})).status).toBe(404);
		expect(
			(
				await callGet(validKey, {
					POS_MENU_URL: 'http://pos.example.test',
					POS_API_TOKEN: 'a'.repeat(32)
				})
			).status
		).toBe(404);
		expect(
			(
				await callGet(validKey, {
					POS_MENU_URL: 'https://pos.example.test',
					POS_API_TOKEN: 'short'
				})
			).status
		).toBe(404);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it('returns 502 for disallowed content-type and 404 when upstream returns 404', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
		vi.stubGlobal(
			'fetch',
			async () =>
				new Response('<html>nope</html>', { status: 200, headers: { 'content-type': 'text/html' } })
		);
		expect((await callGet(validKey)).status).toBe(502);

		vi.stubGlobal(
			'fetch',
			async () =>
				new Response('<svg/>', { status: 200, headers: { 'content-type': 'image/svg+xml' } })
		);
		expect((await callGet(validKey)).status).toBe(502);

		vi.stubGlobal(
			'fetch',
			async () => new Response(null, { status: 404, headers: { 'content-type': 'text/plain' } })
		);
		expect((await callGet(validKey)).status).toBe(404);

		vi.stubGlobal('fetch', async () => {
			throw new Error('network down');
		});
		expect((await callGet(validKey)).status).toBe(502);
		warn.mockRestore();
	});

	it('proxies valid image responses with nosniff and cache headers', async () => {
		const bytes = new Uint8Array([1, 2, 3, 4]);
		const fetchMock = vi.fn(
			async () =>
				new Response(bytes, {
					status: 200,
					headers: { 'content-type': 'image/webp' }
				})
		);
		vi.stubGlobal('fetch', fetchMock);

		const res = await callGet(validKey);
		expect(res.status).toBe(200);
		expect(res.headers.get('content-type')).toBe('image/webp');
		expect(res.headers.get('x-content-type-options')).toBe('nosniff');
		expect(res.headers.get('cache-control')).toBe('public, max-age=86400');
		expect(new Uint8Array(await res.arrayBuffer())).toEqual(bytes);
		expect(fetchMock).toHaveBeenCalledWith(
			`https://pos.example.test/api/upload?key=${encodeURIComponent(validKey)}`,
			expect.objectContaining({ redirect: 'manual' })
		);
	});
});
