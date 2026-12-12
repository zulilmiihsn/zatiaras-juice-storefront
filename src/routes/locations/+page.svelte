<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import OutletCard from '$lib/components/OutletCard.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { CITIES, OUTLETS, getCity } from '$lib/core/outlets';
	import { nearestCityFromCoords } from '$lib/location/suggest';
	import { track } from '$lib/analytics/events';

	const title = 'Lokasi Outlet Zatiaras Juice | Samarinda · Berau · Balikpapan';
	const desc =
		'Empat outlet resmi Zatiaras Juice: Juanda + Wahid Hasyim 1 (Samarinda), Merah Delima (Berau), Kutilang (Balikpapan). Pesan online pickup mandiri.';

	let geoState = $state<'idle' | 'asking' | 'done' | 'denied'>('idle');
	let geoCityId = $state<string | null>(null);

	function useMyLocation(): void {
		if (!('geolocation' in navigator)) {
			geoState = 'denied';
			return;
		}
		track('browser_location_requested', {});
		geoState = 'asking';
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				track('browser_location_granted', {});
				const found = nearestCityFromCoords(pos.coords.latitude, pos.coords.longitude);
				geoCityId = found?.id ?? null;
				geoState = 'done';
			},
			() => {
				track('browser_location_denied', {});
				geoState = 'denied';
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

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Temukan Zatiaras"
			intro="Empat outlet di tiga kota. Pilih yang paling dekat, pesan, lalu ambil di sana."
			tint="avocado"
			cups={['avocado-chocolate', 'mango']}
		>
			<div class="flex flex-col items-center gap-2">
				<button
					type="button"
					onclick={useMyLocation}
					disabled={geoState === 'asking'}
					class="tap-scale inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-6 text-sm font-bold text-white hover:bg-brand disabled:opacity-60"
				>
					{geoState === 'asking' ? 'Mencari lokasimu…' : 'Cari outlet terdekat'}
				</button>
				{#if geoState === 'done'}
					<p class="text-sm text-ink" role="status">
						{#if geoCityId && getCity(geoCityId)}
							Kota terdekat: <a href="/{geoCityId}" class="font-bold text-brand hover:underline"
								>{getCity(geoCityId)?.name}</a
							>. Pilih outletnya di bawah.
						{:else}
							Belum ada outlet di dekatmu. Pilih outlet di bawah.
						{/if}
					</p>
				{:else if geoState === 'denied'}
					<p class="text-sm text-ink" role="status">
						Lokasimu tidak bisa dibaca. Pilih outlet di bawah saja.
					</p>
				{/if}
			</div>
		</PageHead>
	</div>
	<div class="mx-auto mt-10 max-w-5xl px-4 sm:mt-12 sm:px-6">
		{#each CITIES as c, ci (c.id)}
			<section aria-labelledby="kota-{c.id}" class={ci === 0 ? '' : 'mt-12'}>
				<div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
					<h2 id="kota-{c.id}" class="font-display text-3xl font-extrabold text-ink sm:text-4xl">
						{c.name}
					</h2>
					<a
						href="/{c.id}"
						class="inline-flex min-h-11 items-center text-sm font-bold text-brand-dark hover:text-brand"
					>
						Semua tentang {c.name} →
					</a>
				</div>
				<div class="mt-4 grid gap-4 sm:gap-5 md:grid-cols-2">
					{#each OUTLETS.filter((o) => o.cityId === c.id) as o (o.id)}
						<OutletCard outlet={o} source="locations" />
					{/each}
				</div>
			</section>
		{/each}

		<a
			href="/group"
			class="group-cta tap-scale relative mt-14 flex flex-col items-center gap-2 overflow-hidden rounded-[2.5rem] bg-brand px-6 pt-8 pb-40 text-center text-white sm:items-start sm:px-10 sm:py-10 sm:pr-72 sm:text-left"
		>
			<span class="font-display text-3xl leading-none font-extrabold sm:text-4xl"
				>Pesan rame-rame?</span
			>
			<span class="max-w-sm text-base text-white/90"
				>Buat acara atau kantor, outlet bantu siapkan pesanan dalam jumlah banyak.</span
			>
			<span
				class="mt-3 inline-flex min-h-12 items-center rounded-full bg-cream px-6 text-base font-extrabold text-brand-dark"
				>Mulai pesan →</span
			>
			<img
				src="/images/assortment/avocado-480.webp"
				alt=""
				class="pointer-events-none absolute -bottom-6 left-1/2 h-40 w-auto -translate-x-[95%] -rotate-6 drop-shadow-xl sm:right-36 sm:left-auto sm:h-52 sm:translate-x-0"
			/>
			<img
				src="/images/assortment/mango-480.webp"
				alt=""
				class="pointer-events-none absolute -bottom-6 left-1/2 h-40 w-auto -translate-x-[5%] rotate-6 drop-shadow-xl sm:right-4 sm:left-auto sm:h-52 sm:translate-x-0"
			/>
		</a>
	</div>
</div>
