<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OutletMap from '$lib/components/OutletMap.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { CITIES, OUTLETS, getCity, getOutletsByCity, outletPath } from '$lib/core/outlets';
	import {
		nearestCityFromCoords,
		readRememberedOutlet,
		suggestFromCf
	} from '$lib/location/suggest';
	import { track } from '$lib/analytics/events';
	import OutletAccordionItem from './OutletAccordionItem.svelte';
	import './locations-base.css';
	import './locations-items.css';
	import './locations-motion.css';

	const title = 'Lokasi Outlet Zatiaras Juice | Samarinda · Berau · Balikpapan';
	const desc =
		'Cari alamat, jam buka, dan rute ke outlet Zatiaras Juice di Samarinda, Berau, dan Balikpapan.';

	let mounted = $state(false);
	let cityId = $state<string>(CITIES[0].id);
	let selectedId = $state('');
	let geoState = $state<'idle' | 'asking' | 'done' | 'denied' | 'outside'>('idle');
	let locationRequest = 0;
	const outlets = $derived(getOutletsByCity(cityId));
	const city = $derived(getCity(cityId));
	const selected = $derived(outlets.find((o) => o.id === selectedId) ?? outlets[0]);
	const mapPadding = { top: 86, bottom: 20, left: 24, right: 54 };

	onMount(() => {
		const { outlet } = readRememberedOutlet();
		const suggestion = suggestFromCf({
			city: page.data.cfCity ?? undefined,
			region: page.data.cfRegion ?? undefined
		});
		cityId = outlet?.cityId ?? suggestion?.city?.id ?? cityId;
		selectedId = outlet?.id ?? '';
		mounted = true;
		return () => {
			locationRequest++;
		};
	});

	// Browsing the map never changes the cart's pickup outlet.
	function chooseCity(id: string) {
		locationRequest++;
		geoState = 'idle';
		if (cityId === id) return;
		cityId = id;
		selectedId = '';
	}
	function chooseOutlet(id: string) {
		locationRequest++;
		geoState = 'idle';
		selectedId = id;
	}

	function useMyLocation(): void {
		if (!navigator.geolocation) {
			geoState = 'denied';
			return;
		}
		track('browser_location_requested', {});
		const request = ++locationRequest;
		geoState = 'asking';
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				track('browser_location_granted', {});
				// A later manual selection wins over an outstanding GPS request.
				if (request !== locationRequest) return;
				const found = nearestCityFromCoords(pos.coords.latitude, pos.coords.longitude);
				if (found) chooseCity(found.id);
				geoState = found ? 'done' : 'outside';
			},
			() => {
				track('browser_location_denied', {});
				if (request === locationRequest) geoState = 'denied';
			},
			{ timeout: 10000, maximumAge: 300000 }
		);
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Lokasi Outlet', url: canonical('/locations') }
		])
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/locations')} />
	{@html ldCrumb}
</svelte:head>

<div class="locations zj-locations page-wash outlet-wash mx-auto max-w-6xl px-4 sm:px-6">
	<div class="finder">
		<header class="locator-head">
			<h1 class="motion-heading font-editorial font-extrabold">
				<span>Temukan</span>
				<span class="text-brand">Zatiaras</span>
			</h1>
			<div class="locator-scene" aria-hidden="true">
				<img src="/images/outlet-finder/kiosk-3d.webp" alt="" />
			</div>
		</header>
		<div
			class="cities motion-arrive"
			style:--enter-delay="100ms"
			role="group"
			aria-label="Pilih kota"
			style:--count={CITIES.length}
			style:--index={CITIES.findIndex((c) => c.id === cityId)}
		>
			{#each CITIES as c (c.id)}
				<button
					type="button"
					aria-pressed={c.id === cityId}
					class="tap-scale"
					onclick={() => chooseCity(c.id)}>{c.name}</button
				>
			{/each}
		</div>

		<div class="directory">
			<p
				role="status"
				class:sr-only={geoState === 'idle' || geoState === 'asking' || geoState === 'done'}
			>
				{#if geoState === 'denied'}
					Lokasi tidak terbaca. Pilih kota di atas.
				{:else if geoState === 'outside'}
					Belum ada outlet di sekitar sini. Pilih kota di atas.
				{:else if geoState === 'done'}
					Kota terdekat: {city?.name}
				{/if}
			</p>
			{#key cityId}
				<div class="outlets">
					{#each outlets as outlet, index (outlet.id)}
						<OutletAccordionItem
							{outlet}
							{index}
							active={outlet.id === selected?.id}
							singleOutlet={outlets.length === 1}
							onchoose={() => chooseOutlet(outlet.id)}
						/>
					{/each}
				</div>
			{/key}
			<a class="city-link tap-scale" href={'/' + cityId}
				>Tentang {city?.name} <ArrowIcon class="size-3.5" /></a
			>
		</div>

		<figure
			class="map motion-arrive"
			style:--enter-delay="55ms"
			aria-label={'Peta outlet di ' + city?.name}
		>
			{#if mounted && city && selected}
				<OutletMap
					{cityId}
					cityName={city.name}
					{outlets}
					selectedOutletId={selected.id}
					onselect={chooseOutlet}
					cameraPadding={mapPadding}
				/>
				<button
					class="locate tap-scale"
					type="button"
					onclick={useMyLocation}
					disabled={geoState === 'asking'}
				>
					<svg
						width="17"
						height="17"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						aria-hidden="true"
					>
						<circle cx="12" cy="12" r="8" /><circle
							cx="12"
							cy="12"
							r="3"
							fill="currentColor"
							stroke="none"
						/><path d="M12 1v3M12 20v3M1 12h3m16 0h3" />
					</svg>
					{geoState === 'asking' ? 'Mencari…' : 'Gunakan lokasi saya'}
				</button>
			{/if}
		</figure>
	</div>
	<noscript>
		<ul class="mt-6 divide-y divide-line">
			{#each OUTLETS as outlet (outlet.id)}
				<li>
					<a class="block py-4 font-bold" href={outletPath(outlet)}>{outlet.city} · {outlet.name}</a
					>
				</li>
			{/each}
		</ul>
	</noscript>

	<a class="group-cta tap-scale" data-group-banner href="/group">
		<span class="font-editorial font-bold"
			>Pesan<br class="group-break" /> <span class="whitespace-nowrap">rame-rame?</span></span
		>
		<img src="/home/img/cup-mangga.webp" alt="" loading="lazy" />
		<img src="/home/img/cup-stroberi.webp" alt="" loading="lazy" />
		<ArrowIcon class="banner-arrow ml-auto size-6" />
	</a>
</div>
