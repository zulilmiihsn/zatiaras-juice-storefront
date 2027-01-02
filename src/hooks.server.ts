import type { Handle } from '@sveltejs/kit';

// Halaman yang dirender server. Berkas statis dan halaman prerender memakai /_headers; jaga keduanya sama.
const CSP = [
	"default-src 'self'",
	"script-src 'self' 'unsafe-inline'",
	"style-src 'self' 'unsafe-inline'",
	"img-src 'self' data: blob: https://tiles.openfreemap.org https://api.midtrans.com https://api.sandbox.midtrans.com",
	"font-src 'self' data:",
	"connect-src 'self' blob: data: https://tiles.openfreemap.org",
	"worker-src 'self' blob:",
	"child-src 'self' blob:",
	"media-src 'self'",
	"frame-ancestors 'self'",
	"base-uri 'self'",
	"form-action 'self'",
	"object-src 'none'"
].join('; ');

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	response.headers.append('Content-Security-Policy', CSP);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
	response.headers.set('Strict-Transport-Security', 'max-age=31536000');
	return response;
};
