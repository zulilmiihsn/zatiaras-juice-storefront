<script lang="ts">
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import { canonical, productOffer } from '$lib/seo';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { posImagePath } from '$lib/core/live-menu';
	import { hasQrisOrSim } from '$lib/core/checkout-gate';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, getOutlet, isValidOutletId } from '$lib/core/outlets';
	import type { AddOn, OutletId } from '$lib/core/contracts';
	import {
		CART_LIMIT_MESSAGE,
		DEFAULT_OPTIONS,
		addOnTotal,
		jumboEligible,
		type ItemOptions
	} from '$lib/core/options';
	import DrinkOptions from '$lib/components/DrinkOptions.svelte';
	import OutletChoice from '$lib/components/OutletChoice.svelte';
	import { rupiah } from '$lib/core/format';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import { revalidateForOutlet } from '$lib/stores/cart-logic';
	import {
		addProductDetailToCart,
		buildProductBreadcrumbJsonLd,
		buildProductJsonLd,
		hasInvalidAddOns
	} from './product-helpers';
	import { EMPTY_REVALIDATION, getMenuStatusBadge } from '$lib/components/menu/menu-helpers';
	import './product-page.css';

	const { data } = $props();
	const item = $derived(data.item);

	const initialOutlet: OutletId = isValidOutletId(cart.outletId)
		? (cart.outletId as OutletId)
		: 'juanda';
	let outlet = $state<OutletId>(initialOutlet);
	let selectorOpen = $state(false);
	let opts = $state<ItemOptions>({ ...DEFAULT_OPTIONS });
	let qty = $state(1);
	let note = $state('');
	let addOns = $state<AddOn[]>([]);
	let extrasChanged = $state(false);
	let addedMessage = $state('');
	let limitReached = $state(false);
	let confirmOutletSwitch = $state(false);

	$effect(() => liveMenu.watch(outlet));
	$effect(() => {
		if (!canJumbo && opts.size !== 'REG') opts.size = 'REG';
	});

	const activeOutletInfo = $derived(getOutlet(outlet));
	const url = $derived(canonical(`/menu/${item.slug}`));
	const displayName = $derived(liveMenu.nameFor(item, outlet));
	const product = $derived.by(() => {
		const id = liveMenu.productIdFor(item, outlet);
		return liveMenu.catalogFor(outlet)?.find((row) => row.id === id);
	});
	const productImage = $derived(posImagePath(product?.imageKey));

	$effect(() => {
		if (hasInvalidAddOns(addOns, product)) {
			addOns = [];
			extrasChanged = true;
			addedMessage = '';
			confirmOutletSwitch = false;
		}
	});

	const currentStatus = $derived(liveMenu.availabilityFor(item, outlet));
	const isSoldOut = $derived(liveMenu.verified(outlet) && currentStatus === 'SOLD_OUT');
	const canOrder = $derived(
		MENU_VERIFIED &&
			liveMenu.verified(outlet) &&
			!isSoldOut &&
			activeOutletInfo &&
			canAcceptWebOrders(activeOutletInfo)
	);
	const badge = $derived(getMenuStatusBadge(liveMenu.verified(outlet), currentStatus));
	const flavour = $derived(flavourFor(item.slug));
	const basePrice = $derived(liveMenu.priceFor(item, outlet));
	const jumboPrice = $derived(liveMenu.jumboPriceFor(item, outlet));
	const canJumbo = $derived(jumboEligible(item.category) && jumboPrice !== null);
	const drinkPrice = $derived(
		canJumbo && opts.size === 'JUMBO' ? (jumboPrice ?? basePrice) : basePrice
	);
	const unitPrice = $derived(drinkPrice + addOnTotal(addOns));
	const outletPreview = $derived(
		confirmOutletSwitch
			? revalidateForOutlet(cart.lines, outlet, liveMenu.resolverFor(outlet))
			: EMPTY_REVALIDATION
	);
	const checkoutOnline = $derived(
		!!activeOutletInfo &&
			canAcceptWebOrders(activeOutletInfo) &&
			(page.data.qrisGateway || hasQrisOrSim(activeOutletInfo, page.data.qrisSim))
	);
	const posOffer = $derived(
		product && liveMenu.verified(outlet) ? { price: basePrice, available: !isSoldOut } : data.offer
	);
	const ldOffer = $derived(
		posOffer && productOffer(posOffer.price, posOffer.available, checkoutOnline)
	);
	// Google menolak Product tanpa offers, jadi tanpa harga POS datanya tidak dikirim.
	const ldProduct = $derived(
		MENU_VERIFIED && ldOffer ? buildProductJsonLd(item, url, productImage, ldOffer) : null
	);
	const ldCrumb = $derived(buildProductBreadcrumbJsonLd(item.name, url));

	function pickOutlet(id: string): void {
		if (!isValidOutletId(id)) return;
		if (id !== outlet && addOns.length) {
			addOns = [];
			extrasChanged = true;
		}
		outlet = id as OutletId;
		addedMessage = '';
		limitReached = false;
	}

	// Tebakan outlet bisa diperbarui GPS setelah halaman tampil.
	$effect(() => {
		const guess = cart.outletId;
		if (!cart.outletChosen && guess !== untrack(() => outlet)) untrack(() => pickOutlet(guess));
	});

	function add(): void {
		if (!canOrder) return;
		if (!cart.empty && cart.outletId !== outlet) {
			confirmOutletSwitch = true;
			return;
		}
		addToCart();
	}

	function addToCart(): void {
		const message = addProductDetailToCart({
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
		});
		addedMessage = message ?? '';
		limitReached = message === null;
	}

	function confirmSwitchAndAdd(): void {
		cart.switchOutletWithRevalidation(outlet, liveMenu.resolverFor(outlet));
		confirmOutletSwitch = false;
		addToCart();
	}
