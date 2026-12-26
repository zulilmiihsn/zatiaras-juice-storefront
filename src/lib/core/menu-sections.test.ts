import { describe, expect, it } from 'vitest';
import { filterMenuSections, menuSections } from './menu-sections';
import type { PosCatalogItem } from './live-menu';

const offering = (id: string, name: string, category: string | null): PosCatalogItem => ({
	id,
	name,
	category,
	price: 20000,
	jumboPrice: null,
	available: true
});

describe('menu sections by outlet catalog', () => {
	it('keeps the editorial slug after a POS rename and preserves the independent ID of an unbound duplicate', () => {
		const items = menuSections([
			{ ...offering('original', 'Alpukat Segar', 'Jus'), websiteSlug: 'jus-alpukat' },
			{ ...offering('other', 'Jus Alpukat', 'Jus'), websiteSlug: null }
		]).flatMap((section) => section.items);
		expect(items.map((item) => [item.key, item.name, item.website?.slug])).toEqual([
			['original', 'Alpukat Segar', 'jus-alpukat'],
			['other', 'Jus Alpukat', undefined]
		]);
	});
	it('groups every POS item, preserving curated details only for an unambiguous match', () => {
		const sections = menuSections([
			offering('a', 'JuS Alpukat', 'Aneka Jus Buah dan Sayur'),
			offering('b', 'Kentang', 'Camilan'),
			offering('c', 'Jus Mangga', 'Aneka Jus Buah dan Sayur'),
			offering('d', 'jus  mangga', 'Aneka Jus Buah dan Sayur'),
			offering('e', 'Lain', null)
		]);
		const cards = sections.flatMap((section) => section.items);
		expect(cards.map((item) => item.key)).toEqual(['a', 'c', 'd', 'b', 'e']);
		expect(cards.filter((item) => item.website).map((item) => item.website?.slug)).toEqual([
			'jus-alpukat'
		]);
		expect(sections.map((section) => section.slug)).toEqual([
			'buah-sayur',
			'pos-camilan',
			'pos-menu%20lainnya'
		]);
	});

	it('combines search, category and confirmed availability for POS products without an editorial match', () => {
		const sections = menuSections([
			offering('a', 'Mangga Kering', 'Camilan'),
			{ ...offering('b', 'Mangga Manis', 'Camilan'), available: false },
			offering('c', 'Jus Mangga', 'Aneka Jus Buah dan Sayur')
		]);
		const keys = (result: typeof sections) =>
			result.flatMap((section) => section.items.map((item) => item.key));
		expect(
			keys(filterMenuSections(sections, { query: '  kering  MANGGA ', availableOnly: true }))
		).toEqual(['a']);
		expect(
			keys(
				filterMenuSections(sections, {
					category: 'pos-camilan',
					query: 'mangga',
					availableOnly: false
				})
			)
		).toEqual(['a', 'b']);
		expect(
			keys(
				filterMenuSections(sections, {
					category: 'pos-camilan',
					query: 'mangga',
					availableOnly: true
				})
			)
		).toEqual(['a']);
		expect(filterMenuSections(menuSections(undefined), { query: '', availableOnly: true })).toEqual(
			[]
		);
	});

	it('finds snacks and Indonesian bowl names without mixing in ordinary juices', () => {
		const sections = menuSections([
			offering('a', 'Smoothies bowl avocado', 'Camilan dan Pencuci Mulut'),
			offering('b', 'Smoothies bowl mango', 'Camilan dan Pencuci Mulut'),
			offering('c', 'Jus Alpukat', 'Aneka Jus Buah dan Sayur'),
			offering('d', 'Amplang', 'Camilan')
		]);
		const find = (query: string) =>
			filterMenuSections(sections, { query, availableOnly: true }).flatMap((section) =>
				section.items.map((item) => item.key)
			);
		expect(find('smoothie bowl alpukat')).toEqual(['a']);
		expect(find('smoothies mangga')).toEqual(['b']);
		expect(find('snack amplang')).toEqual(['d']);
		expect(find('jajanan')).toEqual(['a', 'b', 'd']);
		expect(find('jus alpukat')).toEqual(['c']);
	});

	it('uses editorial fallback only when there is no complete POS feed', () => {
		expect(menuSections(undefined)[0].items[0].website?.slug).toBe('jus-alpukat');
		expect(menuSections([])).toEqual([]);
	});
});
