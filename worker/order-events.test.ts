import { afterEach, describe, expect, it, vi } from 'vitest';

const { storefrontFetch } = vi.hoisted(() => ({
	storefrontFetch: vi.fn(async () => new Response('storefront', { status: 200 }))
}));

vi.mock('../.svelte-kit/cloudflare/_worker.js', () => ({
	default: { fetch: storefrontFetch }
}));

import { d1 } from '../src/lib/server/d1-fixture';
import { SITE_URL } from '../src/lib/seo';
import worker, { OrderEvents, type OrderEventsEnv } from './order-events';

const NativeResponse = globalThis.Response;

function createState(sockets: { send: ReturnType<typeof vi.fn> }[] = []) {
	const store = new Map<string, unknown>();
	const accepted: WebSocket[] = [];
	const state = {
		storage: {
			get: vi.fn(async (key: string) => store.get(key)),
			put: vi.fn(async (key: string, value: unknown) => {
				store.set(key, value);
			})
		},
		getWebSockets: vi.fn(() => sockets as unknown as WebSocket[]),
		acceptWebSocket: vi.fn((ws: WebSocket) => accepted.push(ws))
	};
	return { state: state as unknown as DurableObjectState, store, accepted, mock: state };
}

function createEnv(firstResult: unknown = null) {
	const stubFetch = vi.fn(async () => new Response(null, { status: 200 }));
	const getByName = vi.fn(() => ({ fetch: stubFetch }));
	const first = vi.fn(async () => firstResult);
	const bind = vi.fn(() => ({ first }));
	const prepare = vi.fn(() => ({ bind }));
	const env = {
		DB: { prepare } as unknown as D1Database,
		ORDER_EVENTS: { getByName } as unknown as DurableObjectNamespace,
		ASSETS: { fetch: vi.fn() } as unknown as Fetcher,
		POS_MENU_URL: 'https://pos.example.test',
		POS_API_TOKEN: 'token'
	} satisfies OrderEventsEnv;
	return { env, getByName, stubFetch, prepare, bind, first };
}

