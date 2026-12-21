import storefront from '../.svelte-kit/cloudflare/_worker.js';
import { isValidOutletId } from '../src/lib/core/outlets.ts';

export interface OrderEventsEnv extends Cloudflare.Env {
	ORDER_EVENTS: DurableObjectNamespace;
}

// One hibernating room per pickup code. Only the Worker binding can publish.
// The separate menu namespace carries one cache revision per outlet and no order data.
export class OrderEvents implements DurableObject {
	private readonly state: DurableObjectState;

	constructor(state: DurableObjectState) {
		this.state = state;
	}

	async fetch(request: Request): Promise<Response> {
		const menu = new URL(request.url).pathname.startsWith('/api/menu/');
		if (request.method === 'POST') {
			// Commit the new revision before browsers refetch from any Worker isolate.
			if (menu) await this.state.storage.put('revision', crypto.randomUUID());
			for (const socket of this.state.getWebSockets()) {
				try {
					socket.send('changed');
				} catch {
					// A browser can disconnect while a notification is in flight.
				}
			}
			return new Response(null, { status: 204 });
		}
		if (menu && new URL(request.url).pathname === '/api/menu/revision') {
			const revision = await this.state.storage.get<string>('revision');
			return new Response(revision ?? '');
		}
		if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
			return new Response(null, { status: 426 });
		if (this.state.getWebSockets().length >= (menu ? 1000 : 12))
			return new Response(null, { status: 429 });
		const [client, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket];
		this.state.acceptWebSocket(server);
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(socket: WebSocket): void {
		socket.close(1008, 'Read only');
	}

	webSocketClose(socket: WebSocket): void {
		socket.close(1000);
	}
}

export default {
	async fetch(request: Request, env: OrderEventsEnv, ctx: ExecutionContext): Promise<Response> {
		const url = new URL(request.url);
		const match = /^\/api\/orders\/(ZT-[A-Z2-9]{6})\/events$/.exec(url.pathname);
		const menu = /^\/api\/menu\/([a-z-]+)\/events$/.exec(url.pathname);
		if (!match && !menu) return storefront.fetch(request, env, ctx);
		if (request.method !== 'GET') return new Response(null, { status: 405 });
		if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
		if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
			return new Response(null, { status: 426 });
		if (menu) {
			if (!isValidOutletId(menu[1])) return new Response(null, { status: 404 });
			return env.ORDER_EVENTS.getByName('menu:' + menu[1]).fetch(request);
		}
		const order = await env.DB.prepare('SELECT 1 FROM orders WHERE id = ?').bind(match![1]).first();
		if (!order) return new Response(null, { status: 404 });
		return env.ORDER_EVENTS.getByName(match![1]).fetch(request);
	}
} satisfies ExportedHandler<OrderEventsEnv>;
