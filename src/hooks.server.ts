import type { Handle } from '@sveltejs/kit';

// Halaman yang dirender server. Berkas statis dan halaman prerender memakai /_headers; jaga keduanya sama.
export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set('Content-Security-Policy', "frame-ancestors 'self'");
	response.headers.set('X-Content-Type-Options', 'nosniff');
	return response;
};
