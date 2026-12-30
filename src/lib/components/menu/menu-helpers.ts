import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
import { posImagePath, posLineId, type PosCatalogItem } from '$lib/core/live-menu';
import type { MenuCard } from '$lib/core/menu-sections';
import type { AddOn, OutletId } from '$lib/core/contracts';
import { getMenuItem, MENU_VERIFIED, type CategorySlug } from '$lib/data/menu';
import { canAcceptWebOrders } from '$lib/core/outlets';
import { addOnTotal, type DrinkExtras, type ItemOptions } from '$lib/core/options';
import type { Outlet } from '$lib/core/contracts';
import { cart, type AddLineStatus } from '$lib/stores/cart.svelte';
import type { RevalidationResult } from '$lib/stores/cart-logic';
import { liveMenu } from '$lib/stores/live-menu.svelte';

export interface MenuSheetItem {
	slug: string;
	name: string;
	category?: CategorySlug;
	posProductId?: string;
	imageSrc?: string;
	addOns?: AddOn[];
	price: number;
	jumboPrice: number | null;
	outletId: OutletId;
}

export const MENU_PAGE_TITLE = 'Menu Zatiaras Juice | Samarinda · Berau · Balikpapan';
export const MENU_PAGE_DESC =
	'Cari jus buah, alpukat kocok, smoothies bowl, atau camilan? Lihat menu Zatiaras Juice dan pilih outlet untuk cek pilihan yang tersedia.';

export const EMPTY_REVALIDATION: RevalidationResult = {
	lines: [],
	removed: [],
	priceChanged: [],
	unchanged: []
};

export function buildMenuHref(activeOutlet: OutletId, slug = ''): string {
	return `/menu?outlet=${encodeURIComponent(activeOutlet)}${slug ? `&kategori=${encodeURIComponent(slug)}` : ''}`;
}

export function canOrderAtOutlet(activeOutlet: OutletId, outletInfo: Outlet | undefined): boolean {
	return Boolean(
		MENU_VERIFIED && liveMenu.verified(activeOutlet) && outletInfo && canAcceptWebOrders(outletInfo)
	);
}

export function pickBasketDrinks<T extends { menuItemId: string }>(
	lines: readonly T[],
	lastAddedSlug: string,
	count: number
): { front: T | undefined; back: T | undefined } {
	const front = lines.find((line) => line.menuItemId === lastAddedSlug) ?? lines.at(-1);
	const back =
		lines.find((line) => line.menuItemId !== front?.menuItemId) ?? (count > 1 ? front : undefined);
	return { front, back };
}

export function countLinesBySlug(
	lines: readonly { menuItemId: string; qty: number }[],
	cartOutletId: string,
	activeOutlet: OutletId
): Record<string, number> {
	const counts: Record<string, number> = {};
	if (cartOutletId !== activeOutlet) return counts;
	for (const line of lines) counts[line.menuItemId] = (counts[line.menuItemId] ?? 0) + line.qty;
	return counts;
}

export function countSectionItems(sections: readonly { items: readonly unknown[] }[]): number {
	return sections.reduce((count, section) => count + section.items.length, 0);
}

export function buildMenuBreadcrumbJsonLd(): string {
	return jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Menu', url: canonical('/menu') }
		])
	);
}

// Hanya keadaan yang perlu diperhatikan pelanggan yang diberi label; menu tersedia tidak diberi badge.
export function getMenuStatusBadge(
	verified: boolean,
	status: string
): { label: string; class: string } | null {
	if (!verified) return null;
	if (status === 'LIMITED')
		return { label: 'Sisa sedikit', class: 'bg-amber-50 text-amber-800 border-amber-200' };
	if (status === 'SOLD_OUT')
		return { label: 'Habis', class: 'bg-rose-50 text-rose-700 border-rose-200' };
	return null;
}

export function buildSheetItem(
	{ website, pos }: MenuCard,
	activeOutlet: OutletId
): MenuSheetItem | null {
	if (website) {
		if (liveMenu.availabilityFor(website, activeOutlet) === 'SOLD_OUT') return null;
		return {
			slug: website.slug,
			name: liveMenu.nameFor(website, activeOutlet),
			category: website.category,
			posProductId: liveMenu.productIdFor(website, activeOutlet),
			imageSrc: posImagePath(pos?.imageKey),
			addOns: pos?.addOns,
			price: liveMenu.priceFor(website, activeOutlet),
			jumboPrice: liveMenu.jumboPriceFor(website, activeOutlet),
			outletId: activeOutlet
		};
	}
	if (pos?.available) {
		return {
			slug: posLineId(pos.id),
			name: pos.name,
			posProductId: pos.id,
			imageSrc: posImagePath(pos.imageKey),
			addOns: pos.addOns,
			price: pos.price,
			jumboPrice: pos.jumboPrice,
			outletId: activeOutlet
		};
	}
	return null;
}

