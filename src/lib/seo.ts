// SEO_AI_DISCOVERY. Fakta server-readable, bukan slogan only.
// ADR 2026-09-25: multi-city entity hierarchy Samarinda/Berau/Balikpapan.
import type { Outlet } from './core/contracts';
import { CITIES, outletPath } from './core/outlets';
import { normalizeWaNumber } from './core/format';
import { outletMapPoint } from './location/map';

export const SITE_URL = 'https://www.zatiarasjuice.biz.id'; // Host canonical diverifikasi 2026-12-24.
export const SITE_NAME = 'Zatiaras Juice';
export const INSTAGRAM_URL = 'https://instagram.com/zatiaras_juice';

export function canonical(path: string): string {
	return `${SITE_URL}${path}`;
}

// Bungkus payload JSON-LD dalam tag script dan netralkan `<` supaya string tak tepercaya
// tidak pernah bisa keluar dari `<script>` di dalam HTML.
export function jsonLdTag(json: string): string {
	return `<script type="application/ld+json">${json.replace(/</g, '\\u003c')}</` + 'script>';
}

export function orgJsonLd(): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'Organization',
		'@id': canonical('/#organization'),
		name: SITE_NAME,
		url: SITE_URL,
		areaServed: CITIES.map((city) => city.name),
		sameAs: [INSTAGRAM_URL]
	});
}

export function websiteJsonLd(): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		'@id': canonical('/#website'),
		name: SITE_NAME,
		url: canonical('/'),
		inLanguage: 'id',
		publisher: { '@id': canonical('/#organization') }
	});
}

export function localBusinessJsonLd(outlet: Outlet): string {
	const url = canonical(outletPath(outlet));
	const hours = /^(Mon-Sun|Mon-Sat) (\d{2}:\d{2}-\d{2}:\d{2})(?:; Sunday closed)?$/.exec(
		outlet.hours
	);
	const phone =
		outlet.phone && !outlet.phone.startsWith('VERIFY')
			? normalizeWaNumber(outlet.phone)
			: undefined;
	const point = outletMapPoint(outlet);
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'FoodEstablishment',
		'@id': `${url}#outlet`,
		name: `${SITE_NAME} ${outlet.name} ${outlet.city}`,
		url,
		parentOrganization: { '@id': canonical('/#organization') },
		address:
			outlet.verified && !outlet.address.startsWith('VERIFY')
				? {
						'@type': 'PostalAddress',
						addressLocality: outlet.city,
						addressRegion: 'Kalimantan Timur',
						addressCountry: 'ID',
						streetAddress: outlet.address
					}
				: undefined,
		telephone: phone ? `+${phone}` : undefined,
		geo: point ? { '@type': 'GeoCoordinates', latitude: point[1], longitude: point[0] } : undefined,
		hasMap: outlet.mapsUrl,
		menu: canonical(`/menu?outlet=${outlet.id}`),
		openingHours:
			outlet.verified && hours
				? `${hours[1] === 'Mon-Sat' ? 'Mo-Sa' : 'Mo-Su'} ${hours[2]}`
				: undefined
	});
}

export interface ProductOffer {
	price: number;
	availability: 'InStock' | 'OutOfStock' | 'InStoreOnly';
}

/** Penawaran untuk Google: harga POS, dan InStoreOnly selama checkout web outlet masih tertutup. */
export function productOffer(
	price: number,
	available: boolean,
	online: boolean
): ProductOffer | undefined {
	if (!(price > 0)) return undefined;
	if (!available) return { price, availability: 'OutOfStock' };
	return { price, availability: online ? 'InStock' : 'InStoreOnly' };
}

export function productJsonLd(args: {
	name: string;
	description: string;
	url: string;
	image?: string;
	offer: ProductOffer;
}): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'Product',
		name: args.name,
		description: args.description,
		url: args.url,
		image: args.image,
		brand: { '@type': 'Brand', name: SITE_NAME },
		offers: {
			'@type': 'Offer',
			priceCurrency: 'IDR',
			price: args.offer.price,
			availability: `https://schema.org/${args.offer.availability}`,
			url: args.url
		}
	});
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'BreadcrumbList',
		itemListElement: items.map((it, i) => ({
			'@type': 'ListItem',
			position: i + 1,
			name: it.name,
			item: it.url
		}))
	});
}

export function faqJsonLd(items: { q: string; a: string }[]): string {
	return JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		mainEntity: items.map((it) => ({
			'@type': 'Question',
			name: it.q,
			acceptedAnswer: { '@type': 'Answer', text: it.a }
		}))
	});
}
