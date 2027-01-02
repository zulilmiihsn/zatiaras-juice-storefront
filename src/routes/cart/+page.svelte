<script lang="ts">
	import './cart.css';
	import { browser } from '$app/environment';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canAcceptWebOrders, isValidOutletId, getOutlet } from '$lib/core/outlets';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import { lineKey, revalidateForOutlet } from '$lib/stores/cart-logic';
	import { EMPTY_REVALIDATION } from '$lib/components/menu/menu-helpers';
	import { checkoutGate, hasQrisOrSim } from '$lib/core/checkout-gate';
	import { page } from '$app/state';
	import type { OutletId } from '$lib/core/contracts';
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
	let pendingSwitchRevision = $state<string | null>(null);
	let switchNotice = $state('');
	$effect(() => {
		if (pendingOutletId) void liveMenu.ensure(pendingOutletId);
	});
	const outletPreview = $derived(
		pendingOutletId
			? revalidateForOutlet(cart.lines, pendingOutletId, liveMenu.resolverFor(pendingOutletId))
			: EMPTY_REVALIDATION
	);
	const currentPreview = $derived(
		cartOutlet && liveMenu.verified(cartOutlet.id)
			? revalidateForOutlet(cart.lines, cartOutlet.id, liveMenu.resolverFor(cartOutlet.id))
			: EMPTY_REVALIDATION
	);
	const needsConfirmation = $derived(
		currentPreview.removed.length > 0 || currentPreview.priceChanged.length > 0
	);

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Keranjang', url: canonical('/cart') }
		])
	);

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
	}

	function upsize(key: string): void {
		cart.upsize(key);
	}

	function openOutletConfirmation(target: OutletId | null): void {
		if (!target) return;
		cart.sync();
		pendingOutletId = target;
		pendingSwitchRevision = cart.revision;
		switchNotice = '';
	}

	function handleOutletChange(newOutlet: string): void {
		cart.sync();
		if (newOutlet === cart.outletId || !isValidOutletId(newOutlet)) return;
		openOutletConfirmation(newOutlet);
	}

	function confirmOutletSwitch(): void {
		if (!pendingOutletId) return;
		cart.sync();
		if (pendingSwitchRevision && !cart.empty && cart.revision !== pendingSwitchRevision) {
			pendingSwitchRevision = cart.revision;
			switchNotice = 'Keranjang diperbarui di tab lain. Periksa ulang sebelum melanjutkan.';
			return;
		}
		const target = pendingOutletId;
		cart.switchOutletWithRevalidation(target, liveMenu.resolverFor(target));
		pendingOutletId = null;
		pendingSwitchRevision = null;
		switchNotice = '';
	}
</script>

<svelte:head>
	<title>{title}</title>
	<link rel="canonical" href={canonical('/cart')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<div
	class={[
		'cart-page page-wash overflow-x-clip pt-4 pb-8 sm:pt-7 sm:pb-12',
		{ 'has-checkout-dock': !cart.empty }
	]}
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
					onopenselector={() => (selectorOpen = true)}
					onupdatequantity={updateQuantity}
					onupsize={upsize}
				/>
				<CartSummaryAside
					{cartOutlet}
					{gate}
					{needsConfirmation}
					onreviewchanges={() => openOutletConfirmation(cartOutlet?.id ?? null)}
					onopenselector={() => (selectorOpen = true)}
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
				fromOutletId={cart.outletId}
				toOutletId={pendingOutletId}
				preview={outletPreview}
				verified={MENU_VERIFIED && liveMenu.verified(pendingOutletId)}
				notice={switchNotice}
				onconfirm={confirmOutletSwitch}
				oncancel={() => {
					pendingOutletId = null;
					pendingSwitchRevision = null;
					switchNotice = '';
				}}
			/>
		{/if}
	</div>
</div>