afterEach(() => {
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

describe('OrderEvents Durable Object', () => {
	it('commits menu revision on POST, broadcasts to open sockets, and ignores closed socket errors', async () => {
		const healthy = { send: vi.fn() };
		const broken = {
			send: vi.fn(() => {
				throw new Error('disconnected');
			})
		};
		const { state, store, mock } = createState([healthy, broken]);
		const room = new OrderEvents(state);

		const res = await room.fetch(
			new Request('https://order.internal/api/menu/juanda/change', { method: 'POST' })
		);
		expect(res.status).toBe(204);
		expect(mock.storage.put).toHaveBeenCalledWith('revision', expect.any(String));
		expect(typeof store.get('revision')).toBe('string');
		expect(healthy.send).toHaveBeenCalledWith('changed');
		expect(broken.send).toHaveBeenCalledWith('changed');

		const orderRoom = new OrderEvents(createState([healthy]).state);
		const orderRes = await orderRoom.fetch(
			new Request('https://order.internal/change', { method: 'POST' })
		);
		expect(orderRes.status).toBe(204);
	});

	it('returns stored menu revision and rejects non-websocket GETs with 426', async () => {
		const { state, store } = createState();
		const room = new OrderEvents(state);

		const emptyRev = await room.fetch(new Request('https://order.internal/api/menu/revision'));
		expect(emptyRev.status).toBe(200);
		expect(await emptyRev.text()).toBe('');

		store.set('revision', 'rev-42');
		const rev = await room.fetch(new Request('https://order.internal/api/menu/revision'));
		expect(await rev.text()).toBe('rev-42');

		const nonWs = await room.fetch(
			new Request('https://order.internal/api/orders/ZT-ABC234/events')
		);
		expect(nonWs.status).toBe(426);
	});

	it('enforces socket caps (12 for order, 1000 for menu) with 429', async () => {
		const orderSockets = Array.from({ length: 12 }, () => ({ send: vi.fn() }));
		const orderRoom = new OrderEvents(createState(orderSockets).state);
		const orderCap = await orderRoom.fetch(
			new Request('https://order.internal/api/orders/ZT-ABC234/events', {
				headers: { upgrade: 'websocket' }
			})
		);
		expect(orderCap.status).toBe(429);

		const menuRoom999 = new OrderEvents(
			createState(Array.from({ length: 1000 }, () => ({ send: vi.fn() }))).state
		);
		const menuCap = await menuRoom999.fetch(
			new Request('https://order.internal/api/menu/juanda/events', {
				headers: { upgrade: 'websocket' }
			})
		);
		expect(menuCap.status).toBe(429);
	});

	it('accepts valid websocket upgrades (101) and closes client messages/closes cleanly', async () => {
		const clientSocket = { close: vi.fn() } as unknown as WebSocket;
		const serverSocket = { close: vi.fn() } as unknown as WebSocket;
		vi.stubGlobal(
			'WebSocketPair',
			class {
				0 = clientSocket;
				1 = serverSocket;
			}
		);
		vi.stubGlobal(
			'Response',
			new Proxy(NativeResponse, {
				construct(
					target,
					args: [BodyInit | null | undefined, ResponseInit | undefined],
					newTarget
				) {
					const [, init] = args;
					if (init?.status === 101) {
						return { status: 101, headers: new Headers(init.headers), webSocket: init.webSocket };
					}
					return Reflect.construct(target, args, newTarget);
				}
			})
		);

		const { state, accepted } = createState();
		const room = new OrderEvents(state);
		const res = (await room.fetch(
			new Request('https://order.internal/api/orders/ZT-ABC234/events', {
				headers: { upgrade: 'WebSocket' }
			})
		)) as unknown as { status: number; webSocket: WebSocket };

		expect(res.status).toBe(101);
		expect(res.webSocket).toBe(clientSocket);
		expect(accepted).toEqual([serverSocket]);

		room.webSocketMessage(serverSocket);
		expect(serverSocket.close).toHaveBeenCalledWith(1008, 'Read only');

		room.webSocketClose(serverSocket);
		expect(serverSocket.close).toHaveBeenCalledWith(1000);
	});
});

describe('worker fetch entrypoint', () => {
	const ctx = {} as ExecutionContext;

	it('delegates non-events paths to storefront.fetch', async () => {
		const { env } = createEnv();
		const req = new Request('https://zatiarasjuice.id/menu');
		const res = await worker.fetch(req, env, ctx);
		expect(res.status).toBe(200);
		expect(storefrontFetch).toHaveBeenCalledWith(req, env, ctx);
	});

	it('rejects non-GET (405), mismatched origin (403), and non-websocket (426)', async () => {
		const { env } = createEnv();
		const base = 'https://zatiarasjuice.id/api/orders/ZT-ABC234/events';

		expect((await worker.fetch(new Request(base, { method: 'POST' }), env, ctx)).status).toBe(405);

		expect(
			(
				await worker.fetch(
					new Request(base, { headers: { origin: 'https://evil.test', upgrade: 'websocket' } }),
					env,
					ctx
				)
			).status
		).toBe(403);

		expect(
			(
				await worker.fetch(
					new Request(base, { headers: { origin: 'https://zatiarasjuice.id' } }),
					env,
					ctx
				)
			).status
		).toBe(426);
	});

	it('validates menu outlets and routes valid menu events to ORDER_EVENTS', async () => {
		const { env, getByName, stubFetch } = createEnv();
		const wsHeaders = { origin: 'https://zatiarasjuice.id', upgrade: 'websocket' };

		const invalid = await worker.fetch(
			new Request('https://zatiarasjuice.id/api/menu/unknown-branch/events', {
				headers: wsHeaders
			}),
			env,
			ctx
		);
		expect(invalid.status).toBe(404);
		expect(getByName).not.toHaveBeenCalled();

		const req = new Request('https://zatiarasjuice.id/api/menu/juanda/events', {
			headers: wsHeaders
		});
		const valid = await worker.fetch(req, env, ctx);
		expect(valid.status).toBe(200);
		expect(getByName).toHaveBeenCalledWith('menu:juanda');
		expect(stubFetch).toHaveBeenCalledWith(req);
	});

	it('returns 404 for unknown orders and routes existing orders to ORDER_EVENTS', async () => {
		const wsHeaders = { origin: 'https://zatiarasjuice.id', upgrade: 'websocket' };

		const missing = createEnv(null);
		const res404 = await worker.fetch(
			new Request('https://zatiarasjuice.id/api/orders/ZT-ABC234/events', { headers: wsHeaders }),
			missing.env,
			ctx
		);
		expect(res404.status).toBe(404);
		expect(missing.prepare).toHaveBeenCalledWith('SELECT 1 FROM orders WHERE id = ?');
		expect(missing.bind).toHaveBeenCalledWith('ZT-ABC234');
		expect(missing.getByName).not.toHaveBeenCalled();

		const found = createEnv({ 1: 1 });
		const req = new Request('https://zatiarasjuice.id/api/orders/ZT-ABC234/events', {
			headers: wsHeaders
		});
		const resOk = await worker.fetch(req, found.env, ctx);
		expect(resOk.status).toBe(200);
		expect(found.getByName).toHaveBeenCalledWith('ZT-ABC234');
		expect(found.stubFetch).toHaveBeenCalledWith(req);
	});
});

it('jadwal harian menghapus data lewat masa simpan tanpa menunggu pesanan baru', async () => {
	const DB = d1();
	const now = Date.parse('2026-12-26T19:00:00Z');
	const add = DB.prepare('INSERT INTO order_visitors (visitor, at) VALUES (?, ?)');
	await add.bind('lama', now - 31 * 60_000).run();
	await add.bind('baru', now - 60_000).run();
	const event = DB.prepare('INSERT INTO order_events (order_id, to_state, at) VALUES (?, ?, ?)');
	await event.bind('ZT-LAMA22', 'CANCELLED', now - 61 * 86400e3).run();
	await event.bind('ZT-BARU22', 'CANCELLED', now - 59 * 86400e3).run();

	await worker.scheduled({ scheduledTime: now } as ScheduledController, { ...createEnv().env, DB });

	const visitors = await DB.prepare('SELECT visitor FROM order_visitors').all();
	const events = await DB.prepare('SELECT order_id FROM order_events').all();
	expect(visitors.results).toEqual([{ visitor: 'baru' }]);
	expect(events.results).toEqual([{ order_id: 'ZT-BARU22' }]);
});

describe('alamat resmi website', () => {
	const ctx = {} as ExecutionContext;

	it('mengalihkan http ke https tanpa membuka halaman', async () => {
		const response = await worker.fetch(
			new Request('http://www.zatiarasjuice.biz.id/menu?outlet=juanda'),
			createEnv().env,
			ctx
		);
		expect(response.status).toBe(308);
		expect(response.headers.get('location')).toBe(
			'https://www.zatiarasjuice.biz.id/menu?outlet=juanda'
		);
		expect(storefrontFetch).not.toHaveBeenCalled();
	});

	it('menutup salinan workers.dev dari mesin pencari, bukan alamat resmi', async () => {
		const robots = async (host: string) =>
			(await worker.fetch(new Request(`https://${host}/`), createEnv().env, ctx)).headers.get(
				'x-robots-tag'
			);
		expect(await robots('zatiarasjuice-staging.example.workers.dev')).toBe('noindex');
		expect(await robots('www.zatiarasjuice.biz.id')).toBeNull();
		expect(new URL(SITE_URL).hostname).toBe('www.zatiarasjuice.biz.id');
	});
});
