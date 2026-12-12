import { describe, expect, it } from 'vitest';
import { POST as createOrderPost } from './+server';
import { POST as posStatePost } from '../pos/orders/[id]/state/+server';

const fakeDb = {} as D1Database;
const validToken = 'a'.repeat(32);

describe('API hardening (/api/orders & /api/pos/orders/[id]/state)', () => {
	it('menolak body null, outlet tak dikenal, dan payload kebesaran pada POST /api/orders', async () => {
		const makeEvent = (body: string, headers: Record<string, string> = {}) =>
			({
				request: new Request('https://zatiarasjuice.id/api/orders', {
					method: 'POST',
					headers: { 'content-type': 'application/json', ...headers },
					body
				}),
				platform: { env: { DB: fakeDb } }
			}) as unknown as Parameters<typeof createOrderPost>[0];

		const rNull = await createOrderPost(makeEvent('null'));
		expect(rNull.status).toBe(400);

		const rOutlet = await createOrderPost(
			makeEvent(JSON.stringify({ outletId: 'unknown-branch', name: 'A', items: [] }))
		);
		expect(rOutlet.status).toBe(400);
		expect(await rOutlet.json()).toEqual({ error: 'outlet_invalid' });

		const rLarge = await createOrderPost(makeEvent('{}', { 'content-length': '20000' }));
		expect(rLarge.status).toBe(413);
	});

	it('menolak token POS tidak sah, body null, dan outlet tak dikenal pada POS state endpoint', async () => {
		const call = (token: string | null, body: string, id = 'ZT-ABCDEF') =>
			posStatePost({
				params: { id },
				request: new Request(`https://zatiarasjuice.id/api/pos/orders/${id}/state`, {
					method: 'POST',
					headers: {
						'content-type': 'application/json',
						...(token ? { authorization: `Bearer ${token}` } : {})
					},
					body
				}),
				platform: { env: { DB: fakeDb, POS_API_TOKEN: validToken } }
			} as unknown as Parameters<typeof posStatePost>[0]);

		expect((await call(null, '{}')).status).toBe(401);
		expect((await call('wrong-token', '{}')).status).toBe(401);
		expect((await call(validToken, 'null')).status).toBe(400);
		expect(
			(await call(validToken, JSON.stringify({ outletId: 'unknown', to: 'CONFIRMED' }))).status
		).toBe(400);
	});
});
