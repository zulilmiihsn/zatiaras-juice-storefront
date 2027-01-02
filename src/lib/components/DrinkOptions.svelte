<script lang="ts">
	import {
		ICE,
		ICE_LABEL,
		MAX_ITEM_NOTE,
		MAX_LINE_QTY,
		SIZES,
		SIZE_LABEL,
		SWEETNESS,
		SWEET_LABEL,
		type ItemOptions
	} from '$lib/core/options';
	import QuantityStepper from './QuantityStepper.svelte';
	import AddOnPicker from './drink-options/AddOnPicker.svelte';
	import { rupiah } from '$lib/core/format';
	import type { AddOn } from '$lib/core/contracts';

	let {
		opts = $bindable(),
		qty = $bindable(),
		addOns = $bindable(),
		note = $bindable(),
		offers = [],
		basePrice,
		jumboPrice,
		food = false,
		unit,
		onadd,
		onchange
	}: {
		opts: ItemOptions;
		qty: number;
		addOns: AddOn[];
		note: string;
		offers?: AddOn[];
		basePrice: number;
		jumboPrice: number | null;
		food?: boolean;
		unit: number;
		onadd: () => void;
		onchange?: () => void;
	} = $props();

	function adjust(next: number) {
		qty = next;
		onchange?.();
	}
</script>

{#snippet choices(
	title: string,
	key: keyof ItemOptions,
	values: readonly string[],
	labels: Record<string, string>
)}
	<fieldset>
		<legend>{title}</legend>
		<div
			class="segments"
			style:--count={values.length}
			style:--selected={values.indexOf(opts[key])}
		>
			{#each values as value (value)}
				<button
					type="button"
					aria-pressed={opts[key] === value}
					onclick={() => {
						opts = { ...opts, [key]: value };
						onchange?.();
					}}
				>
					{labels[value]}
					{#if key === 'size' && jumboPrice !== null}
						<small>{rupiah(value === 'JUMBO' ? jumboPrice : basePrice)}</small>
					{/if}
				</button>
			{/each}
		</div>
	</fieldset>
{/snippet}

<div class="options">
	{#if !food}
		{#if jumboPrice !== null}
			{@render choices('Ukuran', 'size', SIZES, SIZE_LABEL)}
		{/if}
		{@render choices('Tingkat manis', 'sweet', SWEETNESS, SWEET_LABEL)}
		{@render choices('Es', 'ice', ICE, ICE_LABEL)}
	{/if}
	{#if offers.length}
		<AddOnPicker {offers} bind:addOns {onchange} />
	{/if}
	<label class="note">
		<span>Catatan <small>opsional</small></span>
		<input
			type="text"
			placeholder="Misalnya, es dipisah"
			maxlength={MAX_ITEM_NOTE}
			bind:value={note}
			oninput={() => onchange?.()}
		/>
	</label>
</div>

<!-- BAWAH: jumlah + tombol tambah, satu baris -->
<div class="purchase">
	<QuantityStepper value={qty} min={1} max={MAX_LINE_QTY} label="Jumlah" onchange={adjust} />
	<button type="button" class="add tap-scale" data-add-to-cart onclick={onadd}>
		Tambah · {#key unit * qty}<span class="motion-pop inline-block">
				{rupiah(unit * qty)}
			</span>{/key}
	</button>
</div>

<style>
	.options,
	.purchase {
		padding-inline: var(--order-inset, 0);
		color: var(--color-ink);
	}
	.options {
		display: grid;
		gap: 1.1rem;
	}
	fieldset {
		min-width: 0;
		scroll-margin-bottom: 6rem;
	}
	legend,
	.note > span {
		display: block;
		font-size: 0.92rem;
		font-weight: 800;
		margin-bottom: 0.5rem;
	}
	.segments {
		--pad: 4px;
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--count), minmax(0, 1fr));
		border-radius: 1.6rem;
		background: white;
		box-shadow: inset 0 0 0 1px var(--color-line);
		padding: var(--pad);
	}
	.segments::before {
		content: '';
		position: absolute;
		inset: var(--pad) auto var(--pad) var(--pad);
		width: calc((100% - 2 * var(--pad)) / var(--count));
		translate: calc(100% * var(--selected)) 0;
		border-radius: 1.4rem;
		background: var(--color-brand);
		box-shadow: 0 6px 14px -8px rgb(207 0 96 / 0.55);
	}
	.segments button {
		scroll-margin-block: 5rem 6rem;
		position: relative;
		padding: 0.48rem 0.22rem;
		min-height: 44px;
		border-radius: 1.4rem;
		font-size: clamp(0.75rem, 3.3vw, 0.875rem);
		font-weight: 700;
		line-height: 1.25;
		text-wrap: balance;
	}
	.segments button[aria-pressed='true'] {
		color: white;
	}
	.segments button[aria-pressed='true'] small {
		color: rgb(255 255 255 / 0.9);
	}
	.segments small {
		display: block;
		margin-top: 0.25rem;
		font-size: 0.8rem;
		font-weight: 550;
		font-variant-numeric: tabular-nums;
	}
	.note small {
		font-size: 0.8rem;
		font-weight: 500;
		color: var(--color-muted);
		margin-left: 0.2rem;
	}
	.note input {
		display: block;
		width: 100%;
		min-height: 46px;
		padding: 0.65rem 0.95rem;
		background: white;
		border: 1px solid var(--color-line);
		border-radius: 1rem;
		font-size: 1rem;
		color: var(--color-ink);
		scroll-margin-block: 5rem 6rem;
	}
	.purchase {
		position: sticky;
		bottom: 0;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: clamp(0.5rem, 2.7vw, 1rem);
		padding-block: 1.35rem calc(var(--order-bottom, 0px) + env(safe-area-inset-bottom));
		background: var(--color-cream);
	}
	.add {
		flex: 1;
		min-height: 50px;
		color: white;
		background: var(--color-brand);
		border-radius: 2rem;
		font-size: 1.0625rem;
		font-weight: 800;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
		padding: 0.75rem 0.35rem;
		line-height: 1.25;
	}
	@media (hover: hover) {
		.add:hover {
			background: var(--color-brand-hover);
		}
		.segments button[aria-pressed='false']:hover {
			color: var(--color-brand-dark);
			background: var(--color-brand-wash);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.segments::before {
			transition: translate 0.28s cubic-bezier(0.23, 0.86, 0.23, 1);
		}
		button {
			transition:
				background-color 0.2s ease,
				border-color 0.2s ease,
				color 0.2s ease,
				scale 0.18s ease;
		}
		button:enabled:active {
			scale: 0.97;
		}
	}
	@media (max-width: 365px) {
		.segments button {
			font-size: 0.75rem;
		}
		.purchase {
			gap: 0.5rem;
		}
		.add {
			font-size: 0.9375rem;
		}
	}
	@media (forced-colors: active) {
		.segments button[aria-pressed='true'] {
			outline: 2px solid Highlight;
			outline-offset: -2px;
		}
	}
</style>
