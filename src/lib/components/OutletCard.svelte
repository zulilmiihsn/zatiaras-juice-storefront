<script lang="ts">
	// Kartu outlet di halaman Lokasi dan halaman kota: bidang warna per kota, tanda cup resmi
	// sebagai stiker, lalu tombol pesan (hanya outlet yang menerima).
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import { goto } from '$app/navigation';
	import type { Outlet } from '$lib/core/contracts';
	import { canAcceptWebOrders, formatOutletHours } from '$lib/core/outlets';
	import { track } from '$lib/analytics/events';
	import KernedText from './KernedText.svelte';

	let { outlet, source }: { outlet: Outlet; source: string } = $props();

	// Warna rasa sebagai aksen per kota, sama dengan kepala halaman kotanya.
	const CITY_TINT: Record<string, { field: string; tone: string }> = {
		samarinda: { field: '#ffd56b', tone: '#b83c0a' },
		berau: { field: '#cde48d', tone: '#33570c' },
		balikpapan: { field: '#efcbb0', tone: '#6b3a1f' }
	};
	const tint = $derived(CITY_TINT[outlet.cityId] ?? { field: '#ffd6e8', tone: '#b80057' });
	const online = $derived(canAcceptWebOrders(outlet));
	const hours = $derived(
		outlet.hours.startsWith('VERIFY')
			? 'Jam buka dikonfirmasi outlet'
			: formatOutletHours(outlet.hours)
	);

	function order() {
		track('outlet_selected', { outlet: outlet.id, source });
		void goto(`/menu?outlet=${encodeURIComponent(outlet.id)}`);
	}
</script>

<article
	class="card"
	style:--field={tint.field}
	style:--tone={tint.tone}
	style:--cup={`url("${zcup}")`}
>
	<span class="mark" aria-hidden="true"></span>

	<p class="status" class:off={!online}>
		<span class="dot"></span>
		{online ? 'Bisa pesan online' : 'Pesan langsung di outlet'}
	</p>
	<h3 class="name font-display" aria-label="Outlet {outlet.name}">
		<KernedText text={outlet.name} />
	</h3>
	<p class="hours">{hours}</p>

	<div class="actions">
		{#if online}
			<button type="button" class="tap-scale go" onclick={order}>Pesan di sini →</button>
		{/if}
		<a class="tap-scale more" href="/{outlet.cityId}/{outlet.id}">Lihat outlet</a>
	</div>
</article>

<style>
	.card {
		position: relative;
		isolation: isolate;
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		min-height: 15rem;
		overflow: hidden;
		border-radius: 2rem;
		background: var(--field);
		padding: 1.5rem;
		transition: translate 300ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.card::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -2;
		background: linear-gradient(160deg, transparent 55%, rgb(255 255 255 / 0.35));
	}
	@media (hover: hover) {
		.card:hover {
			translate: 0 -4px;
		}
		.card:hover .mark {
			rotate: 4deg;
			scale: 1.06;
		}
	}

	.mark {
		position: absolute;
		top: 1.25rem;
		right: 1.25rem;
		width: 3.75rem;
		height: 3.75rem;
		border-radius: 1.25rem;
		background: #fffdf9;
		box-shadow: 0 6px 0 color-mix(in srgb, var(--field) 70%, var(--tone));
		rotate: -6deg;
		transition:
			rotate 300ms cubic-bezier(0.34, 1.56, 0.64, 1),
			scale 300ms cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.mark::after {
		content: '';
		position: absolute;
		inset: 0.6rem;
		background: var(--color-brand);
		mask: var(--cup) center / contain no-repeat;
	}

	.status {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		border-radius: 999px;
		background: #fffdf9;
		padding: 0.3rem 0.75rem;
		font-size: 0.75rem;
		font-weight: 700;
		color: #047857;
	}
	.status .dot {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: #10b981;
	}
	.status.off {
		color: #92400e;
	}
	.status.off .dot {
		background: #f59e0b;
	}

	.name {
		margin-top: 1rem;
		max-width: calc(100% - 4.5rem);
		font-size: clamp(1.75rem, 11cqi, 2.5rem);
		font-weight: 800;
		line-height: 0.95;
		color: var(--color-ink);
	}
	.hours {
		margin-top: 0.5rem;
		font-size: 0.9375rem;
		font-weight: 600;
		color: var(--tone);
	}

	.actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.625rem;
		margin-top: auto;
		padding-top: 1.5rem;
	}
	.go,
	.more {
		display: inline-flex;
		min-height: 2.875rem;
		align-items: center;
		border-radius: 999px;
		padding-inline: 1.25rem;
		font-size: 0.875rem;
		font-weight: 700;
		transition: background-color 200ms ease;
	}
	.go {
		background: var(--color-brand);
		color: #fff;
	}
	.go:hover {
		background: var(--color-brand-dark);
	}
	.more {
		background: #fffdf9;
		color: var(--color-ink);
	}
	.more:hover {
		background: #fff;
	}
	.go:focus-visible,
	.more:focus-visible {
		outline: 2px solid var(--color-ink);
		outline-offset: 3px;
	}

	@media (prefers-reduced-motion: reduce) {
		.card,
		.mark {
			transition: none;
		}
	}
	@media (forced-colors: active) {
		.mark::after {
			background: CanvasText;
		}
	}
</style>
