<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { filterMenuSections, menuSections, type MenuCard } from '$lib/core/menu-sections';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canonical } from '$lib/seo';
	import { cart } from '$lib/stores/cart.svelte';
	import { canAcceptWebOrders, getOutlet, isValidOutletId } from '$lib/core/outlets';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import ItemOptionsSheet from '$lib/components/ItemOptionsSheet.svelte';
	import { CART_LIMIT_MESSAGE, type DrinkExtras, type ItemOptions } from '$lib/core/options';
	import type { OutletId } from '$lib/core/contracts';
	import { revalidateForOutlet } from '$lib/stores/cart-logic';
	import { resolveSuggestedCityId } from '$lib/location/suggest';
	import MenuHero from '$lib/components/menu/MenuHero.svelte';
	import MenuToolsBar from '$lib/components/menu/MenuToolsBar.svelte';
	import MenuCatalog from '$lib/components/menu/MenuCatalog.svelte';
	import MenuBasketBar from '$lib/components/menu/MenuBasketBar.svelte';
	import MenuToast from '$lib/components/menu/MenuToast.svelte';
	import {
		EMPTY_REVALIDATION,
		addMenuSheetItemToCart,
		buildMenuBreadcrumbJsonLd,
		buildSheetItem,
		isSheetItemStillValid,
		type MenuSheetItem
	} from '$lib/components/menu/menu-helpers';

	const title = 'Menu Zatiaras Juice | Samarinda · Berau · Balikpapan';
	const desc =
		'Cari jus buah, alpukat kocok, smoothies bowl, atau camilan? Lihat menu Zatiaras Juice dan pilih outlet untuk cek pilihan yang tersedia.';
	const ldCrumb = buildMenuBreadcrumbJsonLd();

	const initial = isValidOutletId(cart.outletId) ? (cart.outletId as OutletId) : 'juanda';
	let activeOutlet = $state<OutletId>(initial);
	let selectorOpen = $state(false);
	let pendingOutletId = $state<OutletId | null>(null);
	let searchQuery = $state('');
	let availableOnly = $state(false);
	let notice = $state<{ message: string; added: boolean } | null>(null);
	let toastTimeout: ReturnType<typeof setTimeout> | undefined;
	let lastAddedSlug = $state('');
	let sheetItem = $state<MenuSheetItem | null>(null);

	$effect(() => liveMenu.watch(activeOutlet));
	$effect(() => {
		if (pendingOutletId) void liveMenu.ensure(pendingOutletId);
	});

	const outletCatalog = $derived(liveMenu.catalogFor(activeOutlet));
	const frontDrink = $derived(
		cart.lines.find((line) => line.menuItemId === lastAddedSlug) ?? cart.lines.at(-1)
	);
	const backDrink = $derived(
		cart.lines.find((line) => line.menuItemId !== frontDrink?.menuItemId) ??
			(cart.count > 1 ? frontDrink : undefined)
	);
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
	const qtyBySlug = $derived.by(() => {
		const counts: Record<string, number> = {};
		if (cart.outletId !== activeOutlet) return counts;
		for (const line of cart.lines)
			counts[line.menuItemId] = (counts[line.menuItemId] ?? 0) + line.qty;
		return counts;
	});
	const activeOutletInfo = $derived(getOutlet(activeOutlet));
	const outletPreview = $derived(
		pendingOutletId
			? revalidateForOutlet(cart.lines, pendingOutletId, liveMenu.resolverFor(pendingOutletId))
			: EMPTY_REVALIDATION
	);
	const suggestedCityId = $derived(
		resolveSuggestedCityId(
			page.url.searchParams,
			page.data.cfCity as string | null,
			page.data.cfRegion as string | null
		)
	);
	const canOrderHere = $derived(
		Boolean(
			MENU_VERIFIED &&
			liveMenu.verified(activeOutlet) &&
			activeOutletInfo &&
			canAcceptWebOrders(activeOutletInfo)
		)
	);

	onMount(() => {
		searchQuery = page.url.searchParams.get('cari')?.trim().slice(0, 100) ?? '';
		const requestedOutlet = page.url.searchParams.get('outlet');
		if (requestedOutlet) handleOutletChange(requestedOutlet);
		return () => clearTimeout(toastTimeout);
	});

	$effect(() => {
		if (sheetItem && !isSheetItemStillValid(sheetItem, activeOutlet, outletCatalog)) {
			sheetItem = null;
			showToast('Menu berubah. Periksa kembali pilihanmu.');
		}
	});

	// Tebakan outlet bisa diperbarui GPS setelah halaman tampil.
	$effect(() => {
		if (!cart.outletChosen) activeOutlet = cart.outletId as OutletId;
	});

	function handleOutletChange(targetOutlet: string) {
		if (!isValidOutletId(targetOutlet)) return;
		if (activeOutlet === targetOutlet) {
			// Memilih outlet tebakan berarti membenarkannya.
			if (!cart.outletChosen) cart.setOutlet(targetOutlet);
			return;
		}
		if (!cart.empty && cart.outletId !== targetOutlet) {
			pendingOutletId = targetOutlet as OutletId;
			return;
		}
		activeOutlet = targetOutlet as OutletId;
		cart.setOutlet(targetOutlet);
		showToast(`Outlet beralih ke ${getOutlet(targetOutlet)?.name ?? targetOutlet}`);
	}

	function confirmOutletSwitch(): void {
		if (!pendingOutletId) return;
		const targetOutlet = pendingOutletId;
		cart.switchOutletWithRevalidation(targetOutlet, liveMenu.resolverFor(targetOutlet));
		activeOutlet = targetOutlet;
		pendingOutletId = null;
		showToast(`Outlet beralih ke ${getOutlet(targetOutlet)?.name ?? targetOutlet}`);
	}

	function quickAdd(card: MenuCard) {
		if (!canOrderHere) return;
		// Tab lain bisa memindahkan keranjang ke outlet berbeda.
		if (!cart.empty && cart.outletId !== activeOutlet) {
			pendingOutletId = activeOutlet;
			return;
		}
		const next = buildSheetItem(card, activeOutlet);
		if (next) sheetItem = next;
	}

	function addFromSheet(opts: ItemOptions, qty: number, unit: number, extras: DrinkExtras) {
		const item = sheetItem;
		sheetItem = null;
		if (!item || !canOrderHere || item.outletId !== activeOutlet) return;
		if (!addMenuSheetItemToCart(item, activeOutlet, opts, qty, unit, extras)) {
			showToast(CART_LIMIT_MESSAGE);
			return;
		}
		lastAddedSlug = item.slug;
		showToast(`${qty} × ${item.name}`, true);
	}

	function showToast(message: string, added = false) {
		notice = { message, added };
		clearTimeout(toastTimeout);
		toastTimeout = setTimeout(
			() => {
				notice = null;
			},
			added ? 1800 : 2500
		);
	}
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/menu')} />
	{@html ldCrumb}
