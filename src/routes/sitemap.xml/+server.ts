import { CITIES, OUTLETS, outletPath } from '$lib/core/outlets';
import { MENU } from '$lib/data/menu';
import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
import { canonical } from '$lib/seo';

const STATIC_PATHS = [
	'/',
	'/menu',
	...MENU_GUIDES.map(guidePath),
	'/locations',
	...CITIES.map((city) => `/${city.id}`),
	...OUTLETS.map(outletPath),
	'/about',
	'/group',
	'/feedback',
	'/privacy',
	'/terms'
];

export function GET(): Response {
	const urls = [...STATIC_PATHS, ...MENU.map((m) => `/menu/${m.slug}`)];
	const body = `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((path) => `<url><loc>${canonical(path)}</loc></url>`).join('')}</urlset>`;
	return new Response(body, { headers: { 'content-type': 'application/xml' } });
}
