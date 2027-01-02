<script lang="ts">
	import { onMount } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	// Isi halaman satu outlet: kepala berwarna kota, lalu alamat, jam buka, dan cara ambil.
	// Data dari $lib/core/outlets; yang belum terverifikasi (VERIFY_*) tidak ditampilkan sebagai fakta.
	import type { Outlet } from '$lib/core/contracts';
	import {
		canAcceptWebOrders,
		formatOutletHours,
		getCity,
		getOutletsByCity,
		outletPath
	} from '$lib/core/outlets';
	import { directionsUrl, outletMapPoint } from '$lib/location/map';
	import { breadcrumbJsonLd, canonical, jsonLdTag, localBusinessJsonLd, SITE_NAME } from '$lib/seo';
	import ArrowIcon from './ArrowIcon.svelte';
	import OutletPhoto from './OutletPhoto.svelte';
	import OutletMap from './OutletMap.svelte';
	import { preloadMapLibre } from './outlet-map/map-engine';
	import OutletFacts from './outlet-page/OutletFacts.svelte';
	import './outlet-page/outlet-page-base.css';
	import './outlet-page/outlet-page-motion.css';

	let { outlet, onorder }: { outlet: Outlet; onorder: () => void } = $props();

	const city = $derived(getCity(outlet.cityId)?.name ?? outlet.city);
	const online = $derived(canAcceptWebOrders(outlet));
	const hours = $derived(formatOutletHours(outlet.hours));
	const address = $derived(outlet.address.startsWith('VERIFY') ? '' : outlet.address);
	const phone = $derived(outlet.phone?.startsWith('VERIFY') ? undefined : outlet.phone);
	const url = $derived(canonical(outletPath(outlet)));
	const title = $derived(`${SITE_NAME} ${outlet.name}, ${city} | Lokasi & Jam Buka`);
	const description = $derived(
		[
			`Temukan ${SITE_NAME} ${outlet.name} di ${city}.`,
			outlet.verified && !outlet.hours.startsWith('VERIFY') ? `${hours} WITA.` : '',
			online ? 'Lihat menu dan pesan untuk diambil di outlet.' : 'Lihat petunjuk arah dan kontak.'
		]
			.filter(Boolean)
			.join(' ')
	);
	const ldBusiness = $derived(outlet.verified ? jsonLdTag(localBusinessJsonLd(outlet)) : '');
	const ldCrumb = $derived(
		jsonLdTag(
			breadcrumbJsonLd([
				{ name: 'Beranda', url: canonical('/') },
				{ name: 'Outlet', url: canonical('/locations') },
				{ name: city, url: canonical(`/${outlet.cityId}`) },
				{ name: outlet.name, url }
			])
		)
	);
	// Outlet lain di kota yang sama yang bisa dipesan online, untuk outlet yang belum bisa.
	const sibling = $derived(
		getOutletsByCity(outlet.cityId).find((o) => o.id !== outlet.id && canAcceptWebOrders(o))
	);
	const point = $derived(outletMapPoint(outlet));
	const mapsUrl = $derived(
		outlet.mapsUrl ??
			(point
				? directionsUrl(point)
				: address
					? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent('Zatiaras Juice ' + address)}`
					: undefined)
	);
	let switchButton = $state<HTMLButtonElement>();
	function revealMap(node: HTMLElement) {
		const x = switchButton ? switchButton.offsetLeft + switchButton.offsetWidth / 2 : 0;
		const y = switchButton ? switchButton.offsetTop + switchButton.offsetHeight / 2 : 0;
		const radius = Math.hypot(node.clientWidth, node.clientHeight);

		return {
			duration: prefersReducedMotion.current ? 0 : 540,
			easing: cubicInOut,
			css: (t: number) => `clip-path:circle(${t * radius}px at ${x}px ${y}px)`
		};
	}

	let showingMap = $state(false);
	let route = $state<HTMLAnchorElement>();
	let interactive = $state(false);
	onMount(() => {
		interactive = true;
		// Setelah halaman santai, kecuali pengunjung menghemat data.
		const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
		if (!point || connection?.saveData) return;
		// Safari belum punya requestIdleCallback.
		const timer = setTimeout(() => void preloadMapLibre(), 2000);
		return () => clearTimeout(timer);
	});
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<link rel="preconnect" href="https://tiles.openfreemap.org" crossorigin="anonymous" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldBusiness}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<div class="branch zj-outlet-page page-wash outlet-wash mx-auto max-w-6xl px-4 sm:px-6">
	<nav aria-label="Navigasi outlet">
		<a class="tap-scale" href="/locations"><ArrowIcon class="size-4 rotate-180" /> Semua outlet</a>
		<span aria-hidden="true">/</span>
		<a href={`/${outlet.cityId}`}>{city}</a>
	</nav>
	<article class="place">
		<h1 class={['motion-heading font-editorial', { long: outlet.name.length > 14 }]}>
			<span>
				{outlet.name.replace(/ (\d+)(?= \()/, '\u00a0$1')}<span aria-hidden="true">.</span>
			</span>
		</h1>
		<div class="media">
			{#if point}
				<button
					type="button"
					class="switch tap-scale"
					bind:this={switchButton}
					aria-controls="outlet-scene"
					disabled={!interactive}
					onclick={() => (showingMap = !showingMap)}
				>
					{#key showingMap}
						<svg viewBox="0 0 24 24" aria-hidden="true">
							{#if showingMap}
								<rect x="3" y="4" width="18" height="16" rx="3" /><circle
									cx="9"
									cy="10"
									r="2"
								/><path d="m4 18 5-4 3 2 5-5 4 4" />
							{:else}
								<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Zm6-3v15m6-12v15" />
							{/if}
						</svg>
					{/key}
					{showingMap ? 'Kembali' : 'Lihat peta'}
				</button>
			{/if}
			<div id="outlet-scene">
				<div inert={showingMap}><OutletPhoto {outlet} /></div>
				{#if point && showingMap}
					<div class="map" transition:revealMap>
						<OutletMap
							cityId={outlet.cityId}
							cityName={city}
							outlets={[outlet]}
							selectedOutletId={outlet.id}
							cameraPadding={{ top: 124, bottom: 12, left: 22, right: 48 }}
							onselect={() => route?.focus()}
						/>
					</div>
				{/if}
			</div>
		</div>
		<OutletFacts
			{hours}
			hoursUnverified={outlet.hours.startsWith('VERIFY')}
			{address}
			{phone}
			grabFoodUrl={outlet.grabFoodUrl}
			{online}
			{interactive}
			{mapsUrl}
			bind:route
			{onorder}
		/>
	</article>
	{#if online}
		<section class="pickup" aria-label="Cara pesan di sini">
			<ol>
				{#each ['Pilih menu dan jam ambil', 'Bayar lewat QRIS', 'Sebut nomor antrean di kasir'] as step, i (step)}
					<li class="motion-scroll"><span aria-hidden="true">{i + 1}</span>{step}</li>
				{/each}
			</ol>
		</section>
	{:else if sibling}
		<a class="pickup other tap-scale" href={'/menu?outlet=' + encodeURIComponent(sibling.id)}>
			<span>Pesan online di {sibling.name}</span><ArrowIcon class="size-5" />
		</a>
	{/if}
</div>
