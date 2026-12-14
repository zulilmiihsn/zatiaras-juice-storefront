<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { MENU_VERIFIED, type CategorySlug } from '$lib/data/menu';
	import { posImagePath, posLineId } from '$lib/core/live-menu';
	import { filterMenuSections, menuSections, type MenuCard } from '$lib/core/menu-sections';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { track } from '$lib/analytics/events';
	import { cart } from '$lib/stores/cart.svelte';
	import {
		canAcceptWebOrders,
		getCity,
		getOutlet,
		isValidOutletId,
		suggestCityFromLabel
	} from '$lib/core/outlets';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import ItemOptionsSheet from '$lib/components/ItemOptionsSheet.svelte';
	import { optionSummary, type ItemOptions } from '$lib/core/options';
	import type { OutletId } from '$lib/core/contracts';
	import { revalidateForOutlet, type RevalidationResult } from '$lib/stores/cart-logic';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	const title = 'Menu Zatiaras Juice | Samarinda · Berau · Balikpapan';
	const desc =
		'Pilihan jus segar Zatiaras: Alpukat Kocok, Jus Alpukat, Jus Mangga, Jus Naga. Pilih outlet pickup, order pickup cepat.';

	const initial = isValidOutletId(cart.outletId) ? (cart.outletId as OutletId) : 'juanda';
	let activeOutlet = $state<OutletId>(initial as OutletId);

	$effect(() => {
		return liveMenu.watch(activeOutlet);
	});
	$effect(() => {
		if (pendingOutletId) void liveMenu.ensure(pendingOutletId);
	});
	let selectorOpen = $state(false);
	let pendingOutletId = $state<OutletId | null>(null);
	let searchQuery = $state('');
	let availableOnly = $state(false);
	let toastMessage = $state<string | null>(null);
	let toastTimeout: ReturnType<typeof setTimeout> | undefined;

	// Filter kategori lewat ?kategori= (tautan dari beranda "Jus Apa Aja Ada"); slug tak dikenal = semua.
	const outletCatalog = $derived(liveMenu.catalogFor(activeOutlet));
	const outletSections = $derived(menuSections(outletCatalog));
	const category = $derived(
		outletSections.find((entry) => entry.slug === page.url.searchParams.get('kategori'))
	);
	const query = $derived(searchQuery.trim());
	const stockFilterOn = $derived(outletCatalog !== undefined && availableOnly);
	const sections = $derived(
		filterMenuSections(outletSections, {
			category: category?.slug,
			query,
			availableOnly: stockFilterOn
		})
	);
	const totalMenus = $derived(
		outletSections.reduce((count, section) => count + section.items.length, 0)
	);
	const visibleMenus = $derived(
		sections.reduce((count, section) => count + section.items.length, 0)
	);
	const menuLoading = $derived(outletCatalog === undefined && liveMenu.isLoading(activeOutlet));

	function resetMenuFilters(): void {
		searchQuery = '';
		availableOnly = false;
	}

	function menuHref(slug = ''): string {
		return `/menu?outlet=${encodeURIComponent(activeOutlet)}${slug ? `&kategori=${encodeURIComponent(slug)}` : ''}`;
	}
	const qtyBySlug = $derived.by(() => {
		const counts: Record<string, number> = {};
		if (cart.outletId !== activeOutlet) return counts;
		for (const line of cart.lines) {
			counts[line.menuItemId] = (counts[line.menuItemId] ?? 0) + line.qty;
		}
		return counts;
	});

	const activeOutletInfo = $derived(getOutlet(activeOutlet));
	const emptyRevalidation: RevalidationResult = {
		lines: [],
		removed: [],
		priceChanged: [],
		unchanged: []
	};
	const outletPreview = $derived(
		pendingOutletId
			? revalidateForOutlet(cart.lines, pendingOutletId, liveMenu.resolverFor(pendingOutletId))
			: emptyRevalidation
	);

	// Saran kota just-in-time (hint di dalam selector, bukan interupsi global).
	// Prioritas: override QA ?simcity= > IP Cloudflare. Bukan pengunci outlet.
	const suggestedCityId = $derived.by(() => {
		try {
			const q = page.url.searchParams.get('simcity');
			if (q && getCity(q)) return q;
		} catch {
			/* abaikan */
		}
		return (
			suggestCityFromLabel(page.data.cfCity as string | null)?.id ??
			suggestCityFromLabel(page.data.cfRegion as string | null)?.id ??
			null
		);
	});

	onMount(() => {
		const requestedOutlet = page.url.searchParams.get('outlet');
		if (requestedOutlet) handleOutletChange(requestedOutlet);
		track('menu_view', { outlet: activeOutlet, city: activeOutletInfo?.city ?? '' });
	});

	function handleOutletChange(targetOutlet: string) {
		if (activeOutlet === targetOutlet || !isValidOutletId(targetOutlet)) return;
		if (!cart.empty && cart.outletId !== targetOutlet) {
			pendingOutletId = targetOutlet as OutletId;
			return;
		}
		activeOutlet = targetOutlet as OutletId;
		cart.setOutlet(targetOutlet);
		track('outlet_selected', { outlet: targetOutlet, source: 'menu' });
		trackLocationChoice(targetOutlet as OutletId);
		showToast(`Outlet beralih ke ${getOutlet(targetOutlet)?.name ?? targetOutlet}`);
	}

	function trackLocationChoice(targetOutlet: OutletId): void {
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

	function confirmOutletSwitch(): void {
		if (!pendingOutletId) return;
		const targetOutlet = pendingOutletId;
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
		if (result.removed.length > 0)
			track('cart_item_unavailable_after_switch', { to: targetOutlet });
		track('outlet_changed', { from: activeOutlet, to: targetOutlet });
		track('outlet_selected', { outlet: targetOutlet, source: 'menu' });
		trackLocationChoice(targetOutlet);
		activeOutlet = targetOutlet;
		pendingOutletId = null;
		showToast(`Outlet beralih ke ${getOutlet(targetOutlet)?.name ?? targetOutlet}`);
	}

	// Ketukan "+ Order" membuka lembar pilihan (ukuran, manis, es); baris masuk keranjang saat "Tambah".
	const canOrderHere = $derived(
		MENU_VERIFIED &&
			liveMenu.verified(activeOutlet) &&
			activeOutletInfo &&
			canAcceptWebOrders(activeOutletInfo)
	);
	let sheetItem = $state<{
		slug: string;
		name: string;
		category?: CategorySlug;
		posProductId?: string;
		imageSrc?: string;
		price: number;
		jumboPrice: number | null;
		outletId: OutletId;
	} | null>(null);

	function quickAdd({ website, pos }: MenuCard) {
		if (!canOrderHere) return;
		if (website) {
			if (liveMenu.availabilityFor(website, activeOutlet) === 'SOLD_OUT') return;
			sheetItem = {
				slug: website.slug,
				name: liveMenu.nameFor(website, activeOutlet),
				category: website.category,
				posProductId: liveMenu.productIdFor(website, activeOutlet),
				imageSrc: posImagePath(pos?.imageKey),
				price: liveMenu.priceFor(website, activeOutlet),
				jumboPrice: liveMenu.jumboPriceFor(website, activeOutlet),
				outletId: activeOutlet
			};
		} else if (pos?.available) {
			sheetItem = {
				slug: posLineId(pos.id),
				name: pos.name,
				posProductId: pos.id,
				imageSrc: posImagePath(pos.imageKey),
				price: pos.price,
				jumboPrice: pos.jumboPrice,
				outletId: activeOutlet
			};
		}
	}

	$effect(() => {
		const item = sheetItem;
		if (!item?.posProductId) return;
		const current = outletCatalog?.find((product) => product.id === item.posProductId);
		if (
			current?.available &&
			item.outletId === activeOutlet &&
			current.name === item.name &&
			current.price === item.price &&
			current.jumboPrice === item.jumboPrice
		)
			return;
		sheetItem = null;
		showToast('Menu berubah. Periksa kembali pilihanmu.');
	});

	function addFromSheet(opts: ItemOptions, qty: number, unit: number) {
		const item = sheetItem;
		sheetItem = null;
		if (!item || !canOrderHere || item.outletId !== activeOutlet) return;
		cart.setOutlet(activeOutlet);
		cart.add({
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
		showToast(`${item.name} (${optionSummary(opts)}) masuk keranjang`);
	}

	function showToast(msg: string) {
		toastMessage = msg;
		if (toastTimeout) clearTimeout(toastTimeout);
		toastTimeout = setTimeout(() => {
			toastMessage = null;
		}, 2500);
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Menu', url: canonical('/menu') }
		])
	);

	// Hanya keadaan yang perlu diperhatikan pelanggan yang diberi label; menu tersedia tidak diberi badge.
	function getStatusBadge(status: string): { label: string; class: string } | null {
		if (!liveMenu.verified(activeOutlet)) return null;
		if (status === 'LIMITED')
			return { label: 'Sisa sedikit', class: 'bg-amber-50 text-amber-800 border-amber-200' };
		if (status === 'SOLD_OUT')
			return { label: 'Habis', class: 'bg-rose-50 text-rose-700 border-rose-200' };
		return null;
	}
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/menu')} />
	{@html ldCrumb}
</svelte:head>

<!-- TOAST ALERT -->
{#if toastMessage}
	<div
		class="fixed right-4 left-4 z-50 mx-auto flex max-w-sm items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-ink px-4 py-3 text-xs font-bold text-white shadow-2xl transition-all sm:left-auto sm:mx-0 sm:justify-start {cart.count >
		0
			? 'bottom-[calc(5.25rem+env(safe-area-inset-bottom))]'
			: 'bottom-[calc(1rem+env(safe-area-inset-bottom))]'}"
		role="alert"
	>
		<span class="h-2 w-2 rounded-full bg-brand"></span>
		<span>{toastMessage}</span>
	</div>
{/if}

<div class="commerce-canvas min-h-[100dvh] py-8 sm:py-12 {cart.count > 0 ? 'pb-32 sm:pb-28' : ''}">
	<div class="mx-auto max-w-6xl px-4 sm:px-6">
		<!-- HEADER SECTION -->
		<header
			class="flex flex-col gap-5 border-b border-ink/[0.08] pb-6 md:flex-row md:items-end md:justify-between"
		>
			<div>
				<h1
					class="font-editorial text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl lg:text-[3.5rem]"
				>
					Pilih jus segar <span class="text-brand">hari ini</span>
				</h1>
			</div>

			<!-- OUTLET SWITCHER: satu tombol, buka pilihan kota/outlet -->
			<button
				type="button"
				onclick={() => (selectorOpen = true)}
				class="tap-scale flex min-h-14 w-full items-center gap-3 rounded-2xl border border-ink/[0.09] bg-white px-3.5 py-2.5 text-left transition hover:border-ink/25 md:w-auto md:min-w-[20.5rem]"
				aria-haspopup="dialog"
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
					<span class="block text-[11px] font-bold tracking-[0.04em] text-muted uppercase"
						>Ambil di outlet</span
					>
					<span class="block truncate text-sm leading-tight font-bold text-ink sm:text-base"
						>{activeOutletInfo?.name ?? activeOutlet}, {activeOutletInfo?.city ?? ''}</span
					>
				</span>
				<span
					class="shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-ink/90"
					>Ganti</span
				>
			</button>
		</header>

		<OutletSelector
			open={selectorOpen}
			selectedId={activeOutlet}
			{suggestedCityId}
			onselect={(id) => {
				selectorOpen = false;
				handleOutletChange(id);
			}}
			onclose={() => (selectorOpen = false)}
		/>
		{#if pendingOutletId}
			<CartRevalidationDialog
				open={true}
				fromOutletId={cart.outletId}
				toOutletId={pendingOutletId}
				preview={outletPreview}
				verified={MENU_VERIFIED && liveMenu.verified(pendingOutletId)}
				onconfirm={confirmOutletSwitch}
				oncancel={() => (pendingOutletId = null)}
			/>
		{/if}

		{#if (!MENU_VERIFIED || !liveMenu.verified(activeOutlet)) && !liveMenu.isLoading(activeOutlet)}
			<div
				class="mt-6 flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-ink"
				role="status"
			>
				<svg
					class="mt-0.5 h-5 w-5 shrink-0 text-amber-700"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="12" cy="12" r="10" />
					<path d="M12 16v-4" />
					<path d="M12 8h.01" />
				</svg>
				<p>Pesan online di outlet ini belum bisa dipakai sekarang. Menu tetap bisa dilihat.</p>
			</div>
		{/if}

		<!-- FILTER BAR: kategori + pencarian instan -->
		<div class="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
			<nav
				aria-label="Kategori menu"
				class="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto [mask-image:linear-gradient(to_right,black_0,black_calc(100%-24px),transparent_100%)] px-4 pr-8 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:[mask-image:none] sm:px-0 sm:pr-0 [&::-webkit-scrollbar]:hidden"
			>
				{#each [{ slug: '', name: 'Semua' }, ...outletSections] as entry (entry.slug)}
					{@const on = (category?.slug ?? '') === entry.slug}
					<a
						href={menuHref(entry.slug)}
						aria-current={on ? 'page' : undefined}
						class="tap-scale inline-flex min-h-11 shrink-0 items-center rounded-full px-4 text-sm font-bold whitespace-nowrap transition-colors {on
							? 'bg-ink text-white'
							: 'border border-ink/[0.1] bg-white text-ink hover:border-ink/30'}">{entry.name}</a
					>
				{/each}
			</nav>

			<div class="relative w-full lg:max-w-xs">
				<label for="menu-search" class="sr-only">Cari menu</label>
				<svg
					class="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<circle cx="11" cy="11" r="8" />
					<path d="m21 21-4.3-4.3" />
				</svg>
				<input
					id="menu-search"
					type="search"
					bind:value={searchQuery}
					placeholder="Cari minuman atau camilan…"
					class="min-h-11 w-full rounded-full border border-ink/[0.1] bg-white py-2 pr-10 pl-10 text-sm font-medium text-ink transition placeholder:text-muted/75 focus:border-ink/40 focus:outline-none"
				/>
				{#if searchQuery}
					<button
						type="button"
						onclick={() => (searchQuery = '')}
						class="tap-scale absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-ink/[0.06] text-ink/70 hover:bg-ink/10 hover:text-ink"
						aria-label="Hapus pencarian"
					>
						<svg
							class="h-3.5 w-3.5"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
							stroke-linecap="round"
						>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</button>
				{/if}
			</div>
		</div>

		<div
			class="mt-4 flex flex-wrap items-center justify-between gap-2 border-b border-ink/[0.08] pb-3"
		>
			<p class="text-sm text-muted" role="status">
				{#if menuLoading}
					Memuat menu outlet…
				{:else if visibleMenus === totalMenus}
					{totalMenus} menu
				{:else}
					{visibleMenus} dari {totalMenus} menu
				{/if}
			</p>
			{#if outletCatalog !== undefined}
				<button
					type="button"
					aria-pressed={stockFilterOn}
					onclick={() => (availableOnly = !availableOnly)}
					class="tap-scale inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm {stockFilterOn
						? 'border-berry/35 bg-brand-soft text-berry'
						: 'border-ink/[0.1] bg-white text-ink hover:border-ink/30'}"
				>
					<span
						class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-current"
						aria-hidden="true"
					>
						{#if stockFilterOn}
							<svg
								viewBox="0 0 16 16"
								class="h-3 w-3"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"><path d="m4 8 2.5 2.5L12 5" /></svg
							>
						{/if}
					</span>
					Tersedia di outlet saja
				</button>
			{/if}
		</div>

		<!-- DAFTAR MENU: dikelompokkan per kategori -->
		{#each sections as section (section.slug)}
			<section class="mt-9 sm:mt-12" aria-labelledby={`kat-${section.slug}`}>
				<div class="mb-4 flex flex-wrap items-baseline justify-between gap-2 sm:mb-5">
					<div>
						<div class="flex items-center gap-2.5">
							<h2
								id={`kat-${section.slug}`}
								class="font-editorial text-2xl leading-none font-extrabold text-ink sm:text-3xl"
							>
								{section.name}
							</h2>
							<span class="rounded-full bg-ink/[0.06] px-2.5 py-1 text-xs font-bold text-muted"
								>{section.items.length} menu</span
							>
						</div>
						{#if section.blurb}
							<p class="mt-1.5 text-sm text-muted">{section.blurb}</p>
						{/if}
					</div>
				</div>

				<ul class="grid grid-cols-1 gap-3.5 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
					{#each section.items as row (row.key)}
						{#if row.website}
							{@const item = row.website}
							{@const status = liveMenu.availabilityFor(item, activeOutlet)}
							{@const badge = getStatusBadge(status)}
							{@const isSoldOut = liveMenu.verified(activeOutlet) && status === 'SOLD_OUT'}
							{@const canOrder = canOrderHere && !isSoldOut}
							{@const flavour = flavourFor(item.slug)}
							{@const inCartQty = qtyBySlug[item.slug] ?? 0}
							<li class="flex min-w-0">
								<article
									class="group flex w-full gap-3.5 overflow-hidden rounded-[1.5rem] border border-ink/[0.08] bg-white p-2.5 transition duration-300 hover:border-ink/20 motion-reduce:transition-none sm:flex-col sm:gap-0 sm:p-3 sm:hover:-translate-y-0.5 motion-reduce:sm:hover:translate-y-0"
								>
									<!-- FOTO di bidang warna lembut rasa buah -->
									<a
										href={`/menu/${item.slug}`}
										class="relative block w-24 shrink-0 overflow-hidden rounded-[1.15rem] sm:w-auto"
										style:background={`color-mix(in srgb, ${flavour.field}, white 48%)`}
										aria-label={`Detail ${row.name}`}
										tabindex="-1"
									>
										<ProductThumb
											slug={item.slug}
											imageSrc={posImagePath(row.pos?.imageKey)}
											class="h-full min-h-24 bg-transparent! sm:aspect-[5/4] sm:h-auto"
											dim={isSoldOut}
										/>
										{#if badge}
											<span
												class="absolute top-2 left-2 rounded-full border px-2 py-0.5 text-[11px] font-bold {badge.class}"
											>
												{badge.label}
											</span>
										{/if}
										{#if inCartQty > 0}
											<span
												class="absolute top-2 right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-extrabold text-white tabular-nums"
												aria-label={`${inCartQty} di keranjang`}
											>
												{inCartQty}
											</span>
										{/if}
									</a>

									<!-- NAMA, DESKRIPSI, HARGA, TOMBOL -->
									<div
										class="flex min-w-0 flex-1 flex-col gap-2 py-1 pr-1 sm:px-1.5 sm:pt-3.5 sm:pb-1"
									>
										<a href={`/menu/${item.slug}`} class="block min-w-0">
											<h3
												class="font-editorial text-lg leading-[1.08] font-bold text-ink transition-colors group-hover:text-berry sm:text-[1.22rem]"
											>
												{row.name}
											</h3>
											<p
												class="mt-1 line-clamp-2 text-xs leading-relaxed text-muted sm:min-h-[2.4rem] sm:text-[13px]"
											>
												{item.description}
											</p>
										</a>
										<div class="mt-auto flex items-center justify-between gap-2 pt-1">
											<p class="text-[15px] font-extrabold text-ink tabular-nums sm:text-base">
												{MENU_VERIFIED && liveMenu.verified(activeOutlet)
													? `Rp${liveMenu.priceFor(item, activeOutlet).toLocaleString('id-ID')}`
													: ''}
											</p>
											{#if canOrder}
												<button
													type="button"
													onclick={() => quickAdd(row)}
													class="tap-scale inline-flex min-h-10 shrink-0 items-center rounded-full bg-brand px-3.5 text-xs font-bold whitespace-nowrap text-white transition hover:bg-berry sm:min-h-11 sm:px-4 sm:text-sm"
													aria-label={`Tambah ${row.name}`}
												>
													{inCartQty > 0 ? `+ Lagi` : '+ Tambah'}
												</button>
											{:else if isSoldOut}
												<span class="text-xs font-bold text-ink/45">Habis</span>
											{:else}
												<a
													href={`/menu/${item.slug}`}
													class="tap-scale inline-flex min-h-10 shrink-0 items-center rounded-full border border-ink/12 px-3.5 text-xs font-bold text-ink transition hover:border-ink/35"
												>
													Detail
												</a>
											{/if}
										</div>
									</div>
								</article>
							</li>
						{:else if row.pos}
							{@const inCartQty = qtyBySlug[posLineId(row.pos.id)] ?? 0}
							<li class="flex min-w-0">
								<article
									class="flex w-full gap-3.5 overflow-hidden rounded-[1.5rem] border border-ink/[0.08] bg-white p-2.5 sm:flex-col sm:gap-0 sm:p-3"
								>
									<ProductThumb
										slug=""
										imageSrc={posImagePath(row.pos.imageKey)}
										class="min-h-24 w-24 shrink-0 rounded-[1.15rem] sm:aspect-[5/4] sm:w-full"
										dim={!row.pos.available}
									/>
									<div
										class="flex min-w-0 flex-1 flex-col gap-2 py-1 pr-1 sm:px-1.5 sm:pt-3.5 sm:pb-1"
									>
										<h3
											class="font-editorial text-lg leading-[1.08] font-bold text-ink sm:text-[1.22rem]"
										>
											{row.name}
										</h3>
										<div class="mt-auto pt-1">
											<p class="text-[15px] font-extrabold text-ink tabular-nums sm:text-base">
												Rp{row.pos.price.toLocaleString('id-ID')}
											</p>
											{#if row.pos.jumboPrice !== null}
												<p class="text-xs text-muted">
													Jumbo Rp{row.pos.jumboPrice.toLocaleString('id-ID')}
												</p>
											{/if}
											{#if canOrderHere && row.pos.available}
												<button
													type="button"
													onclick={() => quickAdd(row)}
													class="tap-scale mt-2 inline-flex min-h-10 items-center rounded-full bg-brand px-3.5 text-xs font-bold whitespace-nowrap text-white transition hover:bg-berry sm:min-h-11 sm:px-4 sm:text-sm"
													aria-label={`Tambah ${row.name}`}
												>
													{inCartQty > 0 ? `+ Lagi (${inCartQty})` : '+ Tambah'}
												</button>
											{:else}
												<p class="mt-1 text-xs font-bold text-muted">
													{row.pos.available ? 'Belum bisa dipesan online' : 'Habis'}
												</p>
											{/if}
										</div>
									</div>
								</article>
							</li>
						{/if}
					{/each}
				</ul>
			</section>
		{:else}
			<div class="mt-8 rounded-[1.75rem] border border-ink/[0.08] bg-white p-8 text-center sm:p-10">
				<p class="font-editorial text-xl font-bold text-ink">
					{query
						? `Tidak ada menu cocok untuk “${query}”`
						: stockFilterOn
							? 'Tidak ada menu tersedia di pilihan ini.'
							: 'Menu sedang disiapkan.'}
				</p>
				<p class="mt-1.5 text-sm text-muted">
					{query || stockFilterOn
						? 'Coba kata kunci lain, ubah filter, atau lihat semua kategori.'
						: 'Kembali ke daftar menu lengkap.'}
				</p>
				<div class="mt-5 flex flex-wrap justify-center gap-2">
					{#if query || stockFilterOn}
						<button
							type="button"
							onclick={resetMenuFilters}
							class="tap-scale inline-flex min-h-11 items-center rounded-full bg-ink px-5 text-sm font-bold text-white"
						>
							Reset filter
						</button>
					{/if}
					<a
						class="tap-scale inline-flex min-h-11 items-center rounded-full border border-ink/15 bg-white px-5 text-sm font-bold text-ink hover:border-ink/35"
						href={menuHref()}
						onclick={resetMenuFilters}>Lihat semua menu</a
					>
				</div>
			</div>
		{/each}
	</div>
</div>

{#if cart.count > 0}
	<aside
		class="pointer-events-none fixed right-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] left-0 z-30 px-4"
		aria-label="Ringkasan keranjang"
	>
		<a
			href="/cart"
			class="tap-scale pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-3 rounded-full bg-ink px-4 py-3 text-white shadow-2xl transition hover:bg-[#191216]"
		>
			<div class="flex min-w-0 items-center gap-3">
				<span
					class="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-full bg-brand px-2 text-xs font-extrabold text-white tabular-nums"
				>
					{cart.count}
				</span>
				<div class="min-w-0 leading-tight">
					<p class="truncate text-sm font-bold">Lihat keranjang</p>
					<p class="truncate text-xs text-white/75">
						Outlet {getOutlet(cart.outletId)?.name ?? cart.outletId}
					</p>
				</div>
			</div>
			<div class="flex shrink-0 items-center gap-2.5">
				{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
					<span class="text-sm font-extrabold text-white tabular-nums">
						Rp{cart.subtotal.toLocaleString('id-ID')}
					</span>
				{/if}
				<span
					class="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-white"
					aria-hidden="true"
				>
					<svg
						class="h-4 w-4"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
					>
						<path d="M5 12h14M12 5l7 7-7 7" />
					</svg>
				</span>
			</div>
		</a>
	</aside>
{/if}

<ItemOptionsSheet
	item={sheetItem}
	basePrice={sheetItem?.price ?? 0}
	jumboPrice={sheetItem?.jumboPrice ?? null}
	onadd={addFromSheet}
	onclose={() => (sheetItem = null)}
/>
