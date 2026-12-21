<script lang="ts">
	// Kartu outlet di halaman kota menampilkan alamat dan jam buka, lalu menawarkan
	// rute untuk lokasi terverifikasi dan tombol pesan untuk outlet yang menerima.
	import type { Outlet, OutletId } from '$lib/core/contracts';
	import { canAcceptWebOrders, formatOutletHours, outletPath } from '$lib/core/outlets';
	import { outletMapPoint } from '$lib/location/map';
	import { track } from '$lib/analytics/events';
	import OutletPhoto from './OutletPhoto.svelte';
	import ArrowIcon from './ArrowIcon.svelte';

	let {
		outlet,
		source,
		selected,
		onlocate
	}: {
		outlet: Outlet;
		source: string;
		selected: boolean;
		onlocate?: (id: OutletId) => void;
	} = $props();

	// Warna merek dipakai untuk aksi utama. Detail outlet menggunakan warna teks halaman.
	const online = $derived(canAcceptWebOrders(outlet));
	const point = $derived(outletMapPoint(outlet));
	const address = $derived(
		outlet.address.startsWith('VERIFY') ? 'Alamat menyusul' : outlet.address
	);
	const hours = $derived(formatOutletHours(outlet.hours));
</script>

<article class="outlet">
	<div class="outlet-visual"><OutletPhoto {outlet} /></div>
	<div class="outlet-copy">
		<div class="info">
			{#if point && onlocate}
				<button
					class="pin tap-scale"
					type="button"
					aria-label={`Tampilkan ${outlet.name} di peta`}
					aria-pressed={selected}
					onclick={() => onlocate?.(outlet.id)}
				>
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
				</button>
			{/if}
			<h2 class="font-editorial">
				<a href={outletPath(outlet)} aria-label={`Detail ${outlet.name}`}
					>{outlet.name}<ArrowIcon class="ml-1.5 inline-block size-4 shrink-0 align-[0.04em]" /></a
				>
			</h2>
			<p class="hours">{hours}</p>
			<p class="address">{address}</p>
			{#if !online}
				<p class="status">Pesan langsung di outlet</p>
			{/if}
		</div>

		{#if online || point}
			<div class="actions">
				{#if online}
					<a
						class="order tap-scale"
						href={'/menu?outlet=' + encodeURIComponent(outlet.id)}
						aria-label={`Pesan Sekarang di ${outlet.name}`}
						onclick={() => track('outlet_selected', { outlet: outlet.id, source })}
						>Pesan Sekarang</a
					>
				{/if}
				{#if point}
					<a
						class="route tap-scale"
						href={`https://www.google.com/maps/dir/?api=1&destination=${point[1]},${point[0]}`}
						target="_blank"
						rel="noopener noreferrer"
						aria-label={`Rute ke ${outlet.name}`}
					>
						Rute <ArrowIcon direction="up-right" class="size-4" />
					</a>
				{/if}
			</div>
		{/if}
	</div>
</article>

<style>
	.outlet {
		display: grid;
		gap: 0.875rem 1.5rem;
		align-items: center;
		padding-block: clamp(1.125rem, 3vw, 1.75rem);
	}
	.outlet:not(:first-child) {
		border-top: 1px solid var(--color-line);
	}
	.outlet-copy {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}
	.outlet-visual {
		min-width: 0;
	}
	@media (min-width: 720px) {
		.outlet {
			grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
			column-gap: clamp(1.5rem, 4vw, 3.5rem);
		}
	}
	.info {
		min-width: 0;
	}
	.pin {
		position: absolute;
		right: 0;
		top: 0;
		display: grid;
		width: 44px;
		height: 44px;
		place-items: center;
		border-radius: 50%;
		color: var(--color-brand);
		background: var(--color-brand-soft);
	}
	.pin svg {
		width: 22px;
	}
	.info:has(.pin) {
		position: relative;
	}
	.pin + h2 {
		padding-right: 3.25rem;
		text-wrap: balance;
	}
	.pin[aria-pressed='true'] {
		color: white;
		background: var(--color-brand);
	}
	@media (scripting: none) {
		.pin {
			display: none;
		}
		.pin + h2 {
			padding-right: 0;
		}
	}
	h2 {
		color: var(--color-ink);
		font-size: clamp(1.75rem, 4.1vw, 3.6rem);
		font-weight: 800;
		line-height: 1.1;
	}
	h2 a {
		display: inline;
		border-radius: 0.375rem;
		box-decoration-break: clone;
	}
	h2 a :global(svg) {
		vertical-align: 0.06em;
		transition: transform 200ms cubic-bezier(0.2, 0.7, 0.1, 1);
	}
	h2 a:hover :global(svg) {
		transform: translateX(3px);
	}
	.hours {
		margin-block-start: 0.25rem;
		color: var(--color-ink);
		font-size: 0.9375rem;
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}
	.address {
		max-width: 57ch;
		margin-block-start: 0.3rem;
		color: var(--color-muted);
		font-size: 0.9375rem;
		line-height: 1.5;
	}
	.status {
		margin-block-start: 0.6rem;
		color: var(--color-brand-dark);
		font-size: 0.8125rem;
		font-weight: 700;
	}
	.actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.actions a {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-height: 48px;
		gap: 0.375rem;
		padding-inline: 1rem;
		border: 1px solid transparent;
		border-radius: 999px;
		font-weight: 750;
	}
	.order {
		background: var(--color-brand);
		color: white;
		font-size: 1.1875rem;
	}
	.actions .route {
		border-color: var(--color-line);
		background: var(--color-surface);
		color: var(--color-ink);
		font-size: 0.875rem;
	}
	@media (hover: hover) {
		h2 a:hover {
			color: var(--color-brand-dark);
		}
		.order:hover {
			background: var(--color-brand-hover);
		}
		.route:hover {
			background: var(--color-brand-soft);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.outlet a :global(svg),
		.pin svg {
			transition: transform 0.34s cubic-bezier(0.23, 0.9, 0.31, 1.24);
		}
		.pin svg {
			transform-origin: 50% 90%;
		}
		.pin[aria-pressed='true'] svg {
			transform: translateY(-2px) scale(1.11);
		}
		h2 a:focus-visible :global(svg) {
			transform: translateX(4px);
		}
		.route:focus-visible :global(svg) {
			transform: translate(2px, -2px);
		}
		@supports (animation-timeline: view(block 0px)) and (animation-range: entry 60%) {
			.outlet-visual {
				transform-origin: left center;
				animation: photo-open ease-out backwards;
				animation-timeline: view(block 0px);
				animation-range: entry 0% entry 60%;
			}
			.outlet-visual:focus-within {
				animation: none;
			}
		}
	}
	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		h2 a:hover :global(svg) {
			transform: translateX(4px);
		}
		.route:hover :global(svg) {
			transform: translate(2px, -2px);
		}
	}
	@keyframes photo-open {
		from {
			opacity: 0.68;
			scale: 0.96;
		}
	}
</style>
