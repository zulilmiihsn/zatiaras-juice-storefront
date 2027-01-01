<script lang="ts">
	import { untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { canonical } from '$lib/seo';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { getOutlet, isValidOutletId } from '$lib/core/outlets';
	import type { AddOn, OutletId } from '$lib/core/contracts';
	import { CART_LIMIT_MESSAGE, DEFAULT_OPTIONS, type ItemOptions } from '$lib/core/options';
	import DrinkOptions from '$lib/components/DrinkOptions.svelte';
	import OutletChoice from '$lib/components/OutletChoice.svelte';
	import { rupiah } from '$lib/core/format';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';
	import ProductMore from '$lib/components/menu/ProductMore.svelte';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import { revalidateForOutlet } from '$lib/stores/cart-logic';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import {
		attemptProductAdd,
		buildProductBreadcrumbJsonLd,
		buildProductLiveState,
		buildProductSeoJsonLd,
		confirmProductSwitchAndAdd,
		deriveProductView,
		hasInvalidAddOns,
		productDescription,
		productChangeNotice,
		validateProductAddSnapshot,
		type ProductAddSnapshot
	} from './product-helpers';
	import { EMPTY_REVALIDATION } from '$lib/components/menu/menu-helpers';
	import './product-page.css';

	const { data } = $props();
	const item = $derived(data.item);

	// HTML awal memakai outlet pertama yang menjual produk ini; di browser pilihan pengunjung menang.
	const first = untrack(() => data.first);
	if (first) liveMenu.seed(first.id, first.menu);
	const initialOutlet: OutletId =
		browser && isValidOutletId(cart.outletId) ? cart.outletId : (first?.id ?? 'juanda');
	let outlet = $state<OutletId>(initialOutlet);
	let selectorOpen = $state(false);
	let opts = $state<ItemOptions>({ ...DEFAULT_OPTIONS });
	let qty = $state(1);
	let note = $state('');
	let addOns = $state<AddOn[]>([]);
	let changeNotice = $state('');
	let addedMessage = $state('');
	let limitReached = $state(false);
	let pendingAdd = $state<ProductAddSnapshot | null>(null);
	let switchNotice = $state('');

	$effect(() => liveMenu.watch(outlet));
	$effect(() => {
		if (!view.canJumbo && opts.size !== 'REG') opts.size = 'REG';
	});

	const activeOutletInfo = $derived(getOutlet(outlet));
	const url = $derived(canonical(`/menu/${item.slug}`));
	const view = $derived(deriveProductView(item, outlet, activeOutletInfo, opts, addOns));
	const flavour = $derived(flavourFor(item.slug));

	$effect(() => {
		if (hasInvalidAddOns(addOns, view.product)) {
			addOns = [];
			changeNotice = 'Tambahan berubah. Periksa lagi pilihanmu.';
			addedMessage = '';
			pendingAdd = null;
			switchNotice = '';
		}
	});

	const outletPreview = $derived(
		pendingAdd
			? revalidateForOutlet(cart.lines, outlet, liveMenu.resolverFor(outlet))
			: EMPTY_REVALIDATION
	);
	// Google menolak Product tanpa offers, jadi tanpa harga POS datanya tidak dikirim.
	const ldProduct = $derived(
		buildProductSeoJsonLd({
			...view,
			item,
			url,
			imagePath: view.productImage ?? `/images/placeholder/${flavour.cup}-lg.webp`,
			outletInfo: activeOutletInfo,
			fallbackOffer: data.first,
			qrisGateway: Boolean(page.data.qrisGateway),
			qrisSim: Boolean(page.data.qrisSim)
		})
	);
	const ldCrumb = $derived(buildProductBreadcrumbJsonLd(item.name, url));

	function pickOutlet(id: string): void {
		if (!isValidOutletId(id)) return;
		if (id !== outlet && addOns.length) {
			addOns = [];
			changeNotice = 'Tambahan berubah. Periksa lagi pilihanmu.';
		}
		outlet = id as OutletId;
		addedMessage = '';
		limitReached = false;
		pendingAdd = null;
		switchNotice = '';
	}

	// Tebakan outlet bisa diperbarui GPS setelah halaman tampil.
	$effect(() => {
		const guess = cart.outletId;
		if (!cart.outletChosen && guess !== untrack(() => outlet)) untrack(() => pickOutlet(guess));
	});

	const addParams = $derived({
		item,
		outlet,
		opts,
		canJumbo: view.canJumbo,
		addOns,
		note,
		unitPrice: view.unitPrice,
		basePrice: view.basePrice,
		jumboPrice: view.jumboPrice,
		qty,
		currentStatus: view.currentStatus
	});
	const liveState = $derived(buildProductLiveState(addParams, view.canOrder, view.product));

	$effect(() => {
		if (!pendingAdd) return;
		const check = validateProductAddSnapshot(pendingAdd, liveState);
		if (!check.ok) {
			pendingAdd = null;
			switchNotice = '';
			changeNotice = productChangeNotice(check.reason);
		}
	});

	function applyAddOutcome(res: { outcome: string; message?: string }): void {
		addedMessage = res.outcome === 'added' ? (res.message ?? '') : '';
		limitReached = res.outcome === 'limit-reached';
		changeNotice =
			res.outcome === 'sold-out' || res.outcome === 'changed'
				? productChangeNotice(res.outcome)
				: '';
	}

	function add(): void {
		const res = attemptProductAdd(addParams, view.canOrder);
		if (res.outcome === 'confirm') {
			pendingAdd = res.snapshot;
			switchNotice = '';
			return;
		}
		applyAddOutcome(res);
	}

	function confirmSwitchAndAdd(): void {
		if (!pendingAdd) return;
		const res = confirmProductSwitchAndAdd(pendingAdd, liveState, addParams);
		if (res.outcome === 'cart-changed') {
			pendingAdd = { ...pendingAdd, cartRevision: res.cartRevision };
			switchNotice = 'Keranjang diperbarui di tab lain. Periksa ulang sebelum pindah outlet.';
			return;
		}
		pendingAdd = null;
		switchNotice = '';
		applyAddOutcome(res);
	}
</script>

<svelte:head>
	<title>{item.name} | Zatiaras Juice</title>
	<meta name="description" content={productDescription(item, data.branches)} />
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
			<ArrowIcon class="size-4 rotate-180" />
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
				imageSrc={view.productImage}
				slug={item.slug}
				name={view.displayName}
				alt={view.displayName}
				dim={view.isSoldOut}
				class="size-full"
			/>
			{#if view.badge && !view.isSoldOut}
				<span
					class="absolute top-4 left-4 rounded-full border px-3 py-1 text-sm font-bold {view.badge
						.class}">{view.badge.label}</span
				>
			{/if}
		</div>
		<div class="details">
			<div class="title">
				<h1 class="motion-title font-editorial font-extrabold text-ink">{view.displayName}</h1>
				{#if MENU_VERIFIED && view.verified}
					<p class="price font-extrabold text-brand tabular-nums">
						{#key view.unitPrice}<span class="motion-pop inline-block"
								>{rupiah(view.unitPrice)}</span
							>{/key}
					</p>
				{/if}
			</div>
			{#if item.description}
				<p class="description motion-arrive text-muted" style:--enter-delay="80ms">
					{item.description}
				</p>
			{/if}
			{#if changeNotice}
				<p role="status" class="mb-3 text-sm font-medium text-brand-dark">{changeNotice}</p>
			{/if}
			{#if view.canOrder}
				<DrinkOptions
					food={liveMenu.isFood(item.slug)}
					offers={view.product?.addOns}
					bind:note
					bind:addOns
					bind:opts
					bind:qty
					basePrice={view.basePrice}
					jumboPrice={view.canJumbo ? view.jumboPrice : null}
					unit={view.unitPrice}
					onadd={add}
					onchange={() => {
						addedMessage = '';
						changeNotice = '';
					}}
				/>
			{:else if liveMenu.isPending(outlet)}
				<div class="loading space-y-3 motion-safe:animate-pulse" role="status">
					<span class="sr-only">Memuat pilihan produk</span>
					<div class="h-12 rounded-full bg-ink/5"></div>
					<div class="h-12 rounded-full bg-ink/5"></div>
				</div>
			{:else}
				<div class="unavailable" role="status">
					<p class="font-semibold">
						{view.isSoldOut ? 'Habis di outlet ini.' : 'Pesan online belum tersedia di outlet ini.'}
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
	<ProductMore {item} {outlet} branches={data.branches} />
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

{#if pendingAdd}
	<CartRevalidationDialog
		fromOutletId={cart.outletId}
		toOutletId={outlet}
		preview={outletPreview}
		verified={MENU_VERIFIED && liveMenu.verified(outlet)}
		notice={switchNotice}
		onconfirm={confirmSwitchAndAdd}
		oncancel={() => {
			pendingAdd = null;
			switchNotice = '';
		}}
	/>
{/if}
