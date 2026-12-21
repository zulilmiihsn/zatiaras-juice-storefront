import { canonical, productJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
import type { AddOn, Availability, OutletId } from '$lib/core/contracts';
import type { PosCatalogItem } from '$lib/core/live-menu';
import type { PublicMenuItem } from '$lib/data/menu';
import { optionSummary, selectedExtras, type ItemOptions } from '$lib/core/options';
import { rememberDrinkOptions } from '$lib/stores/drink-options';
import { cart } from '$lib/stores/cart.svelte';
import { liveMenu } from '$lib/stores/live-menu.svelte';
import { track } from '$lib/analytics/events';
import type { RevalidationResult } from '$lib/stores/cart-logic';

export const EMPTY_REVALIDATION: RevalidationResult = {
	lines: [],
	removed: [],
	priceChanged: [],
	unchanged: []
};

export function hasInvalidAddOns(addOns: AddOn[], product: PosCatalogItem | undefined): boolean {
	return addOns.some(
		(chosen) =>
			!product?.addOns?.some(
				(extra) =>
					extra.id === chosen.id && extra.price === chosen.price && extra.name === chosen.name
			)
	);
}

// Hanya keadaan yang perlu diperhatikan pelanggan yang diberi label.
export function getProductStatusBadge(
	verified: boolean,
	st: string
): { label: string; class: string } | null {
	if (!verified) return null;
	if (st === 'LIMITED')
		return { label: 'Sisa sedikit', class: 'bg-amber-50 text-amber-800 border-amber-200' };
	if (st === 'SOLD_OUT')
		return { label: 'Habis', class: 'bg-rose-50 text-rose-700 border-rose-200' };
	return null;
}

export function buildProductJsonLd(
	item: PublicMenuItem,
	url: string,
	drinkPrice: number,
	availability: 'InStock' | 'OutOfStock'
): string {
	return jsonLdTag(
		productJsonLd({
			name: item.name,
			description: item.description,
			url,
			price: drinkPrice,
			availability
		})
	);
}

export function buildProductBreadcrumbJsonLd(itemName: string, url: string): string {
	return jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Menu', url: canonical('/menu') },
			{ name: itemName, url }
		])
	);
}

export function addProductDetailToCart(params: {
	item: PublicMenuItem;
	outlet: OutletId;
	opts: ItemOptions;
	canJumbo: boolean;
	addOns: AddOn[];
	note: string;
	unitPrice: number;
	basePrice: number;
	jumboPrice: number | null;
	qty: number;
	currentStatus: Availability;
}): string {
	const {
		item,
		outlet,
		opts,
		canJumbo,
		addOns,
		note,
		unitPrice,
		basePrice,
		jumboPrice,
		qty,
		currentStatus
	} = params;
	const finalOpts: ItemOptions = { ...opts, size: canJumbo ? opts.size : 'REG' };
	rememberDrinkOptions(finalOpts);
	cart.setOutlet(outlet);
	cart.add({
		...selectedExtras(addOns, note),
		menuItemId: item.slug,
		posProductId: liveMenu.productIdFor(item, outlet),
		name: liveMenu.nameFor(item, outlet),
		price: unitPrice,
		basePrice,
		jumboPrice,
		category: item.category,
		size: finalOpts.size,
		sweet: finalOpts.sweet,
		ice: finalOpts.ice,
		qty,
		outletId: outlet,
		availability: currentStatus
	});
	track('add_to_cart', {
		menu: item.slug,
		outlet,
		qty,
		value: unitPrice * qty,
		jumbo: finalOpts.size === 'JUMBO'
	});
	return `${qty} × ${liveMenu.nameFor(item, outlet)}, ${optionSummary(finalOpts)} masuk keranjang. Total ${cart.count} cup.`;
}

export function revalidateAndSwitchProductOutlet(outlet: OutletId): void {
	const previousOutletId = cart.outletId;
	track('cart_revalidation_started', { from: previousOutletId, to: outlet });
	const result = cart.switchOutletWithRevalidation(outlet, liveMenu.resolverFor(outlet));
	track('cart_revalidation_completed', {
		to: outlet,
		kept: result.lines.length,
		removed: result.removed.length
	});
	if (result.priceChanged.length > 0) track('cart_price_changed_after_switch', { to: outlet });
	if (result.removed.length > 0) track('cart_item_unavailable_after_switch', { to: outlet });
	track('outlet_changed', { from: previousOutletId, to: outlet });
}
