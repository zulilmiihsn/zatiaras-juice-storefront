import { describe, expect, it } from 'vitest';
import {
	SITE_NAME,
	SITE_URL,
	breadcrumbJsonLd,
	canonical,
	faqJsonLd,
	jsonLdTag,
	localBusinessJsonLd,
	orgJsonLd,
	productJsonLd
} from './seo';

describe('seo helpers', () => {
	it('builds canonical URLs from SITE_URL', () => {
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
			name: SITE_NAME,
			url: SITE_URL,
			areaServed: ['Samarinda', 'Berau', 'Balikpapan']
		});
	});

	it('serializes localBusinessJsonLd with brand prefixing and VERIFY filtering', () => {
		const verified = JSON.parse(
			localBusinessJsonLd({
				name: 'Juanda',
				url: `${SITE_URL}/samarinda/juanda`,
				hours: 'Mon-Sun 07:00-23:00',
				city: 'Samarinda',
				address: 'Jl. Juanda No. 8'
			})
		);
		expect(verified).toEqual({
			'@context': 'https://schema.org',
			'@type': 'JuiceBar',
			name: `${SITE_NAME} Juanda`,
			url: `${SITE_URL}/samarinda/juanda`,
			address: {
				'@type': 'PostalAddress',
				addressLocality: 'Samarinda',
				addressCountry: 'ID',
				streetAddress: 'Jl. Juanda No. 8'
			},
			openingHours: 'Mon-Sun 07:00-23:00'
		});

		const unverified = JSON.parse(
			localBusinessJsonLd({
				name: `${SITE_NAME} Merah Delima`,
				url: `${SITE_URL}/berau/merah-delima`,
				hours: 'VERIFY_VIA_OPS',
				address: 'VERIFY_VIA_GBP'
			})
		);
		expect(unverified.name).toBe(`${SITE_NAME} Merah Delima`);
		expect(unverified.address).toEqual({
			'@type': 'PostalAddress',
			addressLocality: 'Samarinda',
			addressCountry: 'ID'
		});
		expect(unverified).not.toHaveProperty('openingHours');
	});

	it('serializes product, breadcrumb, and FAQ JSON-LD payloads', () => {
		expect(
			JSON.parse(
				productJsonLd({
					name: 'Jus Alpukat',
					description: 'Alpukat segar',
					url: `${SITE_URL}/menu/jus-alpukat`,
					price: 22000,
					availability: 'InStock'
				})
			)
		).toEqual({
			'@context': 'https://schema.org',
			'@type': 'Product',
			name: 'Jus Alpukat',
			description: 'Alpukat segar',
			url: `${SITE_URL}/menu/jus-alpukat`,
			offers: {
				'@type': 'Offer',
				priceCurrency: 'IDR',
				price: 22000,
				availability: 'https://schema.org/InStock',
				url: `${SITE_URL}/menu/jus-alpukat`
			}
		});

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
