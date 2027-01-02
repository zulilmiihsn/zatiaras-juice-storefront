<script lang="ts">
	import { onMount } from 'svelte';
	import type { Outlet, OutletId } from '$lib/core/contracts';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OutletChoice from '$lib/components/OutletChoice.svelte';
	import type { GroupMenuSection } from './group-types';
	import './group-catalog-tools.css';

	interface Props {
		outlet: Outlet | undefined;
		outletId: OutletId | '';
		locked: boolean;
		search: string;
		sections: GroupMenuSection[];
		activeCategory: string;
		onpickoutlet: () => void;
		onfilter: () => void;
	}

	let {
		outlet,
		outletId,
		locked,
		search = $bindable(),
		sections,
		activeCategory = $bindable(),
		onpickoutlet,
		onfilter
	}: Props = $props();

	let toolsSentinel: HTMLDivElement | undefined = $state();
	let toolsStuck = $state(false);
	let categoryRow: HTMLDivElement | undefined = $state();

	$effect(() => {
		const row = categoryRow;
		const slug = activeCategory;
		const hasSelectedCategory = sections.some((section) => section.slug === slug);
		if (!row) return;
		if (!hasSelectedCategory) {
			row.scrollLeft = 0;
			return;
		}
		const selected = row.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
		if (selected)
			row.scrollLeft = selected.offsetLeft - (row.clientWidth - selected.offsetWidth) / 2;
	});

	onMount(() => {
		if (!toolsSentinel || !('IntersectionObserver' in window)) return;
		const stuckIO = new IntersectionObserver(
			([entry]) => {
				toolsStuck = !entry.isIntersecting && entry.boundingClientRect.top < 80;
			},
			{ threshold: 0, rootMargin: '-72px 0px 0px 0px' }
		);
		stuckIO.observe(toolsSentinel);
		return () => stuckIO.disconnect();
	});
</script>

<div bind:this={toolsSentinel} class="tools-sentinel" aria-hidden="true"></div>
<div class={['tools group-catalog-tools', { 'is-stuck': toolsStuck }]}>
	<div class={['search-row', { 'no-outlet': !outletId }]}>
		<h2 id="grp-menu" class="font-editorial font-bold">Pilih menu</h2>
		<div class="outlet" id="group-outlet">
			{#if outlet && locked}
				<strong>{outlet.name}, {outlet.city}</strong>
			{:else if outlet}
				<OutletChoice {outlet} onclick={onpickoutlet} />
			{:else}
				<button
					type="button"
					class="choose-outlet tap-scale"
					aria-haspopup="dialog"
					onclick={onpickoutlet}
				>
					Pilih outlet <ArrowIcon class="size-4" />
				</button>
			{/if}
		</div>
		{#if outletId}
			<label class="search">
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					aria-hidden="true"
				>
					<circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
				</svg>
				<input
					type="search"
					placeholder="Cari menu…"
					aria-label="Cari menu"
					bind:value={search}
					oninput={onfilter}
				/>
			</label>
		{/if}
	</div>
	{#if sections.length > 1}
		<div bind:this={categoryRow} class="categories" role="group" aria-label="Filter kategori">
			{#each [{ slug: '', name: 'Semua' }, ...sections] as entry (entry.slug)}
				<button
					type="button"
					class="tap-scale"
					aria-label={entry.name}
					aria-pressed={activeCategory === entry.slug}
					onclick={() => {
						activeCategory = entry.slug;
						onfilter();
					}}
				>
					{#if entry.slug === 'buah-sayur'}<span class="hidden sm:inline">Jus&nbsp;</span>Buah &
						Sayur{:else}{entry.name}{/if}
				</button>
			{/each}
		</div>
	{/if}
</div>

<style>
	.tools-sentinel {
		height: 0;
		pointer-events: none;
	}
</style>
