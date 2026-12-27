import {
	CATEGORIES,
	MENU,
	getMenuItem,
	type CategorySlug,
	type PublicMenuItem
} from '$lib/data/menu';
import { isFoodCategory, menuKey, type PosCatalogItem } from './live-menu';

export interface MenuCard {
	key: string;
	name: string;
	website: PublicMenuItem | undefined;
	pos?: PosCatalogItem;
}

export interface MenuSection {
	slug: string;
	name: string;
	blurb?: string;
	items: MenuCard[];
}

// Pertahankan link homepage/filter yang ada sambil menerima label yang terverifikasi di POS.
const posCategories = new Map<string, CategorySlug>([
	['aneka jus buah dan sayur', 'buah-sayur'],
	['aneka jus mix', 'mix-jus'],
	['menu kocok', 'kocok'],
	['baby cream', 'baby'],
	['aneka nonjus', 'non-jus'],
	['aneka nonjus (milky & es)', 'non-jus'],
	['aneka nonjus (tea series)', 'non-jus']
]);

export function menuSections(catalog: PosCatalogItem[] | undefined): MenuSection[] {
	const sections = new Map<string, MenuSection>(
		CATEGORIES.map((category) => [category.slug, { ...category, items: [] }])
	);
	if (!catalog) {
		for (const item of MENU) {
			sections.get(item.category)?.items.push({ key: item.slug, name: item.name, website: item });
		}
		return [...sections.values()];
	}

	const catalogCounts = new Map<string, number>();
	for (const item of catalog) {
		const key = menuKey(item.name);
		catalogCounts.set(key, (catalogCounts.get(key) ?? 0) + 1);
	}
	const websiteByName = new Map(MENU.map((item) => [menuKey(item.name), item]));
	const websiteIndex = new Map(MENU.map((item, index) => [item.slug, index]));
	for (const item of catalog) {
		const key = menuKey(item.name);
		// Nama POS yang ambigu boleh dilihat satu per satu, tetapi tidak pernah mendapat aksi keranjang di website.
		// Produk seperti itu tetap bisa dipesan langsung lewat ID POS, tanpa slug editorial.
		const website =
			item.websiteSlug !== undefined
				? item.websiteSlug === null
					? undefined
					: getMenuItem(item.websiteSlug)
				: catalogCounts.get(key) === 1
					? websiteByName.get(key)
					: undefined;
		const category = item.category ?? 'Menu lainnya';
		const categoryKey = menuKey(category);
		const slug =
			posCategories.get(categoryKey) ??
			CATEGORIES.find((entry) => menuKey(entry.name) === categoryKey)?.slug ??
			`pos-${encodeURIComponent(categoryKey)}`;
		let section = sections.get(slug);
		if (!section) {
			section = { slug, name: category, items: [] };
			sections.set(slug, section);
		}
		section.items.push({ key: item.id, name: item.name, website, pos: item });
	}
	for (const section of sections.values()) {
		// Favorit pilihan tetap di depan; produk lainnya mengikuti urutan POS.
		const rank = (item: MenuCard) =>
			item.website ? (websiteIndex.get(item.website.slug) ?? MENU.length) : MENU.length;
		section.items.sort((a, b) => rank(a) - rank(b));
	}
	return [...sections.values()].filter((section) => section.items.length > 0);
}

export function filterMenuSections(
	sections: MenuSection[],
	{ category, query, availableOnly }: { category?: string; query: string; availableOnly: boolean }
): MenuSection[] {
	const terms = menuKey(query).split(' ').filter(Boolean);
	return sections
		.filter((section) => !category || section.slug === category)
		.map((section) => ({
			...section,
			items: section.items.filter((item) => {
				if (availableOnly && !item.pos?.available) return false;
				const snack = isFoodCategory(section.name) ? 'camilan snack jajanan cemilan' : '';
				const bowl = menuKey(item.name).includes('smoothies bowl')
					? item.name
							.replace(/avocado/i, 'alpukat')
							.replace(/mango/i, 'mangga')
							.replace(/mixberry/i, 'mix berry')
					: '';
				const text = menuKey(`${item.name} ${item.website?.description ?? ''} ${snack} ${bowl}`);
				return terms.every((term) => text.includes(term));
			})
		}))
		.filter((section) => section.items.length > 0);
}
