// Lihat https://svelte.dev/docs/kit/types#app.d.ts
// untuk informasi tentang interface ini
declare global {
	namespace App {
		interface Platform {
			env: Env & { ORDER_EVENTS?: DurableObjectNamespace };
			ctx: ExecutionContext;
			caches: CacheStorage;
			cf?: IncomingRequestCfProperties;
		}

		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
	}
}

export {};
