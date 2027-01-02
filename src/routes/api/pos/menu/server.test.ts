import { describe, expect, it, vi } from 'vitest';
import { POST } from './+server';

const TOKEN = 'fixture-token-for-pos-menu-invalidation';

describe('POST /api/pos/menu', () => {
	it('invalidates displayMenu cache and notifies ORDER_EVENTS for a valid outlet', async () => {
		const del = vi.fn(async () => true);
		const fetchStub = vi.fn(async () => new Response(null, { status: 204 }));
		const getByName = vi.fn(() => ({ fetch: fetchStub }));
		const response = await POST({
			request: new Request('https://web.test/api/pos/menu?outlet=juanda', {
				method: 'POST',
				headers: { authorization: `Bearer ${TOKEN}` }
			}),
			url: new URL('https://web.test/api/pos/menu?outlet=juanda'),
			platform: {
				env: {
					POS_API_TOKEN: TOKEN,
					POS_MENU_URL: 'https://pos.test.invalid/',
					ORDER_EVENTS: { getByName }
				},
				caches: { default: { delete: del } }
			}
		} as unknown as Parameters<typeof POST>[0]);
		expect(response.status).toBe(204);
		expect(del).toHaveBeenCalledWith('https://pos.test.invalid/__web-display-menu/v1/juanda');
		expect(getByName).toHaveBeenCalledWith('menu:juanda');
		expect(fetchStub).toHaveBeenCalledWith('https://events.internal/api/menu/change', {
			method: 'POST'
		});
	});

	it('rejects unauthorized requests and unknown outlets before invalidating', async () => {
		const del = vi.fn(async () => true);
		const call = (outlet: string, auth?: string) =>
			POST({
				request: new Request(`https://web.test/api/pos/menu?outlet=${outlet}`, {
					method: 'POST',
					headers: auth ? { authorization: auth } : {}
				}),
				url: new URL(`https://web.test/api/pos/menu?outlet=${outlet}`),
				platform: {
					env: { POS_API_TOKEN: TOKEN },
					caches: { default: { delete: del } }
				}
			} as unknown as Parameters<typeof POST>[0]);
		expect((await call('juanda')).status).toBe(401);
		expect((await call('unknown', `Bearer ${TOKEN}`)).status).toBe(400);
		expect(del).not.toHaveBeenCalled();
	});
});
