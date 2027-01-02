import type { Handle } from '@sveltejs/kit';

// Halaman yang dirender server. Berkas statis dan halaman prerender memakai /_headers; jaga keduanya sama.
export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.set(
		'Content-Security-Policy',
		"frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'"
	);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
	response.headers.set('Strict-Transport-Security', 'max-age=31536000');
	return response;
};
