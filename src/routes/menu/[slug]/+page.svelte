<script lang="ts">
	import { browser } from '$app/environment';
	import { onMount } from 'svelte';
	import { canonical, productJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { cart } from '$lib/stores/cart.svelte';
	import { track } from '$lib/analytics/events';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { posImagePath } from '$lib/core/live-menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, getOutlet, isValidOutletId } from '$lib/core/outlets';
	import type { OutletId } from '$lib/core/contracts';
	import {
		DEFAULT_OPTIONS,
		ICE,
		ICE_LABEL,
		SIZE_LABEL,
		SIZES,
		SWEET_LABEL,
		SWEETNESS,
		jumboEligible,
		optionSummary,
		unitPrice as calcUnitPrice,
		type Ice,
		type ItemOptions,
		type Size,
		type Sweetness
	} from '$lib/core/options';
	import { rupiah } from '$lib/core/whatsapp-order';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import { revalidateForOutlet, type RevalidationResult } from '$lib/stores/cart-logic';

	const { data } = $props();
	const item = $derived(data.item);

	const PREF_KEY = 'z-item-pref';

	function loadPref(): ItemOptions {
		if (!browser) return { ...DEFAULT_OPTIONS };
		try {
			const raw = JSON.parse(localStorage.getItem(PREF_KEY) ?? 'null');
			if (!raw) return { ...DEFAULT_OPTIONS };
			return {
				size: SIZES.includes(raw.size) ? raw.size : 'REG',
				sweet: SWEETNESS.includes(raw.sweet) ? raw.sweet : 'NORMAL',
				ice: ICE.includes(raw.ice) ? raw.ice : 'NORMAL'
			};
		} catch {
			return { ...DEFAULT_OPTIONS };
		}
	}

	const initialOutlet: OutletId = isValidOutletId(cart.outletId)
		? (cart.outletId as OutletId)
		: 'juanda';
	let outlet = $state<OutletId>(initialOutlet);
	let selectorOpen = $state(false);
	let opts = $state<ItemOptions>(loadPref());

	$effect(() => {
		return liveMenu.watch(outlet);
	});
	$effect(() => {
		if (!canJumbo && opts.size !== 'REG') {
			opts.size = 'REG';
		}
	});
	let qty = $state(1);
	let added = $state(false);
	let confirmOutletSwitch = $state(false);

	const activeOutletInfo = $derived(getOutlet(outlet));
	const url = $derived(canonical(`/menu/${item.slug}`));
	const avail = $derived(
		liveMenu.availabilityFor(item, outlet) === 'SOLD_OUT' ? 'OutOfStock' : 'InStock'
	);

	const displayName = $derived(liveMenu.nameFor(item, outlet));
	const productImage = $derived.by(() => {
		const id = liveMenu.productIdFor(item, outlet);
		return posImagePath(liveMenu.catalogFor(outlet)?.find((row) => row.id === id)?.imageKey);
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
	const badge = $derived(getStatusBadge(currentStatus));
	const flavour = $derived(flavourFor(item.slug));
	const basePrice = $derived(liveMenu.priceFor(item, outlet));
	const jumboPrice = $derived(liveMenu.jumboPriceFor(item, outlet));
	const canJumbo = $derived(jumboEligible(item.category) && jumboPrice !== null);
	const jumboDiff = $derived((jumboPrice ?? basePrice) - basePrice);
	const unitPrice = $derived(
		canJumbo && opts.size === 'JUMBO' ? (jumboPrice ?? basePrice) : calcUnitPrice(basePrice, 'REG')
	);
	const emptyRevalidation: RevalidationResult = {
		lines: [],
		removed: [],
		priceChanged: [],
		unchanged: []
	};
	const outletPreview = $derived(
		confirmOutletSwitch
			? revalidateForOutlet(cart.lines, outlet, liveMenu.resolverFor(outlet))
			: emptyRevalidation
	);

	const ldProduct = $derived(
		MENU_VERIFIED
			? jsonLdTag(
					productJsonLd({
						name: item.name,
						description: item.description,
						url,
						price: unitPrice,
						availability: avail
					})
				)
			: null
	);
	const ldCrumb = $derived(
		jsonLdTag(
			breadcrumbJsonLd([
				{ name: 'Home', url: canonical('/') },
				{ name: 'Menu', url: canonical('/menu') },
				{ name: item.name, url }
			])
		)
	);

	onMount(() => {
		track('product_view', { menu: item.slug, outlet });
	});

	function pickOutlet(id: string): void {
		if (!isValidOutletId(id)) return;
		outlet = id as OutletId;
		added = false;
	}

	function setOption<K extends keyof ItemOptions>(key: K, value: ItemOptions[K]): void {
		opts[key] = value;
		added = false;
	}

	function add(): void {
		if (!canOrder) return;
		if (!cart.empty && cart.outletId !== outlet) {
			confirmOutletSwitch = true;
			return;
		}
		addToCart();
	}

	function addToCart(): void {
		const finalOpts: ItemOptions = { ...opts, size: canJumbo ? opts.size : 'REG' };
		try {
			localStorage.setItem(PREF_KEY, JSON.stringify(finalOpts));
		} catch {
			/* abaikan: penyimpanan tidak wajib */
		}
		cart.setOutlet(outlet);
		cart.add({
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
		added = true;
		track('add_to_cart', {
			menu: item.slug,
			outlet,
			qty,
			value: unitPrice * qty,
			jumbo: finalOpts.size === 'JUMBO'
		});
	}

	function confirmSwitchAndAdd(): void {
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
		confirmOutletSwitch = false;
		addToCart();
	}

	// Hanya keadaan yang perlu diperhatikan pelanggan yang diberi label.
	function getStatusBadge(st: string): { label: string; class: string } | null {
		if (!liveMenu.verified(outlet)) return null;
		if (st === 'LIMITED')
			return { label: 'Sisa sedikit', class: 'bg-amber-50 text-amber-800 border-amber-200' };
		if (st === 'SOLD_OUT')
			return { label: 'Habis', class: 'bg-rose-50 text-rose-700 border-rose-200' };
		return null;
	}
</script>

<svelte:head>
	<title>{item.name} | Zatiaras Juice</title>
	<meta name="description" content={item.description} />
	<link rel="canonical" href={url} />
	{@html ldProduct}
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas min-h-[100dvh] py-6 sm:py-12">
	<div class="mx-auto max-w-6xl px-4 sm:px-6">
		<!-- BREADCRUMBS -->
		<nav
			class="mb-5 flex flex-wrap items-center gap-1.5 text-xs font-bold tracking-[0.02em] text-muted sm:mb-7 sm:text-sm"
			aria-label="Breadcrumb"
		>
			<a href="/" class="inline-flex min-h-10 items-center transition-colors hover:text-berry"
				>Home</a
			>
			<span class="text-ink/25" aria-hidden="true">/</span>
			<a href="/menu" class="inline-flex min-h-10 items-center transition-colors hover:text-berry"
				>Menu</a
			>
			<span class="text-ink/25" aria-hidden="true">/</span>
			<span class="text-ink">{displayName}</span>
		</nav>

		<!-- 50/50 DETAIL GRID -->
		<div class="grid items-start gap-7 md:grid-cols-12 md:gap-8 lg:gap-12">
			<!-- KIRI: produk di bidang warna lembut rasa buah -->
			<div
				class="relative overflow-hidden rounded-[2rem] border border-ink/[0.08] bg-white p-3 md:sticky md:top-24 md:col-span-5"
			>
				<div
					class="relative overflow-hidden rounded-[1.5rem]"
					style:background={`color-mix(in srgb, ${flavour.field}, white 42%)`}
				>
					<ProductThumb
						imageSrc={productImage}
						slug={item.slug}
						alt={displayName}
						class="aspect-[4/3] max-h-72 w-full bg-transparent! sm:max-h-none md:aspect-square"
						dim={isSoldOut}
					/>
					<div class="absolute inset-x-3.5 top-3.5 flex items-start justify-between gap-2">
						{#if item.hero}
							<span class="rounded-full bg-ink px-3.5 py-1 text-xs font-bold text-white">
								Favorit
							</span>
						{/if}
						{#if badge}
							<span class="ml-auto rounded-full border px-3 py-1 text-xs font-bold {badge.class}">
								{badge.label}
							</span>
						{/if}
					</div>
				</div>
			</div>

			<!-- RIGHT: DETAILS & ACTIONS (7 cols) -->
			<div class="flex flex-col justify-between md:col-span-7">
				<div>
					<h1
						class="font-editorial text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl lg:text-[3.5rem]"
					>
						{displayName}
					</h1>

					{#if MENU_VERIFIED && liveMenu.verified(outlet)}
						<p class="mt-4 text-2xl font-extrabold text-brand tabular-nums sm:text-3xl">
							Rp{unitPrice.toLocaleString('id-ID')}
						</p>
					{/if}

					<p class="mt-3 max-w-xl text-base leading-relaxed text-muted sm:text-[17px]">
						{item.description}
					</p>

					<div class="my-6 border-t border-ink/[0.08]"></div>

					<!-- OUTLET SELECTION -->
					<div>
						<span class="block text-xs font-bold tracking-[0.06em] text-muted uppercase"
							>Ambil di outlet</span
						>
						<button
							type="button"
							onclick={() => (selectorOpen = true)}
							aria-haspopup="dialog"
							class="tap-scale mt-2 flex min-h-14 w-full items-center gap-3 rounded-2xl border border-ink/[0.09] bg-white px-3.5 py-2.5 text-left transition hover:border-ink/25 sm:max-w-md"
						>
							<span
								class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-berry"
								aria-hidden="true"
							>
								<svg
									viewBox="0 0 24 24"
									class="h-[18px] w-[18px]"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
										cx="12"
										cy="10"
										r="2.5"
									/></svg
								>
							</span>
							<span class="min-w-0 flex-1">
								<span class="block truncate text-sm leading-tight font-bold text-ink sm:text-base"
									>{activeOutletInfo?.name ?? outlet}, {activeOutletInfo?.city ?? ''}</span
								>
							</span>
							<span class="shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white"
								>Ganti</span
							>
						</button>
					</div>

					<!-- OPTIONS & QUANTITY -->
					{#if canOrder}
						<div class="mt-6 space-y-5">
							{#if canJumbo}
								<fieldset class="min-w-0">
									<legend class="mb-2.5 text-sm font-bold text-ink">
										Ukuran
										{#if jumboDiff > 0}
											<span class="ml-1.5 text-xs font-semibold text-muted tabular-nums"
												>Jumbo +{rupiah(jumboDiff)}</span
											>
										{/if}
									</legend>
									<div class="grid grid-cols-2 gap-2.5 sm:max-w-md">
										{#each SIZES as s (s)}
											{@const on = opts.size === s}
											<button
												type="button"
												aria-pressed={on}
												onclick={() => setOption('size', s as Size)}
												class="tap-scale flex min-h-14 flex-col items-center justify-center rounded-2xl border px-3 py-2 text-center leading-tight transition {on
													? 'border-ink bg-ink text-white'
													: 'border-ink/[0.1] bg-white text-ink hover:border-ink/35'}"
											>
												<span class="text-sm font-bold">{SIZE_LABEL[s]}</span>
												<span
													class="mt-0.5 text-xs font-semibold tabular-nums {on
														? 'text-white/80'
														: 'text-muted'}"
												>
													{rupiah(s === 'JUMBO' ? (jumboPrice ?? basePrice) : basePrice)}
												</span>
											</button>
										{/each}
									</div>
								</fieldset>
							{/if}

							<fieldset class="min-w-0">
								<legend class="mb-2.5 text-sm font-bold text-ink">Manisnya</legend>
								<div class="grid grid-cols-3 gap-2 sm:max-w-md">
									{#each SWEETNESS as s (s)}
										{@const on = opts.sweet === s}
										<button
											type="button"
											aria-pressed={on}
											onclick={() => setOption('sweet', s as Sweetness)}
											class="tap-scale flex min-h-12 items-center justify-center rounded-2xl border px-2 py-2 text-center text-sm leading-tight font-bold transition {on
												? 'border-ink bg-ink text-white'
												: 'border-ink/[0.1] bg-white text-ink hover:border-ink/35'}"
										>
											{SWEET_LABEL[s]}
										</button>
									{/each}
								</div>
							</fieldset>

							<fieldset class="min-w-0">
								<legend class="mb-2.5 text-sm font-bold text-ink">Es</legend>
								<div class="grid grid-cols-3 gap-2 sm:max-w-md">
									{#each ICE as iceChoice (iceChoice)}
										{@const on = opts.ice === iceChoice}
										<button
											type="button"
											aria-pressed={on}
											onclick={() => setOption('ice', iceChoice as Ice)}
											class="tap-scale flex min-h-12 items-center justify-center rounded-2xl border px-2 py-2 text-center text-sm leading-tight font-bold transition {on
												? 'border-ink bg-ink text-white'
												: 'border-ink/[0.1] bg-white text-ink hover:border-ink/35'}"
										>
											{ICE_LABEL[iceChoice]}
										</button>
									{/each}
								</div>
							</fieldset>

							<div>
								<span class="block text-sm font-bold text-ink">Jumlah</span>
								<div class="mt-2.5 flex items-center gap-3">
									<div class="flex items-center rounded-full border border-ink/[0.12] bg-white p-1">
										<button
											type="button"
											onclick={() => qty > 1 && (qty -= 1)}
											class="tap-scale flex h-10 w-10 items-center justify-center rounded-full bg-cream text-lg font-bold text-ink transition hover:bg-warm-bg"
											aria-label="Kurangi jumlah"
										>
											−
										</button>
										<span class="w-12 text-center text-sm font-extrabold text-ink tabular-nums"
											>{qty}</span
										>
										<button
											type="button"
											onclick={() => qty < 20 && (qty += 1)}
											class="tap-scale flex h-10 w-10 items-center justify-center rounded-full bg-cream text-lg font-bold text-ink transition hover:bg-warm-bg"
											aria-label="Tambah jumlah"
										>
											+
										</button>
									</div>
								</div>
							</div>
						</div>
					{/if}
				</div>

				<!-- ACTIONS -->
				<div class="mt-8 pt-2">
					{#if isSoldOut}
						<div
							class="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center sm:max-w-md sm:text-left"
						>
							<p class="text-sm font-bold text-rose-700">
								Habis di outlet ini. Coba menu atau outlet lain.
							</p>
							<div class="mt-3 flex flex-wrap gap-2">
								<button
									type="button"
									onclick={() => (selectorOpen = true)}
									class="tap-scale inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-xs font-bold text-white"
								>
									Cek outlet lain
								</button>
								<a
									href="/menu"
									class="tap-scale inline-flex min-h-11 items-center rounded-full border border-ink/15 bg-white px-5 text-xs font-bold text-ink"
								>
									Menu lain
								</a>
							</div>
						</div>
					{:else if !canOrder && !liveMenu.isLoading(outlet)}
						<div class="rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:max-w-md">
							<p class="text-sm font-medium text-ink">
								Pesan online di outlet ini belum bisa dipakai sekarang.
							</p>
							<div class="mt-3 flex flex-wrap gap-2">
								<button
									type="button"
									onclick={() => (selectorOpen = true)}
									class="tap-scale inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-xs font-bold text-white"
								>
									Coba outlet lain
								</button>
								<a
									href="/menu"
									class="tap-scale inline-flex min-h-11 items-center rounded-full border border-ink/15 bg-white px-5 text-xs font-bold text-ink"
								>
									Lihat menu lain
								</a>
							</div>
						</div>
					{:else if canOrder}
						<div class="flex flex-col gap-3 sm:max-w-md sm:flex-row">
							<button
								type="button"
								onclick={add}
								class="tap-scale flex-1 rounded-full bg-brand px-7 py-4 text-center text-sm font-bold text-white tabular-nums transition hover:bg-berry sm:text-base"
							>
								Tambah · Rp{(unitPrice * qty).toLocaleString('id-ID')}
							</button>
							<a
								href="/menu"
								class="tap-scale rounded-full border border-ink/15 bg-white px-6 py-4 text-center text-sm font-bold text-ink transition hover:border-ink/35"
							>
								Menu lain
							</a>
						</div>
					{/if}

					<!-- ADDED SUCCESS NOTICE -->
					{#if added}
						<div
							class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4 text-emerald-900 sm:max-w-md"
						>
							<div class="flex items-center gap-2 text-sm font-semibold">
								<svg
									class="h-5 w-5 shrink-0 text-emerald-600"
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2.5"
									stroke-linecap="round"
									stroke-linejoin="round"
								>
									<polyline points="20 6 9 17 4 12" />
								</svg>
								<span
									>Masuk keranjang ({optionSummary({
										...opts,
										size: canJumbo ? opts.size : 'REG'
									})})</span
								>
							</div>
							<a
								href="/cart"
								class="tap-scale rounded-full bg-ink px-4 py-2 text-xs font-bold text-white transition hover:bg-berry"
							>
								Lihat keranjang
							</a>
						</div>
					{/if}
				</div>
			</div>
		</div>
	</div>
</div>

<OutletSelector
	open={selectorOpen}
	selectedId={outlet}
	onselect={(id) => {
		selectorOpen = false;
		pickOutlet(id);
	}}
	onclose={() => (selectorOpen = false)}
/>

{#if confirmOutletSwitch}
	<CartRevalidationDialog
		open={true}
		fromOutletId={cart.outletId}
		toOutletId={outlet}
		preview={outletPreview}
		verified={MENU_VERIFIED && liveMenu.verified(outlet)}
		onconfirm={confirmSwitchAndAdd}
		oncancel={() => (confirmOutletSwitch = false)}
	/>
{/if}
