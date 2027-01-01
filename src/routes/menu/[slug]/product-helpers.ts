import type { AddOn, Availability, Outlet, OutletId } from '$lib/core/contracts';
import { MENU_VERIFIED, type PublicMenuItem } from '$lib/data/menu';
import { rupiah } from '$lib/core/format';
import { posImagePath, type PosCatalogItem } from '$lib/core/live-menu';
import { canAcceptWebOrders } from '$lib/core/outlets';
import {
	addOnTotal,
	jumboEligible,
	optionSummary,
	selectedExtras,
	type ItemOptions
} from '$lib/core/options';
import { getMenuStatusBadge } from '$lib/components/menu/menu-helpers';
import { cart, type AddLineStatus } from '$lib/stores/cart.svelte';
import { revalidateForOutlet, tryAddLine, type Line } from '$lib/stores/cart-logic';
import { liveMenu } from '$lib/stores/live-menu.svelte';

export {
	buildProductBreadcrumbJsonLd,
	buildProductJsonLd,
	buildProductSeoJsonLd
} from './product-seo';

export interface ProductAddParams {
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
}

export interface ProductAddSnapshot {
	slug: string;
	outlet: OutletId;
	posProductId: string | undefined;
	name: string;
	basePrice: number;
	jumboPrice: number | null;
	unitPrice: number;
	addOns: AddOn[];
	cartRevision: string;
}

export interface ProductLiveState {
	canOrder: boolean;
	outlet: OutletId;
	posProductId: string | undefined;
	name: string;
	basePrice: number;
	jumboPrice: number | null;
	unitPrice: number;
	availability: Availability;
	product: PosCatalogItem | undefined;
}

/** Deskripsi untuk mesin pencari: isi produk, harga termurah, dan kota yang menjualnya. */
export function productDescription(
	item: PublicMenuItem,
	branches: { city: string; price: number }[] | Promise<unknown>
): string {
	if (branches instanceof Promise || !branches.length) return item.description;
	const cities = new Intl.ListFormat('id').format([...new Set(branches.map((b) => b.city))]);
	const price = rupiah(Math.min(...branches.map((b) => b.price)));
	return `${item.description} Mulai ${price} di Zatiaras Juice ${cities}.`;
}

export function hasInvalidAddOns(addOns: AddOn[], product: PosCatalogItem | undefined): boolean {
	return addOns.some(
		(chosen) =>
			!product?.addOns?.some(
				(extra) =>
					extra.id === chosen.id && extra.price === chosen.price && extra.name === chosen.name
			)
	);
}

export function validateProductAddSnapshot(
	snapshot: ProductAddSnapshot,
	live: ProductLiveState
): { ok: true } | { ok: false; reason: 'sold-out' | 'changed' } {
	if (!live.canOrder || live.availability === 'SOLD_OUT') {
		return { ok: false, reason: 'sold-out' };
	}
	if (
		live.outlet !== snapshot.outlet ||
		live.posProductId !== snapshot.posProductId ||
		live.name !== snapshot.name ||
		live.basePrice !== snapshot.basePrice ||
		live.jumboPrice !== snapshot.jumboPrice ||
		live.unitPrice !== snapshot.unitPrice ||
		hasInvalidAddOns(snapshot.addOns, live.product)
	) {
		return { ok: false, reason: 'changed' };
	}
	return { ok: true };
}

export function deriveProductView(
	item: PublicMenuItem,
	outlet: OutletId,
	outletInfo: Outlet | undefined,
	opts: ItemOptions,
	addOns: AddOn[]
) {
	const displayName = liveMenu.nameFor(item, outlet);
	const posId = liveMenu.productIdFor(item, outlet);
	const product = liveMenu.catalogFor(outlet)?.find((row) => row.id === posId);
	const productImage = posImagePath(product?.imageKey);
	const currentStatus = liveMenu.availabilityFor(item, outlet);
	const verified = liveMenu.verified(outlet);
	const isSoldOut = verified && currentStatus === 'SOLD_OUT';
	const canOrder = Boolean(
		MENU_VERIFIED && verified && !isSoldOut && outletInfo && canAcceptWebOrders(outletInfo)
	);
	const badge = getMenuStatusBadge(verified, currentStatus);
	const basePrice = liveMenu.priceFor(item, outlet);
	const jumboPrice = liveMenu.jumboPriceFor(item, outlet);
	const canJumbo = jumboEligible(item.category) && jumboPrice !== null;
	const unitPrice =
		(canJumbo && opts.size === 'JUMBO' ? (jumboPrice ?? basePrice) : basePrice) +
		addOnTotal(addOns);
	return {
		displayName,
		product,
		productImage,
		currentStatus,
		verified,
		isSoldOut,
		canOrder,
		badge,
		basePrice,
		jumboPrice,
		canJumbo,
		unitPrice
	};
}

