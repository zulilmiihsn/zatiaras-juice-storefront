<script lang="ts">
	import './cart.css';
	import { onMount } from 'svelte';
	import { browser } from '$app/environment';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, isValidOutletId, getOutlet } from '$lib/core/outlets';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import { lineKey, revalidateForOutlet, type RevalidationResult } from '$lib/stores/cart-logic';
	import { checkoutGate, hasQrisOrSim } from '$lib/core/checkout-gate';
	import { page } from '$app/state';
	import type { OutletId } from '$lib/core/contracts';
	import { track } from '$lib/analytics/events';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import CartItemsList from './CartItemsList.svelte';
	import CartSummaryAside from './CartSummaryAside.svelte';

	const title = 'Keranjang Pesanan | Zatiaras Juice';

	const cartOutlet = $derived(getOutlet(cart.outletId));
	const cartOutletName = $derived(cartOutlet?.name ?? cart.outletId);

	$effect(() => {
		return liveMenu.watch(cart.outletId);
	});
	let selectorOpen = $state(false);
	let pendingOutletId = $state<OutletId | null>(null);
	$effect(() => {
		if (pendingOutletId) void liveMenu.ensure(pendingOutletId);
	});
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
	const currentPreview = $derived(
		cartOutlet && liveMenu.verified(cartOutlet.id)
			? revalidateForOutlet(cart.lines, cartOutlet.id, liveMenu.resolverFor(cartOutlet.id))
			: emptyRevalidation
	);
	const needsConfirmation = $derived(
		currentPreview.removed.length > 0 || currentPreview.priceChanged.length > 0
	);

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Keranjang', url: canonical('/cart') }
		])
	);

	onMount(() => {
		track('cart_view', {
			outlet: cart.outletId,
			...(MENU_VERIFIED && liveMenu.verified(cart.outletId) ? { value: cart.subtotal } : {})
		});
	});

	const gate = $derived(
		checkoutGate({
			outletOpen: !!cartOutlet && canAcceptWebOrders(cartOutlet),
			menuVerified: MENU_VERIFIED,
			availabilityVerified: liveMenu.verified(cart.outletId),
			hasQris: page.data.qrisGateway || hasQrisOrSim(cartOutlet, page.data.qrisSim)
		})
	);

	function updateQuantity(line: (typeof cart.lines)[number], next: number): void {
		cart.qty(lineKey(line), next);
		if (next < line.qty)
			track('remove_from_cart', { menu: line.menuItemId, outlet: cart.outletId });
	}

	function upsize(key: string, menuItemId: string): void {
		cart.upsize(key);
		track('upsell_accepted', { kind: 'jumbo', menu: menuItemId, outlet: cart.outletId });
	}

	function handleOutletChange(newOutlet: string): void {
		if (newOutlet === cart.outletId || !isValidOutletId(newOutlet)) return;
		pendingOutletId = newOutlet;
	}

	function confirmOutletSwitch(): void {
		if (!pendingOutletId) return;
		const target = pendingOutletId;
		if (target === cart.outletId) {
			cart.switchOutletWithRevalidation(target, liveMenu.resolverFor(target));
			pendingOutletId = null;
			return;
		}
		track('cart_revalidation_started', { from: cart.outletId, to: target });
		const result = cart.switchOutletWithRevalidation(target, liveMenu.resolverFor(target));
		track('cart_revalidation_completed', {
			to: target,
			kept: result.lines.length,
			removed: result.removed.length
		});
		if (result.priceChanged.length > 0) track('cart_price_changed_after_switch', { to: target });
		if (result.removed.length > 0) track('cart_item_unavailable_after_switch', { to: target });
		track('outlet_changed', { to: target });
		track('outlet_selected', { outlet: target, source: 'cart' });
		pendingOutletId = null;
	}
</script>

<svelte:head>
	<title>{title}</title>
	<link rel="canonical" href={canonical('/cart')} />
	{@html ldCrumb}
</svelte:head>

<div
	class="cart-page page-wash overflow-x-clip pt-4 pb-8 sm:pt-7 sm:pb-12"
	class:has-checkout-dock={!cart.empty &&
		gate.open &&
		!needsConfirmation &&
		!liveMenu.isLoading(cart.outletId) &&
		!liveMenu.refreshFailedFor(cart.outletId)}
>
	<div class="mx-auto max-w-6xl px-4 sm:px-6">
		<!-- HEADER -->
		{#if !cart.empty}
			<header class="cart-top flex items-center justify-between gap-3">
				<h1 class="motion-title font-editorial font-extrabold text-ink">Keranjang</h1>
				<a
					href="/menu"
					class="tap-scale inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-bold text-brand-dark"
				>
					Tambah menu <ArrowIcon class="size-4" />
				</a>
			</header>
		{/if}

		<!-- Isi keranjang hanya ada di browser, jadi server tidak boleh menyebutnya kosong. -->
		{#if !browser}
			<p class="sr-only" role="status">Memuat keranjang</p>
		{:else if cart.empty}
			<!-- EMPTY STATE -->
			<section class="empty-cart scene-host" aria-labelledby="empty-title">
				<div class="empty-copy">
					<h1 id="empty-title" class="motion-title font-editorial font-extrabold">
						Keranjang <span>masih kosong</span>
					</h1>
					<a href="/menu" class="cart-primary tap-scale motion-arrive gap-3">
						Lihat menu <ArrowIcon class="size-5" />
					</a>
				</div>
				<div class="empty-art"><JuiceStillLife lead="stroberi" /></div>
			</section>
		{:else}
			<div class="mt-6 grid items-start gap-6 md:grid-cols-12 lg:gap-12">
				<CartItemsList
					{cartOutlet}
					{cartOutletName}
					onOpenSelector={() => (selectorOpen = true)}
					onUpdateQuantity={updateQuantity}
					onUpsize={upsize}
				/>
				<CartSummaryAside
					{cartOutlet}
					{gate}
					{needsConfirmation}
					onReviewChanges={() => (pendingOutletId = cartOutlet?.id ?? null)}
					onOpenSelector={() => (selectorOpen = true)}
				/>
			</div>
		{/if}
		<OutletSelector
			open={selectorOpen}
			selectedId={cart.outletId}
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
	</div>
</div>
