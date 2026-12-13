<script lang="ts">
	import { onMount } from 'svelte';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { posImagePath } from '$lib/core/live-menu';
	import { canAcceptWebOrders, isValidOutletId, getOutlet } from '$lib/core/outlets';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import CartRevalidationDialog from '$lib/components/CartRevalidationDialog.svelte';
	import {
		lineKey,
		revalidateForOutlet,
		upsizeGain,
		type RevalidationResult
	} from '$lib/stores/cart-logic';
	import { optionSummary } from '$lib/core/options';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { checkoutGate, hasQrisOrSim } from '$lib/core/checkout-gate';
	import { page } from '$app/state';
	import type { OutletId } from '$lib/core/contracts';
	import { track } from '$lib/analytics/events';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { flavourFor } from '$lib/data/flavours';

	const title = 'Keranjang Pesanan | Zatiaras Juice';

	const cartOutlet = $derived(getOutlet(cart.outletId));
	const cartOutletName = $derived(cartOutlet?.name ?? cart.outletId);

	$effect(() => {
		void liveMenu.ensure(cart.outletId, page.url.searchParams.get('refresh') === '1');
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
			outletOpen: ((o) => (o ? canAcceptWebOrders(o) : false))(getOutlet(cart.outletId)),
			menuVerified: MENU_VERIFIED,
			availabilityVerified: liveMenu.verified(cart.outletId),
			hasQris: page.data.qrisGateway || hasQrisOrSim(undefined, page.data.qrisSim)
		})
	);

	function dec(key: string, menuItemId: string, qty: number): void {
		cart.qty(key, qty - 1);
		track('remove_from_cart', { menu: menuItemId, outlet: cart.outletId });
	}

	function inc(key: string, qty: number): void {
		cart.qty(key, qty + 1);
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

<div class="commerce-canvas min-h-[100dvh] py-8 sm:py-12">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<!-- HEADER -->
		<header class="border-b border-ink/[0.08] pb-6">
			<div class="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
				<div class="flex flex-wrap items-center gap-2">
					<span class="text-berry">1. Keranjang</span>
					<span class="text-ink/25" aria-hidden="true">/</span>
					<span class="text-muted">2. Data pickup</span>
					<span class="text-ink/25" aria-hidden="true">/</span>
					<span class="text-muted">3. Bayar QRIS</span>
				</div>
				{#if !cart.empty}
					<span
						class="inline-flex shrink-0 items-center rounded-full bg-ink px-3.5 py-1 text-xs font-bold whitespace-nowrap text-white tabular-nums"
					>
						{cart.count} cup
					</span>
				{/if}
			</div>
			<h1 class="mt-2 font-editorial text-4xl leading-[0.98] font-extrabold text-ink sm:text-5xl">
				Keranjang pesanan
			</h1>
		</header>

		{#if cart.empty}
			<!-- EMPTY STATE -->
			<div
				class="mt-8 rounded-[2rem] border border-ink/[0.08] bg-white px-6 py-12 text-center sm:px-12 sm:py-16"
			>
				<div
					class="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-brand-soft/80"
				>
					<span class="empty-cup block h-12 w-12" style:--cup={`url("${zcup}")`} aria-hidden="true"
					></span>
				</div>
				<h2 class="mt-5 font-editorial text-2xl font-extrabold text-ink sm:text-3xl">
					Keranjang masih kosong
				</h2>
				<p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted">
					Pilih jus segar dari menu dulu, lalu ambil cepat di outlet terdekat.
				</p>
				<div class="mt-7">
					<a
						href="/menu"
						class="tap-scale inline-flex min-h-12 items-center gap-2 rounded-full bg-brand px-8 py-3 text-sm font-bold text-white transition hover:bg-berry"
					>
						<span>Lihat menu</span>
						<svg
							class="h-4 w-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.5"
						>
							<path d="M5 12h14M12 5l7 7-7 7" />
						</svg>
					</a>
				</div>
			</div>
		{:else}
			<div class="mt-7 grid items-start gap-6 md:grid-cols-12 lg:gap-7">
				<!-- KIRI: outlet + daftar item (7 cols) -->
				<div class="space-y-4 md:col-span-7">
					<!-- OUTLET: tempat ambil, bisa diganti -->
					<button
						type="button"
						onclick={() => (selectorOpen = true)}
						aria-haspopup="dialog"
						class="tap-scale flex min-h-14 w-full items-center gap-3 rounded-2xl border border-ink/[0.09] bg-white px-4 py-3 text-left transition hover:border-ink/25"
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
								>{cartOutletName}{cartOutlet?.city ? `, ${cartOutlet.city}` : ''}</span
							>
						</span>
						<span class="shrink-0 rounded-full bg-ink px-3.5 py-1.5 text-xs font-bold text-white"
							>Ganti</span
						>
					</button>

					<!-- CART ITEMS LIST -->
					<div
						class="divide-y divide-ink/[0.07] rounded-[1.75rem] border border-ink/[0.08] bg-white"
					>
						{#each cart.lines as line (lineKey(line))}
							{@const flavour = flavourFor(line.menuItemId)}
							<div
								class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 p-4 sm:p-5 lg:flex-nowrap"
							>
								<div class="flex min-w-0 items-center gap-3.5">
									<div
										class="h-20 w-20 shrink-0 overflow-hidden rounded-2xl"
										style:background={`color-mix(in srgb, ${flavour.field}, white 48%)`}
									>
										<ProductThumb
											slug={line.menuItemId}
											imageSrc={posImagePath(
												cartOutlet &&
													liveMenu
														.catalogFor(cartOutlet.id)
														?.find((product) => product.id === line.posProductId)?.imageKey
											)}
											class="h-full w-full bg-transparent!"
										/>
									</div>

									<div class="min-w-0">
										<h3 class="font-editorial text-lg leading-tight font-bold text-ink sm:text-xl">
											{line.name}
										</h3>
										{#if optionSummary(line)}
											<p class="mt-0.5 text-xs text-muted">{optionSummary(line)}</p>
										{/if}
										{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
											<p class="mt-1 text-xs font-semibold text-muted tabular-nums">
												Rp{line.price.toLocaleString('id-ID')} / cup
											</p>
											{#if upsizeGain(line) > 0}
												<button
													type="button"
													onclick={() => upsize(lineKey(line), line.menuItemId)}
													class="tap-scale mt-2 inline-flex min-h-9 items-center rounded-full border border-berry/25 bg-brand-soft/60 px-3 text-xs font-bold text-berry tabular-nums transition hover:border-berry"
												>
													Jadikan Jumbo +{rupiah(upsizeGain(line))}
												</button>
											{/if}
										{/if}
									</div>
								</div>

								<div
									class="flex w-full items-center justify-between gap-4 lg:w-auto lg:justify-end lg:gap-5"
								>
									<!-- STEPPER -->
									<div class="flex items-center rounded-full border border-ink/[0.12] bg-cream p-1">
										<button
											type="button"
											onclick={() => dec(lineKey(line), line.menuItemId, line.qty)}
											class="tap-scale flex h-9 w-9 items-center justify-center rounded-full bg-white font-bold text-ink transition hover:bg-warm-bg"
											aria-label="Kurangi"
										>
											−
										</button>
										<span class="w-8 text-center text-xs font-extrabold text-ink tabular-nums"
											>{line.qty}</span
										>
										<button
											type="button"
											onclick={() => inc(lineKey(line), line.qty)}
											class="tap-scale flex h-9 w-9 items-center justify-center rounded-full bg-white font-bold text-ink transition hover:bg-warm-bg"
											aria-label="Tambah"
										>
											+
										</button>
									</div>

									<!-- LINE TOTAL -->
									{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
										<div class="min-w-20 text-right">
											<span class="text-sm font-extrabold text-ink tabular-nums sm:text-base">
												Rp{(line.price * line.qty).toLocaleString('id-ID')}
											</span>
										</div>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				</div>

				<!-- KANAN: RINGKASAN STICKY (5 cols) -->
				<aside class="md:sticky md:top-24 md:col-span-5">
					<div class="rounded-[1.75rem] border border-ink/[0.08] bg-white p-6 sm:p-7">
						<h2 class="font-editorial text-2xl font-extrabold text-ink">
							{gate.open ? 'Siap untuk pickup' : 'Pesan online belum aktif'}
						</h2>
						<p class="mt-1 text-sm text-muted">
							{#if gate.open}
								Ambil di outlet <strong class="text-ink">{cartOutletName}</strong>. Tanpa antre
								kasir.
							{:else}
								Outlet <strong class="text-ink">{cartOutletName}</strong>.
							{/if}
						</p>

						{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
							<div class="mt-5 border-t border-ink/[0.08] pt-5">
								<div class="flex items-baseline justify-between gap-3">
									<span class="text-sm font-semibold text-muted">Total ({cart.count} cup)</span>
									<span class="font-editorial text-3xl font-extrabold text-ink tabular-nums">
										Rp{cart.subtotal.toLocaleString('id-ID')}
									</span>
								</div>
								{#if gate.open}
									<p class="mt-1.5 text-xs text-muted">
										Pembayaran QRIS dilakukan di langkah berikutnya.
									</p>
								{/if}
							</div>
						{/if}

						{#if !gate.open}
							<p
								class="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-relaxed text-ink"
								role="status"
							>
								{gate.reason === 'outlet_closed'
									? `Outlet ${cartOutletName} belum menerima pesanan online. Pilih outlet lain di sebelah.`
									: 'Pesan online di outlet ini belum bisa dipakai sekarang. Coba lagi nanti.'}
							</p>
						{/if}

						<div class="mt-6 flex flex-col gap-2.5">
							{#if liveMenu.isLoading(cart.outletId)}
								<p role="status" class="text-sm text-muted">Memeriksa harga dan ketersediaan…</p>
							{:else if liveMenu.refreshFailedFor(cart.outletId)}
								<p role="status" class="text-sm text-muted">
									Harga terbaru belum bisa dimuat. Coba lagi sebentar.
								</p>
								<button
									type="button"
									class="tap-scale min-h-13 w-full rounded-full bg-brand px-7 text-sm font-bold text-white transition hover:bg-berry"
									onclick={() => liveMenu.ensure(cart.outletId, true)}>Periksa ulang menu</button
								>
							{:else if needsConfirmation && cartOutlet}
								<p role="status" class="text-sm text-muted">
									Harga atau ketersediaan produk berubah.
								</p>
								<button
									type="button"
									class="tap-scale min-h-13 w-full rounded-full bg-brand px-7 text-sm font-bold text-white transition hover:bg-berry"
									onclick={() => (pendingOutletId = cartOutlet?.id ?? null)}
									>Periksa perubahan</button
								>
							{:else if gate.open}
								<a
									href="/checkout"
									class="tap-scale flex min-h-13 w-full items-center justify-center gap-2 rounded-full bg-brand px-7 text-sm font-bold text-white transition hover:bg-berry sm:text-base"
								>
									<span>Lanjut ke data pickup</span>
									<svg
										class="h-4 w-4"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										stroke-width="2.5"
									>
										<path d="M5 12h14M12 5l7 7-7 7" />
									</svg>
								</a>
							{:else}
								<button
									type="button"
									disabled
									class="flex min-h-13 w-full cursor-not-allowed items-center justify-center rounded-full bg-ink/[0.08] px-7 text-sm font-bold text-ink/60"
								>
									Belum bisa dipesan online
								</button>
							{/if}
							<a
								href="/menu"
								class="tap-scale flex min-h-12 w-full items-center justify-center rounded-full border border-ink/15 bg-white px-6 text-sm font-bold text-ink transition hover:border-ink/35"
							>
								+ Tambah menu lain
							</a>
						</div>
					</div>
				</aside>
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

<style>
	.empty-cup {
		background: var(--color-brand);
		mask: var(--cup) center / contain no-repeat;
		-webkit-mask: var(--cup) center / contain no-repeat;
		rotate: -6deg;
	}
	@media (forced-colors: active) {
		.empty-cup {
			background: CanvasText;
		}
	}
</style>