export function isSheetItemStillValid(
	item: MenuSheetItem,
	activeOutlet: OutletId,
	outletCatalog: PosCatalogItem[] | undefined
): boolean {
	if (item.outletId !== activeOutlet) return false;
	if (item.posProductId) {
		const current = outletCatalog?.find((product) => product.id === item.posProductId);
		return Boolean(
			current?.available &&
			current.name === item.name &&
			current.price === item.price &&
			current.jumboPrice === item.jumboPrice &&
			JSON.stringify(current.addOns) === JSON.stringify(item.addOns)
		);
	}
	const website = getMenuItem(item.slug);
	if (!website) return false;
	return (
		liveMenu.availabilityFor(website, activeOutlet) !== 'SOLD_OUT' &&
		liveMenu.nameFor(website, activeOutlet) === item.name &&
		liveMenu.priceFor(website, activeOutlet) === item.price &&
		liveMenu.jumboPriceFor(website, activeOutlet) === item.jumboPrice
	);
}

export function areSheetExtrasValid(
	item: MenuSheetItem,
	opts: ItemOptions,
	unit: number,
	extras: DrinkExtras
): boolean {
	const chosen = extras.addOns ?? [];
	const allMatched = chosen.every((extra) =>
		item.addOns?.some(
			(offer) => offer.id === extra.id && offer.name === extra.name && offer.price === extra.price
		)
	);
	if (!allMatched) return false;
	const base = opts.size === 'JUMBO' && item.jumboPrice ? item.jumboPrice : item.price;
	return base + addOnTotal(chosen) === unit;
}

export type MenuSheetAddOutcome =
	| { kind: 'added'; slug: string; message: string }
	| { kind: 'outlet-conflict' }
	| { kind: 'rejected'; message: string };

// Periksa perubahan menu/stok/ekstra dan konflik outlet sebelum menulis ke keranjang.
export function submitMenuSheetAdd(params: {
	item: MenuSheetItem | null;
	canOrderHere: boolean;
	activeOutlet: OutletId;
	outletCatalog: PosCatalogItem[] | undefined;
	opts: ItemOptions;
	qty: number;
	unit: number;
	extras: DrinkExtras;
	limitMessage: string;
}): MenuSheetAddOutcome {
	const { item, canOrderHere, activeOutlet, outletCatalog, opts, qty, unit, extras, limitMessage } =
		params;
	if (
		!item ||
		!canOrderHere ||
		!isSheetItemStillValid(item, activeOutlet, outletCatalog) ||
		!areSheetExtrasValid(item, opts, unit, extras)
	) {
		return { kind: 'rejected', message: 'Menu berubah. Periksa kembali pilihanmu.' };
	}
	const status = addMenuSheetItemToCart(item, activeOutlet, opts, qty, unit, extras);
	if (status === 'outlet-conflict') return { kind: 'outlet-conflict' };
	if (status === 'sold-out')
		return { kind: 'rejected', message: 'Menu baru saja habis di outlet ini.' };
	if (status === 'limit-reached') return { kind: 'rejected', message: limitMessage };
	return { kind: 'added', slug: item.slug, message: `${qty} × ${item.name}` };
}

// Periksa konflik outlet dan stok di dalam operasi tambah tanpa mengosongkan keranjang tab lain.
export function addMenuSheetItemToCart(
	item: MenuSheetItem,
	activeOutlet: OutletId,
	opts: ItemOptions,
	qty: number,
	unit: number,
	extras: DrinkExtras
): AddLineStatus {
	return cart.tryAdd({
		...extras,
		menuItemId: item.slug,
		posProductId: item.posProductId,
		name: item.name,
		price: unit,
		basePrice: item.price,
		jumboPrice: item.jumboPrice,
		category: item.category,
		size: opts.size,
		sweet: opts.sweet,
		ice: opts.ice,
		qty,
		outletId: activeOutlet,
		availability: 'AVAILABLE'
	});
}