</script>

<svelte:head>
	<title>{item.name} | Zatiaras Juice</title>
	<meta name="description" content={item.description} />
	<link rel="canonical" href={url} />
	{@html ldProduct}
	{@html ldCrumb}
</svelte:head>

<div class="product-page page-wash mx-auto max-w-6xl px-4 sm:px-6" style:--fruit={flavour.field}>
	<nav class="toolbar" aria-label="Breadcrumb">
		<a
			class="tap-scale inline-flex min-h-11 items-center gap-2 text-sm font-bold text-ink hover:text-brand-dark"
			href="/menu"
		>
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.2"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"><path d="M20 12H4m7-7-7 7 7 7" /></svg
			>
			Menu
		</a>
		{#if activeOutletInfo}
			<OutletChoice outlet={activeOutletInfo} onclick={() => (selectorOpen = true)} />
		{/if}
	</nav>

	<div class="product">
		<div class="visual group" data-drink={item.slug} style:--tone={flavour.tone}>
			<ProductThumb
				showcase
				imageSrc={productImage}
				slug={item.slug}
				name={displayName}
				alt={displayName}
				dim={isSoldOut}
				class="size-full"
			/>
			{#if badge && !isSoldOut}
				<span
					class="absolute top-4 left-4 rounded-full border px-3 py-1 text-sm font-bold {badge.class}"
					>{badge.label}</span
				>
			{/if}
		</div>
		<div class="details">
			<div class="title">
				<h1 class="motion-title font-editorial font-extrabold text-ink">{displayName}</h1>
				{#if MENU_VERIFIED && liveMenu.verified(outlet)}
					<p class="price font-extrabold text-brand tabular-nums">
						{#key unitPrice}<span class="motion-pop inline-block">{rupiah(unitPrice)}</span>{/key}
					</p>
				{/if}
			</div>
			{#if item.description}
				<p class="description motion-arrive text-muted" style:--enter-delay="80ms">
					{item.description}
				</p>
			{/if}
			{#if canOrder}
				{#if extrasChanged}
					<p role="status" class="mb-3 text-sm text-brand-dark">
						Tambahan berubah. Periksa lagi pilihanmu.
					</p>
				{/if}
				<DrinkOptions
					food={liveMenu.isFood(item.slug)}
					offers={product?.addOns}
					bind:note
					bind:addOns
					bind:opts
					bind:qty
					{basePrice}
					jumboPrice={canJumbo ? jumboPrice : null}
					unit={unitPrice}
					onadd={add}
					onchange={() => {
						addedMessage = '';
						extrasChanged = false;
					}}
				/>
			{:else if liveMenu.isLoading(outlet)}
				<div class="loading space-y-3 motion-safe:animate-pulse" role="status">
					<span class="sr-only">Memuat pilihan produk</span>
					<div class="h-12 rounded-full bg-ink/5"></div>
					<div class="h-12 rounded-full bg-ink/5"></div>
				</div>
			{:else}
				<div class="unavailable" role="status">
					<p class="font-semibold">
						{isSoldOut ? 'Habis di outlet ini.' : 'Pesan online belum tersedia di outlet ini.'}
					</p>
					<button type="button" class="tap-scale" onclick={() => (selectorOpen = true)}
						>Cek outlet lain</button
					>
				</div>
			{/if}
			<div class="sr-only" role="status">{addedMessage}</div>
			{#if limitReached}
				<p role="alert" class="mt-3 text-sm font-semibold text-brand-dark">{CART_LIMIT_MESSAGE}</p>
			{/if}
		</div>
	</div>
</div>

<OutletSelector
	open={selectorOpen}
	selectedId={outlet}
	onselect={(id) => {
		selectorOpen = false;
		if (!cart.outletChosen) cart.setOutlet(id);
		pickOutlet(id);
	}}
	onclose={() => (selectorOpen = false)}
/>

{#if confirmOutletSwitch}
	<CartRevalidationDialog
		fromOutletId={cart.outletId}
		toOutletId={outlet}
		preview={outletPreview}
		verified={MENU_VERIFIED && liveMenu.verified(outlet)}
		onconfirm={confirmSwitchAndAdd}
		oncancel={() => (confirmOutletSwitch = false)}
	/>
{/if}