</svelte:head>

<MenuToast {notice} cartCount={cart.count} />

<div
	class="menu-page min-h-[100dvh] pt-3 sm:pt-6 {cart.count > 0
		? 'pb-36'
		: 'pb-[clamp(1.25rem,2.5vw,2.25rem)]'}"
>
	<div class="mx-auto max-w-6xl px-4 sm:px-6">
		<MenuHero
			{menuLoading}
			{visibleMenus}
			{totalMenus}
			{activeOutletInfo}
			showUnverifiedNotice={(!MENU_VERIFIED || !liveMenu.verified(activeOutlet)) &&
				!liveMenu.isLoading(activeOutlet)}
			onopenoutlet={() => (selectorOpen = true)}
		/>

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
				fromOutletId={cart.outletId}
				toOutletId={pendingOutletId}
				preview={outletPreview}
				verified={MENU_VERIFIED && liveMenu.verified(pendingOutletId)}
				onconfirm={confirmOutletSwitch}
				oncancel={() => (pendingOutletId = null)}
			/>
		{/if}
	</div>

	<MenuToolsBar
		{outletSections}
		activeCategorySlug={category?.slug}
		{activeOutlet}
		bind:searchQuery
		bind:availableOnly
		hasCatalog={outletCatalog !== undefined}
		{stockFilterOn}
	/>

	<MenuCatalog
		{menuLoading}
		{sections}
		hasCategoryFilter={Boolean(category)}
		{query}
		{stockFilterOn}
		{activeOutlet}
		{qtyBySlug}
		{canOrderHere}
		onquickadd={quickAdd}
		onresetfilters={() => {
			searchQuery = '';
			availableOnly = false;
		}}
	/>
</div>

{#if cart.count > 0}
	<MenuBasketBar {outletCatalog} {frontDrink} {backDrink} {notice} />
{/if}

<ItemOptionsSheet
	item={sheetItem}
	basePrice={sheetItem?.price ?? 0}
	jumboPrice={sheetItem?.jumboPrice ?? null}
	onadd={addFromSheet}
	onclose={() => (sheetItem = null)}
/>

<style>
	.menu-page {
		overflow-x: clip;
		background: var(--color-cream);
	}
</style>
