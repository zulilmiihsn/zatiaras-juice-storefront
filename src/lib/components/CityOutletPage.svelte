<script lang="ts">
	import type { City, OutletId } from '$lib/core/contracts';
	import { getCity, getOutletsByCity } from '$lib/core/outlets';
	import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
	import { outletMapPoint } from '$lib/location/map';
	import ArrowIcon from './ArrowIcon.svelte';
	import JuiceStillLife from './JuiceStillLife.svelte';
	import OutletCard from './OutletCard.svelte';
	import OutletMap from './OutletMap.svelte';

	let {
		cityId,
		fruit,
		menuDescription
	}: {
		cityId: Lowercase<City>;
		fruit: 'mangga' | 'alpukat' | 'stroberi';
		menuDescription: string;
	} = $props();
	const name = $derived(getCity(cityId)?.name ?? cityId);
	const outlets = $derived(getOutletsByCity(cityId));
	const mapped = $derived(outlets.filter((outlet) => outletMapPoint(outlet)));
	let selectedId = $derived<string>(mapped.length === 1 ? mapped[0].id : '');
	let mapPanel = $state<HTMLElement>();
	const mapPadding = { top: 90, bottom: 20, left: 24, right: 58 };

	function showOnMap(id: OutletId) {
		selectedId = id === selectedId ? '' : id;
		mapPanel?.scrollIntoView({ block: 'nearest' });
	}
</script>

<div class="city-page page-wash outlet-wash">
	<a class="back tap-scale" href="/locations">
		<ArrowIcon class="size-4 rotate-180" />
		Semua outlet
	</a>

	<header class="city-hero scene-host">
		{#key cityId}
			<h1 class="motion-title font-editorial">{name}</h1>
		{/key}
		<div class="art"><JuiceStillLife lead={fruit} /></div>
	</header>
	<div class="directory">
		<section aria-label={'Outlet di ' + name}>
			<p class="text-sm text-muted">
				{menuDescription}
			</p>
			<nav class="flex flex-wrap gap-x-4 text-sm font-bold" aria-label={`Pilihan menu di ${name}`}>
				{#each MENU_GUIDES as guide (guide.slug)}
					{const branch = $derived(outlets.find((outlet) => guide.selections[outlet.id]))}
					{#if branch}
						<a
							class="tap-scale inline-flex min-h-11 items-center underline underline-offset-4"
							href={`${guidePath(guide)}#${branch.id}`}
						>
							{guide.name}
						</a>
					{/if}
				{/each}
				<a class="tap-scale inline-flex min-h-11 items-center" href="/menu">Semua menu</a>
			</nav>
			{#each outlets as outlet (outlet.id)}
				<OutletCard
					{outlet}
					selected={outlet.id === selectedId}
					onlocate={mapped.length > 1 ? showOnMap : undefined}
				/>
			{:else}
				<p class="text-center">Belum ada outlet di kota ini.</p>
			{/each}
		</section>
		{#if mapped.length}
			<figure class="city-map" bind:this={mapPanel} aria-label={'Peta outlet di ' + name}>
				<OutletMap
					{cityId}
					cityName={name}
					outlets={mapped}
					selectedOutletId={selectedId}
					onselect={(id) => (selectedId = id)}
					onoverview={() => (selectedId = '')}
					cameraPadding={mapPadding}
				/>
			</figure>
		{/if}
	</div>
</div>

<style>
	.city-page {
		max-width: 72rem;
		margin-inline: auto;
		padding: 0.75rem clamp(1rem, 3vw, 1.5rem) clamp(1.25rem, 4vw, 2.75rem);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		margin-bottom: 0.5rem;
		color: var(--color-ink);
		font-size: 0.875rem;
		font-weight: 750;
		border-radius: 0.375rem;
	}
	.city-hero {
		position: relative;
		isolation: isolate;
		display: flex;
		align-items: center;
		min-height: clamp(7.25rem, 19vw, 15.75rem);
		margin-block: clamp(0.5rem, 1.7vw, 1rem) clamp(1.25rem, 3.5vw, 2.8rem);
		border-radius: clamp(1.25rem, 3vw, 2.5rem);
		padding: 1rem clamp(1rem, 4vw, 3rem);
		background: radial-gradient(ellipse at 88% 45%, #ff65ac, transparent 52%), var(--color-brand);
	}
	.city-hero h1 {
		position: relative;
		z-index: 1;
		color: white;
		font-size: clamp(1.9rem, 9.2vw, 6.5rem);
		font-weight: 800;
		letter-spacing: -0.035em;
		line-height: 1;
	}
	@media (max-width: 639px) {
		.city-hero {
			overflow: hidden;
		}
		.city-hero h1 {
			font-size: clamp(1.85rem, 8.2vw, 2.3rem);
			max-width: 62%;
		}
		.art {
			width: 38%;
			right: -1%;
		}
	}
	.art {
		position: absolute;
		right: 0;
		top: -12%;
		width: 40%;
		height: 124%;
		--scene-light: rgb(255 208 222 / 55%);
	}
	.directory {
		display: grid;
		gap: 0.75rem;
	}
	.city-map {
		position: relative;
		isolation: isolate;
		overflow: hidden;
		border-radius: clamp(1.25rem, 3vw, 2rem);
		min-height: clamp(18.25rem, 35dvh, 23rem);
		scroll-margin-top: 5.5rem;
	}
	@media (scripting: none) {
		.city-map {
			display: none;
		}
	}
	@media (hover: hover) {
		.back:hover {
			color: var(--color-brand-dark);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.back :global(svg) {
			transition: translate 0.32s cubic-bezier(0.22, 1, 0.36, 1);
		}
		.back:focus-visible :global(svg) {
			translate: -4px;
		}
	}
	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.back:hover :global(svg) {
			translate: -4px;
		}
	}
</style>
