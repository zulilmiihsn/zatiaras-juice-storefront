<script lang="ts">
	import type { Outlet } from '$lib/core/contracts';
	import OutletMap from '../OutletMap.svelte';

	let {
		mounted,
		cityId,
		cityName,
		outlets,
		selected,
		selectedHasAddress,
		cameraPadding,
		onselect
	}: {
		mounted: boolean;
		cityId: string;
		cityName: string;
		outlets: Outlet[];
		selected?: Outlet;
		selectedHasAddress: boolean;
		cameraPadding: { top: number; bottom: number; left: number; right: number };
		onselect: (id: string) => void;
	} = $props();
</script>

<figure class="map-card" aria-label={`Peta outlet Zatiaras di ${cityName}`}>
	<div class="map-frame">
		{#if mounted}
			<OutletMap
				{cityId}
				{cityName}
				{outlets}
				selectedOutletId={selected?.id ?? ''}
				{onselect}
				{cameraPadding}
			/>
		{:else}
			<p class="map-static">Alamat dan jam buka tetap bisa dicek dari daftar outlet.</p>
		{/if}
	</div>
	{#if selected && selectedHasAddress}
		{#key selected.id}
			<div class="map-sheet" data-selected-sheet={selected.id}>
				<p class="sheet-address">
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0Z" /><circle
							cx="12"
							cy="10"
							r="2.5"
						/>
					</svg>
					<span>{selected.address}</span>
				</p>
			</div>
		{/key}
	{/if}
</figure>
