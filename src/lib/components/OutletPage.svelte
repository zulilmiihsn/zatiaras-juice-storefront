<script lang="ts">
	// Isi halaman satu outlet: kepala berwarna kota, lalu alamat, jam buka, dan cara ambil.
	// Data dari $lib/core/outlets; yang belum terverifikasi (VERIFY_*) tidak ditampilkan sebagai fakta.
	import type { Outlet } from '$lib/core/contracts';
	import {
		canAcceptWebOrders,
		formatOutletHours,
		getCity,
		getOutletsByCity
	} from '$lib/core/outlets';
	import PageHead from './PageHead.svelte';

	let { outlet, onOrder }: { outlet: Outlet; onOrder: () => void } = $props();

	const TINT = { samarinda: 'mango', berau: 'avocado', balikpapan: 'choco' } as const;
	const CUPS = {
		samarinda: ['mango', 'avocado'],
		berau: ['avocado', 'avocado-chocolate'],
		balikpapan: ['avocado-chocolate', 'mango']
	} as const;

	const cityId = $derived(outlet.cityId as keyof typeof TINT);
	const city = $derived(getCity(outlet.cityId));
	const online = $derived(canAcceptWebOrders(outlet));
	const hoursKnown = $derived(!outlet.hours.startsWith('VERIFY'));
	const addressKnown = $derived(!outlet.address.startsWith('VERIFY'));
	const phoneKnown = $derived(Boolean(outlet.phone && !outlet.phone.startsWith('VERIFY')));
	// Outlet lain di kota yang sama yang bisa dipesan online, untuk outlet yang belum bisa.
	const sibling = $derived(
		getOutletsByCity(outlet.cityId).find((o) => o.id !== outlet.id && canAcceptWebOrders(o))
	);
	const mapsUrl = $derived(
		outlet.mapsUrl ??
			(outlet.coordinates?.verified
				? `https://www.google.com/maps/search/?api=1&query=${outlet.coordinates.latitude},${outlet.coordinates.longitude}`
				: addressKnown
					? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`Zatiaras Juice ${outlet.address}`)}`
					: undefined)
	);
</script>

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<nav
			class="mb-3 flex flex-wrap items-center gap-2 text-sm font-semibold text-neutral-600"
			aria-label="Breadcrumb"
		>
			<a href="/locations" class="hover:text-brand">Outlet</a>
			<span class="text-neutral-400" aria-hidden="true">/</span>
			<a href="/{outlet.cityId}" class="hover:text-brand">{city?.name ?? outlet.city}</a>
			<span class="text-neutral-400" aria-hidden="true">/</span>
			<span class="font-bold text-ink" aria-current="page">{outlet.name}</span>
		</nav>

		<PageHead
			title="Outlet {outlet.name}"
			intro="{outlet.city}, Kalimantan Timur"
			tint={TINT[cityId] ?? 'berry'}
			cups={[...(CUPS[cityId] ?? ['mango'])]}
		>
			{#snippet top()}
				<span
					class="inline-flex items-center gap-1.5 rounded-full bg-cream px-3.5 py-1.5 text-sm font-bold {online
						? 'text-emerald-700'
						: 'text-amber-800'}"
				>
					<span
						class="h-2 w-2 rounded-full {online ? 'bg-emerald-500' : 'bg-amber-500'}"
						aria-hidden="true"
					></span>
					{online ? 'Bisa pesan online' : 'Pesan langsung di outlet'}
				</span>
			{/snippet}
			{#if online}
				<button
					type="button"
					onclick={onOrder}
					class="tap-scale inline-flex min-h-13 items-center rounded-full bg-brand px-7 text-base font-extrabold text-white transition hover:bg-brand-dark"
				>
					Pesan di sini →
				</button>
			{:else if sibling}
				<a
					href="/menu?outlet={sibling.id}"
					class="tap-scale inline-flex min-h-13 items-center rounded-full bg-brand px-7 text-base font-extrabold text-white transition hover:bg-brand-dark"
				>
					Pesan online di {sibling.name} →
				</a>
			{/if}
			{#if mapsUrl}
				<a
					href={mapsUrl}
					target="_blank"
					rel="noopener noreferrer"
					class="tap-scale inline-flex min-h-13 items-center rounded-full bg-cream px-6 text-base font-bold text-ink hover:bg-white"
				>
					Petunjuk arah
				</a>
			{/if}
		</PageHead>

		<div class="mt-5 grid gap-4 sm:grid-cols-2 sm:gap-5">
			<section class="rounded-[2rem] bg-white p-6 shadow-xs sm:p-8" aria-labelledby="jam">
				<h2 id="jam" class="text-sm font-bold text-neutral-600">Jam buka</h2>
				<p class="mt-2 font-display text-3xl leading-tight font-extrabold text-ink">
					{hoursKnown ? formatOutletHours(outlet.hours) : 'Menyusul'}
				</p>
				{#if !hoursKnown}
					<p class="mt-2 text-base text-neutral-700">Jam buka akan kami tambahkan setelah pasti.</p>
				{/if}
			</section>

			<section class="rounded-[2rem] bg-white p-6 shadow-xs sm:p-8" aria-labelledby="alamat">
				<h2 id="alamat" class="text-sm font-bold text-neutral-600">Alamat</h2>
				<p class="mt-2 text-lg leading-snug font-semibold text-ink">
					{addressKnown ? outlet.address : 'Alamat lengkap menyusul.'}
				</p>
				<div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
					{#if mapsUrl}
						<a
							href={mapsUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="inline-flex min-h-11 items-center text-base font-bold text-brand-dark hover:text-brand"
						>
							Buka di Google Maps →
						</a>
					{/if}
					{#if phoneKnown && outlet.phone}
						<a
							href={`tel:${outlet.phone.replace(/[^\d+]/g, '')}`}
							class="inline-flex min-h-11 items-center text-base font-bold text-ink hover:text-brand"
						>
							{outlet.phone}
						</a>
					{/if}
				</div>
			</section>

			<section
				class="relative isolate overflow-hidden rounded-[2rem] bg-brand p-6 text-white sm:col-span-2 sm:p-8"
				aria-labelledby="cara"
			>
				<h2 id="cara" class="font-display text-3xl leading-none font-extrabold">
					{online ? 'Cara pesan di sini' : 'Cara pesan'}
				</h2>
				{#if online}
					<ol class="mt-5 grid gap-3 text-base sm:grid-cols-3">
						{#each ['Pilih menu dan jam datang', 'Bayar pakai QRIS', 'Ambil di kasir, sebut nomor antrean'] as step, n (step)}
							<li class="flex items-center gap-3 rounded-2xl bg-white/15 p-3.5">
								<span
									class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cream text-sm font-extrabold text-brand-dark"
									>{n + 1}</span
								>
								{step}
							</li>
						{/each}
					</ol>
				{:else}
					<p class="mt-3 max-w-xl text-base text-white/90">
						Outlet ini belum menerima pesanan online. Datang dan pesan langsung di kasir{sibling
							? `, atau pesan online di outlet ${sibling.name}`
							: ''}.
					</p>
				{/if}
			</section>
		</div>

		<div class="mt-8 text-center">
			<a
				href={outlet.cityId ? `/${outlet.cityId}` : '/locations'}
				class="inline-flex min-h-11 items-center text-base font-bold text-brand-dark hover:text-brand"
			>
				Lihat outlet lain di {city?.name ?? outlet.city} →
			</a>
		</div>
	</div>
</div>