export function buildProductLiveState(
	params: ProductAddParams,
	canOrder: boolean,
	product: PosCatalogItem | undefined
): ProductLiveState {
	return {
		canOrder,
		outlet: params.outlet,
		posProductId: liveMenu.productIdFor(params.item, params.outlet),
		name: liveMenu.nameFor(params.item, params.outlet),
		basePrice: params.basePrice,
		jumboPrice: params.jumboPrice,
		unitPrice: params.unitPrice,
		availability: params.currentStatus,
		product
	};
}

export function buildProductCartLine(params: ProductAddParams): Line {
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
	return {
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
	};
}

export function addProductDetailToCart(params: ProductAddParams): {
	status: AddLineStatus;
	message: string | null;
} {
	const finalOpts: ItemOptions = {
		...params.opts,
		size: params.canJumbo ? params.opts.size : 'REG'
	};
	const status = cart.tryAdd(buildProductCartLine(params));
	if (status !== 'added') return { status, message: null };
	return {
		status,
		message: `${params.qty} × ${liveMenu.nameFor(params.item, params.outlet)}, ${optionSummary(finalOpts)} masuk keranjang. Total ${cart.count} item.`
	};
}

export function createProductAddSnapshot(
	params: ProductAddParams,
	cartRevision: string
): ProductAddSnapshot {
	return {
		slug: params.item.slug,
		outlet: params.outlet,
		posProductId: liveMenu.productIdFor(params.item, params.outlet),
		name: liveMenu.nameFor(params.item, params.outlet),
		basePrice: params.basePrice,
		jumboPrice: params.jumboPrice,
		unitPrice: params.unitPrice,
		addOns: params.addOns.map((extra) => ({ ...extra })),
		cartRevision
	};
}

export function productChangeNotice(reason: 'sold-out' | 'changed'): string {
	return reason === 'sold-out'
		? 'Menu baru saja habis di outlet ini. Keranjangmu tetap aman.'
		: 'Harga atau pilihan menu berubah. Periksa kembali sebelum menambahkan.';
}

export type AttemptProductAddOutcome =
	| { outcome: 'added'; message: string }
	| { outcome: 'confirm'; snapshot: ProductAddSnapshot }
	| { outcome: 'sold-out' | 'limit-reached' };

export function attemptProductAdd(
	params: ProductAddParams,
	canOrder: boolean
): AttemptProductAddOutcome {
	cart.sync();
	if (!canOrder || params.currentStatus === 'SOLD_OUT') return { outcome: 'sold-out' };
	if (!cart.empty && cart.outletId !== params.outlet) {
		return { outcome: 'confirm', snapshot: createProductAddSnapshot(params, cart.revision) };
	}
	const res = addProductDetailToCart(params);
	if (res.status === 'added' && res.message) return { outcome: 'added', message: res.message };
	if (res.status === 'outlet-conflict') {
		return { outcome: 'confirm', snapshot: createProductAddSnapshot(params, cart.revision) };
	}
	return { outcome: res.status === 'limit-reached' ? 'limit-reached' : 'sold-out' };
}

export type ConfirmSwitchAddOutcome =
	| { outcome: 'added'; message: string }
	| { outcome: 'cart-changed'; cartRevision: string }
	| { outcome: 'sold-out' | 'changed' | 'limit-reached' };

export function confirmProductSwitchAndAdd(
	snapshot: ProductAddSnapshot,
	live: ProductLiveState,
	params: ProductAddParams
): ConfirmSwitchAddOutcome {
	const check = validateProductAddSnapshot(snapshot, live);
	if (!check.ok) return { outcome: check.reason };
	cart.sync();
	const needsSwitch = !cart.empty && cart.outletId !== snapshot.outlet;
	if (needsSwitch && cart.revision !== snapshot.cartRevision) {
		return { outcome: 'cart-changed', cartRevision: cart.revision };
	}
	const resolver = liveMenu.resolverFor(snapshot.outlet);
	const candidate = buildProductCartLine(params);
	const targetLines = needsSwitch
		? revalidateForOutlet(cart.lines, snapshot.outlet, resolver).lines
		: cart.lines;
	const dryRun = tryAddLine(targetLines, liveMenu.withoutDrinkOptions(candidate));
	if (dryRun.status !== 'added') {
		return { outcome: dryRun.status === 'limit-reached' ? 'limit-reached' : 'sold-out' };
	}
	if (needsSwitch) cart.switchOutletWithRevalidation(snapshot.outlet, resolver);
	const added = addProductDetailToCart(params);
	if (added.status === 'added' && added.message) {
		return { outcome: 'added', message: added.message };
	}
	if (added.status === 'outlet-conflict') {
		return { outcome: 'cart-changed', cartRevision: cart.revision };
	}
	return { outcome: added.status === 'limit-reached' ? 'limit-reached' : 'sold-out' };
}
