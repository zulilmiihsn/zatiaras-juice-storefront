<script lang="ts">
	import './layout.css';
	import { afterNavigate, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { onMount, tick, untrack } from 'svelte';
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { getOutlet } from '$lib/core/outlets';
	import { locateCityQuietly, resolveSuggestedCityId } from '$lib/location/suggest';
	import MobileNav from '$lib/components/MobileNav.svelte';
	import LayoutHead from '$lib/components/layout/LayoutHead.svelte';
	import InternalHeader from '$lib/components/layout/InternalHeader.svelte';
	import SiteHeader from '$lib/components/layout/SiteHeader.svelte';
	import CartFlight from '$lib/components/layout/CartFlight.svelte';
	import MobileBottomCta from '$lib/components/layout/MobileBottomCta.svelte';
	import SiteFooter from '$lib/components/layout/SiteFooter.svelte';
	import {
		computeCartFlight,
		getLayoutRouteFlags,
		isBottomCtaBlocked,
		runViewTransition,
		scrollHomeToTop
	} from '$lib/components/layout/layout-transitions';

	let { children, data } = $props();

	// Sebelum halaman anak membaca outlet keranjang.
	untrack(() =>
		cart.suggestCity(resolveSuggestedCityId(page.url.searchParams, data.cfCity, data.cfRegion))
	);

	let menuOpen = $state(false);
	let collapse = $state(0);
	let compact = $state(false);
	let pastHero = $state(false);
	let bottomCtaBlocked = $state(true);
	let headerEl: HTMLElement | null = $state(null);
	let minimalHeaderHeight = $state<number>();
	let heroEl: HTMLElement | null = null;
	let cachedHeroH = 0;
	let heroRO: ResizeObserver | null = null;

	const flags = $derived(getLayoutRouteFlags(page.url.pathname, page.route.id));

	onNavigate(runViewTransition);

	$effect(() => {
		if (flags.warmCartMenu) void liveMenu.ensure(cart.outletId);
	});

	const cartLabel = $derived(cart.count > 0 ? `Keranjang, ${cart.count} item` : 'Keranjang');
	const cartBadge = $derived(cart.count > 99 ? '99+' : String(cart.count));
	let cartButton = $state<HTMLAnchorElement>();
	let flight = $state.raw<{ slug: string; path: string }>();
	const flightMs = 650;

	$effect.pre(() => {
		const added = cart.lastAddition;
		if (!added) return;
		flight = undefined;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const button = untrack(() => cartButton);
		if (!button) return;
		const result = computeCartFlight(
			button,
			untrack(() => headerEl),
			added.slug,
			flightMs
		);
		flight = result.flight;
		return () => result.pulse?.cancel();
	});

	const showBottomCta = $derived(!menuOpen && flags.isHome && !bottomCtaBlocked);
	const cartOutletName = $derived(getOutlet(cart.outletId)?.name ?? cart.outletId);

	function cacheHeroTarget(): void {
		heroRO?.disconnect();
		heroRO = null;
		heroEl =
			flags.isHome && typeof document !== 'undefined' ? document.getElementById('atas') : null;
		cachedHeroH = heroEl?.offsetHeight || (typeof window !== 'undefined' ? window.innerHeight : 0);
		if (heroEl && typeof ResizeObserver !== 'undefined') {
			heroRO = new ResizeObserver(() => {
				cachedHeroH = heroEl?.offsetHeight || window.innerHeight;
			});
			heroRO.observe(heroEl);
		}
	}

	function updateHeaderSurface(): void {
		const y = window.scrollY;
		compact = y > 8;
		if (!flags.isHome) {
			collapse = 0;
			pastHero = true;
			return;
		}
		const heroH = cachedHeroH || window.innerHeight;
		const enterSolid = Math.max(220, Math.round(heroH * 0.48));
		const leaveSolid = Math.max(180, enterSolid - 24);
		pastHero = pastHero ? y >= leaveSolid : y >= enterSolid;
		const nextCollapse = Math.min(1, Math.max(0, (y - 18) / (enterSolid - 18)));
		if (nextCollapse === 0 || nextCollapse === 1 || Math.abs(nextCollapse - collapse) >= 0.012) {
			collapse = nextCollapse;
		}
	}

	onMount(() => {
		try {
			localStorage.removeItem('z-analytics'); // sisa pencatatan lama yang sudah dihapus
		} catch {
			// Penyimpanan diblokir browser: tidak ada yang perlu dibersihkan.
		}
		// GPS lebih tepat daripada IP, yang sering membaca Samarinda sebagai Balikpapan.
		if (!cart.outletChosen) {
			void locateCityQuietly().then((city) => cart.suggestCity(city?.id ?? null));
		}
		cacheHeroTarget();
		bottomCtaBlocked = isBottomCtaBlocked(flags.isHome, cachedHeroH);
		let raf = 0;
		const mobileMq = typeof matchMedia !== 'undefined' ? matchMedia('(max-width: 767px)') : null;
		const onScroll = () => {
			const yNow = window.scrollY;
			if (!flags.isHome && !mobileMq?.matches) {
				const nextCompact = yNow > 8;
				if (nextCompact === compact) return;
			} else if (!mobileMq?.matches && flags.isHome && pastHero && collapse === 1 && compact) {
				const heroH = cachedHeroH || window.innerHeight;
				const settledY = Math.max(220, Math.round(heroH * 0.48)) + 32;
				if (yNow > settledY) return;
			}
			if (raf) return;
			raf = requestAnimationFrame(() => {
				raf = 0;
				updateHeaderSurface();
				if (mobileMq?.matches) bottomCtaBlocked = isBottomCtaBlocked(flags.isHome, cachedHeroH);
			});
		};
		window.addEventListener('scroll', onScroll, { passive: true });
		window.addEventListener('resize', onScroll, { passive: true });
		onScroll();
		return () => {
			window.removeEventListener('scroll', onScroll);
			window.removeEventListener('resize', onScroll);
			cancelAnimationFrame(raf);
			heroRO?.disconnect();
		};
	});

	afterNavigate(() => {
		flight = undefined;
		menuOpen = false;
		collapse = 0;
		tick().then(() => {
			cacheHeroTarget();
			updateHeaderSurface();
			bottomCtaBlocked = isBottomCtaBlocked(flags.isHome, cachedHeroH);
		});
	});
</script>

<LayoutHead showSocialMeta={!flags.isInternal && !flags.isKiosk} />

<div
	class="isolate flex min-h-[100dvh] flex-col bg-cream text-ink antialiased selection:bg-brand selection:text-white"
>
	<a
		href="#konten"
		class="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[60] focus:rounded-full focus:bg-ink focus:px-5 focus:py-2.5 focus:text-sm focus:font-bold focus:text-white"
		>Lewati ke konten</a
	>

	{#if flags.isInternal || flags.isKiosk || flags.minimal}
		<InternalHeader
			mode={flags.isInternal ? 'internal' : flags.isKiosk ? 'kiosk' : 'minimal'}
			pathname={page.url.pathname}
			bind:minimalHeaderHeight
		/>
	{:else}
		<SiteHeader
			isHome={flags.isHome}
			overHero={flags.overHero}
			{compact}
			{pastHero}
			{collapse}
			showNavCta={flags.showNavCta}
			outletActive={flags.outletActive}
			pathname={page.url.pathname}
			cartCount={cart.count}
			{cartLabel}
			{cartBadge}
			bind:menuOpen
			bind:headerEl
			bind:cartButton
			onbrandclick={(e) => scrollHomeToTop(e, flags.isHome)}
		/>
	{/if}

	<CartFlight {flight} durationMs={flightMs} ondone={() => (flight = undefined)} />

	<main
		id="konten"
		class="flex-1"
		style:--mobile-nav-offset="calc(60px + env(safe-area-inset-top, 0px))"
		style:--order-header-height={flags.isOrder && minimalHeaderHeight
			? `${minimalHeaderHeight}px`
			: undefined}
	>
		{@render children()}
	</main>

	{#if !flags.minimal && !flags.isInternal}
		<MobileBottomCta
			shown={showBottomCta}
			cartCount={cart.count}
			{cartBadge}
			{cartOutletName}
			cartSubtotal={cart.subtotal}
			verifiedPrice={MENU_VERIFIED && liveMenu.verified(cart.outletId)}
		/>
	{/if}

	{#if !flags.isInternal && !flags.minimal && !flags.isHome}
		<MobileNav open={menuOpen} onclose={() => (menuOpen = false)} />
	{/if}

	{#if flags.showPublicFooter}
		<SiteFooter browsing={flags.browsing} />
	{/if}
</div>

<style>
	:global(::view-transition-group(outlet-photo)),
	:global(::view-transition-group(group-banner)),
	:global(::view-transition-group(order-summary)),
	:global(::view-transition-group(selected-drink)) {
		animation-duration: 0.26s;
		animation-timing-function: cubic-bezier(0.22, 1, 0.36, 1);
	}
</style>
