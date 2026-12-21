import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
import { posImagePath, posLineId, type PosCatalogItem } from '$lib/core/live-menu';
import type { MenuCard } from '$lib/core/menu-sections';
import type { AddOn, OutletId } from '$lib/core/contracts';
import type { CategorySlug } from '$lib/data/menu';
import type { DrinkExtras, ItemOptions } from '$lib/core/options';
import { getCity, getOutlet, suggestCityFromLabel } from '$lib/core/outlets';
import { track } from '$lib/analytics/events';
import { cart } from '$lib/stores/cart.svelte';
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

export const EMPTY_REVALIDATION: RevalidationResult = {
	lines: [],
	removed: [],
	priceChanged: [],
	unchanged: []
};

export function buildMenuHref(activeOutlet: OutletId, slug = ''): string {
	return `/menu?outlet=${encodeURIComponent(activeOutlet)}${slug ? `&kategori=${encodeURIComponent(slug)}` : ''}`;
}

export function buildMenuBreadcrumbJsonLd(): string {
	return jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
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
	if (!item.posProductId) return true;
	const current = outletCatalog?.find((product) => product.id === item.posProductId);
	return Boolean(
		current?.available &&
		item.outletId === activeOutlet &&
		current.name === item.name &&
		current.price === item.price &&
		current.jumboPrice === item.jumboPrice &&
		JSON.stringify(current.addOns) === JSON.stringify(item.addOns)
	);
}

// Saran kota just-in-time (hint di dalam selector, bukan interupsi global).
// Prioritas: override QA ?simcity= > IP Cloudflare. Bukan pengunci outlet.
export function resolveSuggestedCityId(
	searchParams: URLSearchParams,
	cfCity: string | null | undefined,
	cfRegion: string | null | undefined
): string | null {
	try {
		const q = searchParams.get('simcity');
		if (q && getCity(q)) return q;
	} catch {
		/* abaikan */
	}
	return (
		suggestCityFromLabel(cfCity ?? null)?.id ?? suggestCityFromLabel(cfRegion ?? null)?.id ?? null
	);
}

export function trackMenuLocationChoice(
	targetOutlet: OutletId,
	suggestedCityId: string | null
): void {
	if (!suggestedCityId) return;
	const chosen = getOutlet(targetOutlet);
	if (!chosen) return;
	if (chosen.cityId === suggestedCityId) {
		track('location_suggestion_accepted', { city: chosen.city });
	} else {
		track('location_suggestion_changed', {
			from: getCity(suggestedCityId)?.name ?? suggestedCityId,
			to: chosen.city
		});
	}
}

export function revalidateAndSwitchMenuOutlet(
	fromOutlet: OutletId,
	targetOutlet: OutletId,
	suggestedCityId: string | null
): void {
	track('cart_revalidation_started', { from: cart.outletId, to: targetOutlet });
	const result = cart.switchOutletWithRevalidation(
		targetOutlet,
		liveMenu.resolverFor(targetOutlet)
	);
	track('cart_revalidation_completed', {
		to: targetOutlet,
		kept: result.lines.length,
		removed: result.removed.length
	});
	if (result.priceChanged.length > 0)
		track('cart_price_changed_after_switch', { to: targetOutlet });
	if (result.removed.length > 0) track('cart_item_unavailable_after_switch', { to: targetOutlet });
	track('outlet_changed', { from: fromOutlet, to: targetOutlet });
	track('outlet_selected', { outlet: targetOutlet, source: 'menu' });
	trackMenuLocationChoice(targetOutlet, suggestedCityId);
}

export function addMenuSheetItemToCart(
	item: MenuSheetItem,
	activeOutlet: OutletId,
	opts: ItemOptions,
	qty: number,
	unit: number,
	extras: DrinkExtras
): void {
	cart.setOutlet(activeOutlet);
	cart.add({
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
	track('add_to_cart', {
		menu: item.slug,
		outlet: activeOutlet,
		qty,
		value: unit * qty,
		jumbo: opts.size === 'JUMBO'
	});
}
