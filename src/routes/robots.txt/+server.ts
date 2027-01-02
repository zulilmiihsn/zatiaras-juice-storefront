import { SITE_URL } from '$lib/seo';

export function GET(): Response {
	// Secara default, izinkan crawling halaman publik.
	const body = [
		'User-agent: *',
		'Allow: /',
		'Allow: /api/menu/image?',
		'Disallow: /cart',
		'Disallow: /checkout',
		'Disallow: /order/',
		'Disallow: /track',
		'Disallow: /group/',
		'Disallow: /kiosk',
		'Disallow: /qa',
		'Disallow: /api/',
		`Sitemap: ${SITE_URL}/sitemap.xml`,
		''
	].join('\n');
	return new Response(body, { headers: { 'content-type': 'text/plain' } });
}
