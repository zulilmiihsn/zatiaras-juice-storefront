<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import type { Outlet } from '$lib/core/contracts';
	import { canAcceptWebOrders, formatOutletHours, outletPath } from '$lib/core/outlets';
	import { outletMapPoint } from '$lib/location/map';
	import { track } from '$lib/analytics/events';

	let {
		outlet,
		index,
		active,
		singleOutlet,
		onchoose
	}: {
		outlet: Outlet;
		index: number;
		active: boolean;
		singleOutlet: boolean;
		onchoose: () => void;
	} = $props();

	const online = $derived(canAcceptWebOrders(outlet));
	const point = $derived(outletMapPoint(outlet));
</script>

<article class:active data-outlet={outlet.id} style:--row-delay={`${index * 42}ms`}>
	<h2>
		<button
			class="choose tap-scale"
			type="button"
			aria-pressed={!singleOutlet ? active : undefined}
			disabled={singleOutlet}
			aria-controls={'detail-' + outlet.id}
			onclick={onchoose}
		>
			<span class="pin">
				<svg
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="1.9"
					aria-hidden="true"
				>
					<path
						d="M20 10c0 5.1-5.6 10.1-7.45 11.6a.87.87 0 0 1-1.1 0C9.6 20.1 4 15.1 4 10a8 8 0 1 1 16 0Z"
					/>
					<circle cx="12" cy="10" r="2.8" />
				</svg>
			</span>
			<span class="name font-editorial font-bold">{outlet.name}</span>
			{#if !singleOutlet}
				<svg
					class="chevron"
					width="18"
					height="18"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"><path d="m4.5 7 5.5 5.5L15.5 7" /></svg
				>
			{/if}
		</button>
	</h2>
	<div class="summary">
		<p>{formatOutletHours(outlet.hours)}</p>
		{#if !online}<p class="mt-1 text-xs font-bold text-brand-dark">Pesan langsung di outlet</p>{/if}
	</div>
	<div class="details" id={'detail-' + outlet.id} inert={!active} aria-hidden={!active}>
		<div>
			{#if outlet.verified && !outlet.address.startsWith('VERIFY')}
				<p class="address">{outlet.address}</p>
			{/if}
			<div class="actions">
				{#if online}
					<a
						class="order tap-scale"
						href={'/menu?outlet=' + outlet.id}
						onclick={() => track('outlet_selected', { outlet: outlet.id, source: 'locations' })}
					>
						Pesan di sini <ArrowIcon class="size-4" />
					</a>
				{/if}
				<div class="secondary-actions">
					{#if point}
						<a
							class="route tap-scale"
							class:primary={!online}
							href={`https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`}
							target="_blank"
							rel="noopener noreferrer"
						>
							Rute <ArrowIcon direction="up-right" class="size-4" />
						</a>
					{/if}
					<a class="detail tap-scale" aria-label={'Detail ' + outlet.name} href={outletPath(outlet)}
						>Detail</a
					>
				</div>
			</div>
		</div>
	</div>
</article>
