import {
	canonical,
	productJsonLd,
	productOffer,
	breadcrumbJsonLd,
	jsonLdTag,
	type ProductOffer
} from '$lib/seo';
import type { Outlet } from '$lib/core/contracts';
import { hasQrisOrSim } from '$lib/core/checkout-gate';
import { canAcceptWebOrders } from '$lib/core/outlets';
import { MENU_VERIFIED, type PublicMenuItem } from '$lib/data/menu';
import type { PosCatalogItem } from '$lib/core/live-menu';

export function buildProductJsonLd(
	item: PublicMenuItem,
	url: string,
	imagePath: string | undefined,
	offer: ProductOffer
): string {
	return jsonLdTag(
		productJsonLd({
			name: item.name,
			description: item.description,
			url,
			image: imagePath ? canonical(imagePath) : undefined,
			offer
		})
	);
}

export function buildProductBreadcrumbJsonLd(itemName: string, url: string): string {
	return jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Menu', url: canonical('/menu') },
			{ name: itemName, url }
		])
	);
}

export function buildProductSeoJsonLd(params: {
	item: PublicMenuItem;
	url: string;
	imagePath: string | undefined;
	outletInfo: Outlet | undefined;
	outletVerified: boolean;
	product: PosCatalogItem | undefined;
	basePrice: number;
	isSoldOut: boolean;
	fallbackOffer: { price: number; available: boolean } | null | undefined;
	qrisGateway: boolean;
	qrisSim: boolean;
}): string | null {
	if (!MENU_VERIFIED) return null;
	const checkoutOnline =
		!!params.outletInfo &&
		canAcceptWebOrders(params.outletInfo) &&
		(params.qrisGateway || hasQrisOrSim(params.outletInfo, params.qrisSim));
	const posOffer =
		params.product && params.outletVerified
			? { price: params.basePrice, available: !params.isSoldOut }
			: params.fallbackOffer;
	const ldOffer = posOffer && productOffer(posOffer.price, posOffer.available, checkoutOnline);
	return ldOffer ? buildProductJsonLd(params.item, params.url, params.imagePath, ldOffer) : null;
}
