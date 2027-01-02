<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { filterMenuSections, menuSections, type MenuCard } from '$lib/core/menu-sections';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canonical } from '$lib/seo';
	import { cart } from '$lib/stores/cart.svelte';
	import { getOutlet, isValidOutletId } from '$lib/core/outlets';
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
		MENU_PAGE_DESC,
		MENU_PAGE_TITLE,
		buildMenuBreadcrumbJsonLd,
		buildSheetItem,
		canOrderAtOutlet,
		countLinesBySlug,
		countSectionItems,
		isSheetItemStillValid,
		pickBasketDrinks,
		submitMenuSheetAdd,
		type MenuSheetItem
	} from '$lib/components/menu/menu-helpers';
	import {
		applyMenuOutletSelection,
		applyMenuUrlParams,
		commitPendingOutletSwitch,
		syncMenuOutletInUrl
	} from '$lib/components/menu/menu-url';

	const { data } = $props();
	untrack(() => data.live && liveMenu.seed(data.outlet, data.live));

	const ldCrumb = buildMenuBreadcrumbJsonLd();

	let activeOutlet = $state<OutletId>(
		browser && isValidOutletId(cart.outletId) ? cart.outletId : untrack(() => data.outlet)
	);
	let outletChosenHere = $state(false);
	let selectorOpen = $state(false);
	let pendingOutletId = $state<OutletId | null>(null);
	let pendingSwitchRevision = $state<string | null>(null);
	let switchNotice = $state('');
	let searchQuery = $state('');
	let availableOnly = $state(false);
	let notice = $state<{ message: string; added: boolean } | null>(null);
	let toastTimeout: ReturnType<typeof setTimeout> | undefined;
	let lastAddedSlug = $state('');
	let sheetItem = $state<MenuSheetItem | null>(null);

	const outletCatalog = $derived(liveMenu.catalogFor(activeOutlet));
	const basketDrinks = $derived(pickBasketDrinks(cart.lines, lastAddedSlug, cart.count));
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
	const totalMenus = $derived(countSectionItems(outletSections));
	const visibleMenus = $derived(countSectionItems(sections));
	const menuLoading = $derived(outletCatalog === undefined && liveMenu.isPending(activeOutlet));
	const qtyBySlug = $derived(countLinesBySlug(cart.lines, cart.outletId, activeOutlet));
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
	const canOrderHere = $derived(canOrderAtOutlet(activeOutlet, activeOutletInfo));

	onMount(() => () => clearTimeout(toastTimeout));

	function setPendingSwitch(targetOutlet: OutletId | null, revision: string | null = null): void {
		pendingOutletId = targetOutlet;
		pendingSwitchRevision = revision;
		switchNotice = '';
	}

	$effect(() => {
		const rawSearch = page.url.search;
		untrack(() => {
			const res = applyMenuUrlParams(new URLSearchParams(rawSearch), activeOutlet);
			searchQuery = res.searchQuery;
			if (res.outletChosen) outletChosenHere = true;
			if (res.confirmOutlet)
				return setPendingSwitch(res.confirmOutlet.outlet, res.confirmOutlet.revision);
			if (res.nextOutlet) activeOutlet = res.nextOutlet;
			if (res.clearPending) setPendingSwitch(null);
		});
	});

	$effect(() => {
		if (sheetItem && !isSheetItemStillValid(sheetItem, activeOutlet, outletCatalog)) {
			sheetItem = null;
			showToast('Menu berubah. Periksa kembali pilihanmu.');
		}
	});

	// Tebakan outlet bisa diperbarui GPS setelah halaman tampil bila belum ada pilihan manual/URL.
	$effect(() => {
		if (!cart.outletChosen && !outletChosenHere) activeOutlet = cart.outletId as OutletId;
	});
	$effect(() => liveMenu.watch(activeOutlet));
	$effect(() => {
		if (pendingOutletId) void liveMenu.ensure(pendingOutletId);
	});

	function handleOutletChange(targetOutlet: string) {
		const res = applyMenuOutletSelection(targetOutlet, activeOutlet);
		if (res.kind === 'noop') return;
		outletChosenHere = true;
		if (res.kind === 'confirm') return setPendingSwitch(res.outlet, res.revision);
		activeOutlet = res.outlet;
		syncMenuOutletInUrl(page.url, res.outlet, page.state);
		if (res.announce) showToast(`Outlet beralih ke ${getOutlet(res.outlet)?.name ?? res.outlet}`);
	}

	function confirmOutletSwitch(): void {
		if (!pendingOutletId) return;
		const res = commitPendingOutletSwitch(pendingOutletId, pendingSwitchRevision);
		if (!res.ok) {
			pendingSwitchRevision = res.revision;
			switchNotice = res.notice;
			return;
		}
		activeOutlet = res.outlet;
		outletChosenHere = true;
		setPendingSwitch(null);
		syncMenuOutletInUrl(page.url, res.outlet, page.state);
		showToast(`Outlet beralih ke ${getOutlet(res.outlet)?.name ?? res.outlet}`);
	}

	function cancelOutletSwitch(): void {
		setPendingSwitch(null);
		syncMenuOutletInUrl(page.url, activeOutlet, page.state);
	}

	function quickAdd(card: MenuCard) {
		if (!canOrderHere) return;
		cart.sync();
		if (!cart.empty && cart.outletId !== activeOutlet)
			return setPendingSwitch(activeOutlet, cart.revision);
		sheetItem = buildSheetItem(card, activeOutlet) ?? sheetItem;
	}

	function addFromSheet(opts: ItemOptions, qty: number, unit: number, extras: DrinkExtras) {
		const res = submitMenuSheetAdd({
			item: sheetItem,
			canOrderHere,
			activeOutlet,
			outletCatalog,
			opts,
			qty,
			unit,
			extras,
			limitMessage: CART_LIMIT_MESSAGE
		});
		sheetItem = null;
		if (res.kind === 'outlet-conflict') setPendingSwitch(activeOutlet, cart.revision);
		else if (res.kind === 'rejected') showToast(res.message);
		else {
			lastAddedSlug = res.slug;
			showToast(res.message, true);
		}
	}

	function showToast(message: string, added = false) {
		notice = { message, added };
		clearTimeout(toastTimeout);
		toastTimeout = setTimeout(() => (notice = null), added ? 1800 : 2500);
	}
</script>

<svelte:head>
	<title>{MENU_PAGE_TITLE}</title>
	<meta name="description" content={MENU_PAGE_DESC} />
	<link rel="canonical" href={canonical('/menu')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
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
				!liveMenu.isPending(activeOutlet)}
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
				notice={switchNotice}
				onconfirm={confirmOutletSwitch}
				oncancel={cancelOutletSwitch}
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
	<MenuBasketBar
		{outletCatalog}
		frontDrink={basketDrinks.front}
		backDrink={basketDrinks.back}
		{notice}
	/>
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
