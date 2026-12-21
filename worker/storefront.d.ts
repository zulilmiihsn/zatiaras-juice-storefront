declare module '../.svelte-kit/cloudflare/_worker.js' {
	const storefront: {
		fetch(
			request: Request,
			env: Cloudflare.Env,
			ctx: ExecutionContext
		): Promise<Response> | Response;
	};
	export default storefront;
}
