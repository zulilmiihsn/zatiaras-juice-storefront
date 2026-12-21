<script lang="ts">
	import cup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import type { Outlet } from '$lib/core/contracts';
	import { canAcceptWebOrders, formatOutletHours, outletPath } from '$lib/core/outlets';
	import { outletMapPoint } from '$lib/location/map';
	import { track } from '$lib/analytics/events';
	import ArrowIcon from '../ArrowIcon.svelte';

	let {
		outlet,
		selected,
		onchoose
	}: {
		outlet: Outlet;
		selected: boolean;
		onchoose: (id: string) => void;
	} = $props();

	const point = $derived(outletMapPoint(outlet));
	const online = $derived(canAcceptWebOrders(outlet));
	const hasAddress = $derived(outlet.verified && !outlet.address.startsWith('VERIFY'));
</script>

<article class="card" class:chosen={selected} class:offline={!online} data-outlet={outlet.id}>
	<label class="card-choice">
		<input
			class="sr-only"
			type="radio"
			name="finder-outlet"
			value={outlet.id}
			aria-label={`Pilih outlet ${outlet.name}`}
			checked={selected}
			onchange={() => onchoose(outlet.id)}
		/>
		<span class="card-copy">
			<strong class="outlet-name">{outlet.name}</strong>
			<span class="card-sub">
				<svg
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="1.9"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"><circle cx="10" cy="10" r="7.5" /><path d="M10 6v4.2l2.6 1.5" /></svg
				>
				<span>{formatOutletHours(outlet.hours)}</span>
			</span>
			{#if hasAddress}
				<span class="card-address">{outlet.address}</span>
			{:else}
				<span class="sub-pending">Alamat menyusul</span>
			{/if}
		</span>
		<span class="cup-pin" aria-hidden="true"><img src={cup} alt="" width="20" height="27" /></span>
	</label>
	<div class="actions">
		{#if online}
			<a
				class="action order-link"
				href={`/menu?outlet=${outlet.id}`}
				onclick={() =>
					track('outlet_select_clicked', {
						outlet: outlet.id,
						city: outlet.cityId,
						source: 'home'
					})}
				><span>Pesan Sekarang</span><span class="arr" aria-hidden="true"
					><ArrowIcon class="arr-svg" /></span
				></a
			>
		{/if}
		<div class="text-actions">
			{#if point}
				<a
					class="text-action"
					href={`https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`}
					target="_blank"
					rel="noopener noreferrer"
					aria-label={`Petunjuk arah ke ${outlet.name}`}
					><span class="label-long">Petunjuk arah</span><span class="label-short">Rute</span><span
						class="arr-ne"
						aria-hidden="true"><ArrowIcon direction="up-right" class="arr-svg-sm" /></span
					></a
				>
			{/if}
			<a class="text-action" href={outletPath(outlet)} aria-label={`Lihat outlet ${outlet.name}`}
				><span class="label-long">Lihat outlet</span><span class="label-short">Detail</span><span
					class="arr"
					aria-hidden="true"><ArrowIcon class="arr-svg-sm" /></span
				></a
			>
		</div>
	</div>
</article>
