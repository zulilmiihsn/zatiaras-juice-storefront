<script lang="ts">
	import type { AddOn } from '$lib/core/contracts';
	import { MAX_ADD_ONS } from '$lib/core/options';
	import { rupiah } from '$lib/core/format';

	let {
		offers,
		addOns = $bindable(),
		onchange
	}: {
		offers: AddOn[];
		addOns: AddOn[];
		onchange?: () => void;
	} = $props();
</script>

<fieldset class="extras">
	<legend>Tambahan <span>per item</span></legend>
	<div class="extra-list">
		{#each offers as offer (offer.id)}
			{const selected = $derived(addOns.some((extra) => extra.id === offer.id))}
			<button
				type="button"
				class="extra"
				aria-pressed={selected}
				disabled={!selected && addOns.length >= MAX_ADD_ONS}
				onclick={() => {
					addOns = selected ? addOns.filter((extra) => extra.id !== offer.id) : [...addOns, offer];
					onchange?.();
				}}
			>
				<span>{offer.name}</span>
				<span>{offer.price ? '+' + rupiah(offer.price) : 'Gratis'}</span>
				<svg
					width="21"
					height="21"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="1.8"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					{#if selected}
						<path class="tick" d="M5 10l3 3 7-7" pathLength="1" />
					{:else}
						<path d="M5 10h10M10 5v10" />
					{/if}
				</svg>
			</button>
		{/each}
	</div>
	{#if offers.length > MAX_ADD_ONS}
		<p class="mt-1 text-xs text-muted">Pilih hingga {MAX_ADD_ONS} tambahan.</p>
	{/if}
</fieldset>

<style>
	fieldset {
		min-width: 0;
		scroll-margin-bottom: 6rem;
	}
	legend {
		display: block;
		font-size: 0.92rem;
		font-weight: 800;
		margin-bottom: 0.5rem;
	}
	.extras legend span {
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--color-muted);
		margin-left: 0.2rem;
	}
	.extra-list {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
		gap: 0.5rem;
	}
	.extra {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.15rem 0.375rem;
		padding: 0.675rem 0.75rem;
		border: 1px solid var(--color-line);
		background: white;
		border-radius: 1rem;
		min-height: 3.5rem;
		font-size: 0.9rem;
		line-height: 1.3;
		font-weight: 750;
		text-align: left;
		overflow-wrap: anywhere;
		scroll-margin-block: 5rem 6rem;
	}
	.extra span:nth-child(2) {
		grid-column: 1;
		font-size: 0.8rem;
		font-weight: 600;
		color: var(--color-muted);
		font-variant-numeric: tabular-nums;
	}
	.extra svg {
		grid-column: 2;
		grid-row: 1/3;
		align-self: center;
		width: 25px;
		height: 25px;
		border-radius: 50%;
		background: var(--color-brand-wash);
		color: var(--color-brand);
	}
	.extra[aria-pressed='true'] {
		background: var(--color-brand-wash);
		border-color: var(--color-brand);
	}
	.extra[aria-pressed='true'] svg {
		background: var(--color-brand);
		color: white;
	}
	@media (hover: hover) {
		.extra:enabled[aria-pressed='false']:hover {
			border-color: var(--color-brand);
		}
	}
	.extra:disabled {
		opacity: 0.6;
	}
	@media (prefers-reduced-motion: no-preference) {
		.extra {
			transition:
				background-color 0.2s ease,
				border-color 0.2s ease,
				color 0.2s ease,
				scale 0.18s ease;
		}
		.extra:enabled:active {
			scale: 0.97;
		}
		.extra svg {
			transition:
				background-color 0.2s ease,
				color 0.2s ease;
		}
		.tick {
			stroke-dasharray: 1;
			animation: draw-tick 0.24s cubic-bezier(0.25, 0.85, 0.28, 1);
		}
	}
	@keyframes draw-tick {
		from {
			stroke-dashoffset: 0.85;
		}
	}
	@media (forced-colors: active) {
		.extra[aria-pressed='true'] {
			outline: 2px solid Highlight;
			outline-offset: -2px;
		}
	}
</style>
