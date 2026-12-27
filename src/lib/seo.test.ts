import { describe, expect, it } from 'vitest';
import { getOutlet } from './core/outlets';
import {
	INSTAGRAM_URL,
	SITE_NAME,
	SITE_URL,
	breadcrumbJsonLd,
	canonical,
	faqJsonLd,
	jsonLdTag,
	localBusinessJsonLd,
	orgJsonLd,
	productJsonLd,
	productOffer,
	websiteJsonLd
} from './seo';

describe('seo helpers', () => {
	it('builds canonical URLs from SITE_URL', () => {
		expect(SITE_URL).toBe('https://www.zatiarasjuice.biz.id');
		expect(canonical('/menu')).toBe(`${SITE_URL}/menu`);
		expect(canonical('/')).toBe(`${SITE_URL}/`);
	});

	it('wraps JSON-LD in a script tag and escapes angle brackets', () => {
		const raw = '{"name":"</script><script>alert(1)</script>"}';
		const tag = jsonLdTag(raw);
		expect(tag).toBe(
			'<script type="application/ld+json">{"name":"\\u003c/script>\\u003cscript>alert(1)\\u003c/script>"}</script>'
		);
		expect(tag.match(/<script/g)).toHaveLength(1);
		expect(tag.match(/<\/script>/g)).toHaveLength(1);
	});

	it('serializes organization JSON-LD', () => {
		expect(JSON.parse(orgJsonLd())).toEqual({
			'@context': 'https://schema.org',
			'@type': 'Organization',
			'@id': canonical('/#organization'),
			name: SITE_NAME,
			url: SITE_URL,
			areaServed: ['Samarinda', 'Berau', 'Balikpapan'],
			sameAs: [INSTAGRAM_URL]
		});
		expect(JSON.parse(websiteJsonLd())).toMatchObject({
			'@type': 'WebSite',
			url: canonical('/'),
			publisher: { '@id': canonical('/#organization') }
		});
	});

	it('serializes localBusinessJsonLd with brand prefixing and VERIFY filtering', () => {
		const outlet = getOutlet('kutilang')!;
		const verified = JSON.parse(localBusinessJsonLd(outlet));
		expect(verified).toMatchObject({
			'@context': 'https://schema.org',
			'@type': 'FoodEstablishment',
			name: `${SITE_NAME} Kutilang Balikpapan`,
			url: `${SITE_URL}/balikpapan/kutilang`,
			geo: {
				'@type': 'GeoCoordinates',
				latitude: outlet.coordinates?.latitude,
				longitude: outlet.coordinates?.longitude
			},
			address: {
				'@type': 'PostalAddress',
				addressLocality: 'Balikpapan',
				addressCountry: 'ID',
				streetAddress: outlet.address
			},
			openingHours: 'Mo-Su 07:00-23:30',
			hasMap: outlet.mapsUrl,
			telephone: '+6281350354856'
		});

		const unverified = JSON.parse(
			localBusinessJsonLd({
				...outlet,
				verified: false,
				coordinates: undefined,
				phone: 'VERIFY_VIA_OPS',
				hours: 'VERIFY_VIA_OPS',
				address: 'VERIFY_VIA_GBP'
			})
		);
		expect(unverified).not.toHaveProperty('address');
		expect(unverified).not.toHaveProperty('telephone');
		expect(unverified).not.toHaveProperty('geo');
		expect(unverified).not.toHaveProperty('openingHours');
	});

	it('serializes product, breadcrumb, and FAQ JSON-LD payloads', () => {
		expect(
			JSON.parse(
				productJsonLd({
					name: 'Jus Alpukat',
					description: 'Alpukat segar',
					url: `${SITE_URL}/menu/jus-alpukat`,
					offer: { price: 22000, availability: 'InStock' }
				})
			)
		).toEqual({
			'@context': 'https://schema.org',
			'@type': 'Product',
			name: 'Jus Alpukat',
			description: 'Alpukat segar',
			url: `${SITE_URL}/menu/jus-alpukat`,
			brand: { '@type': 'Brand', name: SITE_NAME },
			offers: {
				'@type': 'Offer',
				priceCurrency: 'IDR',
				price: 22000,
				availability: 'https://schema.org/InStock',
				url: `${SITE_URL}/menu/jus-alpukat`
			}
		});
		expect(productOffer(20000, true, true)?.availability).toBe('InStock');
		expect(productOffer(20000, true, false)).toEqual({
			price: 20000,
			availability: 'InStoreOnly'
		});
		expect(productOffer(20000, false, true)?.availability).toBe('OutOfStock');
		expect(productOffer(0, true, true)).toBeUndefined();

		expect(
			JSON.parse(
				breadcrumbJsonLd([
					{ name: 'Home', url: SITE_URL },
					{ name: 'Menu', url: `${SITE_URL}/menu` }
				])
			)
		).toEqual({
			'@context': 'https://schema.org',
			'@type': 'BreadcrumbList',
			itemListElement: [
				{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
				{ '@type': 'ListItem', position: 2, name: 'Menu', item: `${SITE_URL}/menu` }
			]
		});
		expect(JSON.parse(breadcrumbJsonLd([])).itemListElement).toEqual([]);

		expect(
			JSON.parse(faqJsonLd([{ q: 'Buka jam berapa?', a: 'Setiap hari 07.00-23.00 WITA.' }]))
		).toEqual({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: [
				{
					'@type': 'Question',
					name: 'Buka jam berapa?',
					acceptedAnswer: { '@type': 'Answer', text: 'Setiap hari 07.00-23.00 WITA.' }
				}
			]
		});
	});
});
