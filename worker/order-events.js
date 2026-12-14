import storefront from '../.svelte-kit/cloudflare/_worker.js';

// One hibernating room per pickup code. Only the Worker binding can publish.
export class OrderEvents {
	constructor(state) {
		this.state = state;
	}

	fetch(request) {
		if (request.method === 'POST') {
			for (const socket of this.state.getWebSockets()) {
				try {
					socket.send('changed');
				} catch {
					// A browser can disconnect while a notification is in flight.
				}
			}
			return new Response(null, { status: 204 });
		}
		if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
			return new Response(null, { status: 426 });
		if (this.state.getWebSockets().length >= 12) return new Response(null, { status: 429 });
		const [client, server] = Object.values(new WebSocketPair());
		this.state.acceptWebSocket(server);
		return new Response(null, { status: 101, webSocket: client });
	}

	webSocketMessage(socket) {
		socket.close(1008, 'Read only');
	}

	webSocketClose(socket) {
		socket.close(1000);
	}
}

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);
		const match = /^\/api\/orders\/(ZT-[A-Z2-9]{6})\/events$/.exec(url.pathname);
		if (!match) return storefront.fetch(request, env, ctx);
		if (request.method !== 'GET') return new Response(null, { status: 405 });
		if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
		if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket')
			return new Response(null, { status: 426 });
		const order = await env.DB.prepare('SELECT 1 FROM orders WHERE id = ?').bind(match[1]).first();
		if (!order) return new Response(null, { status: 404 });
		return env.ORDER_EVENTS.getByName(match[1]).fetch(request);
	}
};
