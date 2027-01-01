import storefront from '../.svelte-kit/cloudflare/_worker.js';
import { isValidOutletId } from '../src/lib/core/outlets.ts';
import { purgeOld } from '../src/lib/server/orders-db/lifecycle.ts';

const SITE_HOST = 'www.zatiarasjuice.biz.id'; // Sama dengan SITE_URL di src/lib/seo.ts.

export interface OrderEventsEnv extends Cloudflare.Env {
	ORDER_EVENTS: DurableObjectNamespace;
}

// Satu room hibernasi per kode pengambilan. Hanya binding Worker yang bisa publish.
// Namespace menu terpisah menyimpan satu revisi cache per outlet, tanpa data pesanan.
export class OrderEvents implements DurableObject {
	private readonly state: DurableObjectState;

	constructor(state: DurableObjectState) {
		this.state = state;
	}

	async fetch(request: Request): Promise<Response> {
		const menu = new URL(request.url).pathname.startsWith('/api/menu/');
		if (request.method === 'POST') {
			// Simpan revisi baru sebelum browser melakukan fetch ulang dari isolate Worker mana pun.
			if (menu) await this.state.storage.put('revision', crypto.randomUUID());
			for (const socket of this.state.getWebSockets()) {
				try {
					socket.send('changed');
				} catch {
					// Browser bisa putus saat notifikasi sedang dikirim.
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
		if (url.protocol === 'http:' && url.hostname === SITE_HOST) {
			url.protocol = 'https:';
			return Response.redirect(url.href, 308);
		}
		const match = /^\/api\/orders\/(ZT-[A-Z2-9]{6})\/events$/.exec(url.pathname);
		const menu = /^\/api\/menu\/([a-z-]+)\/events$/.exec(url.pathname);
		if (!match && !menu) {
			const response = await storefront.fetch(request, env, ctx);
			if (url.hostname === SITE_HOST) return response;
			// Salinan di workers.dev (termasuk staging) tidak boleh masuk hasil pencarian.
			const copy = new Response(response.body, response);
			copy.headers.set('X-Robots-Tag', 'noindex');
			return copy;
		}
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
	},
	// Janji hapus 60 hari di halaman Privasi tetap berlaku walau tidak ada pesanan baru.
	async scheduled(event: ScheduledController, env: OrderEventsEnv): Promise<void> {
		await purgeOld(env.DB, event.scheduledTime);
	}
} satisfies ExportedHandler<OrderEventsEnv>;
