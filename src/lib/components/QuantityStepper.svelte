<script lang="ts">
	let {
		value,
		min = 0,
		max,
		label,
		editable = false,
		onchange
	}: {
		value: number;
		min?: number;
		max: number;
		label: string;
		editable?: boolean;
		onchange: (quantity: number) => void;
	} = $props();

	function edit(input: HTMLInputElement) {
		// Allow a blank field while replacing a quantity with the keyboard.
		if (!input.value) return;
		const next = Math.max(min, Math.min(max, Math.floor(input.valueAsNumber)));
		input.value = String(next);
		onchange(next);
	}
</script>

<div class="stepper" class:empty={value === 0} role="group" aria-label={label}>
	{#if value > 0}
		<button
			type="button"
			aria-label={editable ? `Kurangi ${label}` : 'Kurangi jumlah'}
			disabled={value <= min}
			onclick={() => onchange(value - 1)}
		></button>
		{#if editable}
			<input
				type="number"
				inputmode="numeric"
				aria-label={`Jumlah ${label}`}
				{min}
				{max}
				{value}
				onfocus={(event) => event.currentTarget.select()}
				oninput={(event) => edit(event.currentTarget)}
				onblur={(event) => {
					if (!event.currentTarget.value) onchange(min);
				}}
			/>
		{:else}
			<output aria-live="polite"
				>{#key value}<span class="motion-pop">{value}</span>{/key}</output
			>
		{/if}
	{/if}
	<button
		type="button"
		class="plus"
		aria-label={editable ? `Tambah ${label}` : 'Tambah jumlah'}
		disabled={value >= max}
		onclick={() => onchange(value + 1)}
	></button>
</div>

<style>
	.stepper {
		flex: none;
		display: inline-grid;
		grid-template-columns: 44px 2.25rem 44px;
		align-items: center;
		padding-block: 1px;
		background: var(--color-cream);
		color: var(--color-ink);
		border-radius: 999px;
		box-shadow: inset 0 0 0 1px var(--color-line);
	}
	.empty {
		grid-template-columns: 44px;
		background: transparent;
		box-shadow: none;
	}
	button {
		display: grid;
		place-items: center;
		width: 44px;
		height: 44px;
		padding: 6px;
		border-radius: 50%;
		background-color: var(--color-brand-wash);
		background-clip: content-box;
		color: var(--color-brand);
	}
	button::before,
	.plus::after {
		content: '';
		grid-area: 1 / 1;
		width: 14px;
		height: 2px;
		border-radius: 2px;
		background: currentColor;
	}
	.plus::after {
		transform: rotate(90deg);
	}
	.empty .plus {
		background-color: var(--color-brand);
		color: white;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	input,
	output {
		display: block;
		width: 100%;
		height: 44px;
		min-width: 0;
		border: 0;
		padding: 0;
		margin: 0;
		background: transparent;
		color: inherit;
		font-family: var(--font-sans);
		font-size: 1rem;
		font-weight: 700;
		font-variant-numeric: lining-nums tabular-nums;
		line-height: 44px;
		letter-spacing: 0;
		text-align: center;
	}
	input {
		appearance: textfield;
	}
	input::-webkit-inner-spin-button,
	input::-webkit-outer-spin-button {
		appearance: none;
		margin: 0;
	}
	input:focus-visible {
		outline-offset: -2px;
		border-radius: 0.5rem;
	}
	@media (hover: hover) {
		button:enabled:hover {
			background-color: var(--color-brand);
			color: white;
		}
		.empty .plus:enabled:hover {
			background-color: var(--color-brand-hover);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		button {
			transition:
				scale 0.18s ease,
				color 0.18s ease,
				background-color 0.18s ease;
		}
		output span {
			display: block;
		}
		button::before,
		.plus::after {
			transition: rotate 0.32s cubic-bezier(0.2, 0.8, 0.2, 1.2);
		}
		button:enabled:active::before,
		.plus:enabled:active::after {
			rotate: -18deg;
		}
		button:enabled:active {
			scale: 0.9;
		}
	}
	@media (forced-colors: active) {
		button::before,
		.plus::after {
			background: ButtonText;
			forced-color-adjust: none;
		}
	}
</style>
