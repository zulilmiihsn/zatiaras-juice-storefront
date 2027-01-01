<script lang="ts">
	import { tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import LiquidNavFluid from './liquid-nav/LiquidNavFluid.svelte';
	import LiquidNavPanel from './liquid-nav/LiquidNavPanel.svelte';
	import {
		type LiquidPiece,
		applyLiquidDropStyles,
		computeLiquidDrops,
		ease,
		observeLiquidRow
	} from './liquid-nav/liquid-nav-math';

	let {
		progress,
		compact,
		standalone = false,
		cartLabel,
		cartBadge,
		open = $bindable(false)
	}: {
		progress: number;
		compact: boolean;
		standalone?: boolean;
		cartLabel: string;
		cartBadge: string;
		open: boolean;
	} = $props();

	let trigger = $state<HTMLButtonElement>();
	let reduced = $state(false);
	let origin = $state({ x: 0, y: 0 });
	let pieces = $state.raw<LiquidPiece[]>([]);
	const amount = $derived(reduced ? Number(compact) : progress);
	// Di desktop, keranjang dan tetesan berbagi satu sel grid. Tunggu keranjang memudar penuh sebelum serah terima.
	const desktop = new MediaQuery('(min-width: 768px)', true);
	const merged = $derived(amount >= (desktop.current ? 0.45 : 0.4));
	const waiting = $derived(desktop.current && !merged);
	const moving = $derived(amount > 0 && amount < 1);
	const swell = $derived(Math.sin(Math.PI * ease(0.64, 1, amount)));
	const radius = $derived(23 * ease(0.12, 0.76, amount));
	const ink = $derived(ease(0.37, 0.9, amount));
	const fruit = $derived(ease(0.72, 1, amount));

	$effect(() => {
		if (!trigger) return;
		return observeLiquidRow(trigger, (data) => {
			reduced = data.reduced;
			origin = data.origin;
			pieces = data.pieces;
		});
	});

	const drops = $derived(computeLiquidDrops(pieces, origin, amount));

	$effect.pre(() => {
		if (!waiting || !trigger || document.activeElement !== trigger) return;
		const cart = trigger.parentElement?.querySelector<HTMLElement>('[data-liquid]');
		void tick().then(() => cart?.focus({ preventScroll: true }));
	});

	$effect(() => {
		if (!trigger) return;
		applyLiquidDropStyles(trigger, drops, desktop.current, merged, amount, moving);
	});
</script>

<LiquidNavFluid {moving} {ink} {drops} {origin} {swell} {radius} {amount} />

<button
	bind:this={trigger}
	type="button"
	class="trigger"
	class:waiting
	class:standalone
	style:--reveal={desktop.current ? ease(0.45, 0.92, amount) : 1}
	class:solid={amount === 1}
	style:--fruit={fruit}
	class:dark={amount > 0.38 && ink < 0.53}
	style:--edge={1 - ease(0.12, 0.64, amount)}
	data-dot={merged || undefined}
	aria-label={merged && !standalone && cartBadge !== '0'
		? 'Buka menu navigasi, ' + cartLabel
		: 'Buka menu navigasi'}
	aria-haspopup="dialog"
	aria-controls="dot-panel"
	aria-expanded={open}
	onclick={() => (open = true)}
>
	<svg class="fruit" width="48" height="48" viewBox="0 0 48 48" aria-hidden="true">
		<g fill="currentColor" stroke="var(--color-cream)" stroke-width="1.5" stroke-linejoin="round">
			<path
				d="M24 3.5C34 6 42 3 46.3 18.2C50 32.6 38.8 47.7 23 47.5C8.1 47.4 -1.4 34.8 1.3 20.2C3.4 8.5 13 .7 24 3.5Z"
			/>
			<path class="leaf" d="M27 4C27 -3.8 34.9 -8.9 43.8 -7.1C42.3 .4 36.6 5.4 27 4Z" />
		</g>
	</svg>
	<svg
		class="glyph"
		width="28"
		height="28"
		viewBox="0 0 28 28"
		fill="none"
		stroke="currentColor"
		stroke-width="3"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="M3.5 10.6C10.6 6.2 16.4 13.6 24.5 9.1" />
		<path class="join" pathLength="1" d="M24.5 9.1C19 13.3 10 14.7 4.5 19.1" />
		<path d="M4.5 19.1C11.8 14.8 16.9 22.2 23.5 18" />
	</svg>
	{#if merged && !standalone && cartBadge !== '0'}
		<span class="count"
			>{#key cartBadge}<span class="motion-pop inline-block">{cartBadge}</span>{/key}</span
		>
	{/if}
</button>

<LiquidNavPanel bind:open originX={origin.x} {cartLabel} {cartBadge} />

<style>
	@media (min-width: 768px) {
		.trigger.standalone {
			display: none;
		}
	}
	.trigger:focus-visible {
		outline: 2px solid white;
		outline-offset: 3px;
	}
	.trigger {
		display: grid;
		place-items: center;
		position: relative;
		width: 48px;
		height: 48px;
		border-radius: 50%;
		color: white;
		pointer-events: auto;
		transition: scale 0.25s ease-out;
	}
	.trigger::before {
		content: '';
		position: absolute;
		inset: 1px;
		border-radius: 50%;
		border: 1px solid #fffa;
		opacity: var(--edge, 1);
		transition: background-color 0.22s ease-out;
	}
	@media (min-width: 768px) {
		.trigger {
			grid-area: 1 / 1;
		}
		.trigger.waiting {
			visibility: hidden;
			pointer-events: none;
		}
		.trigger::before {
			content: none;
		}
		.trigger .glyph {
			opacity: var(--reveal);
			transform: scale(var(--reveal));
		}
	}
	/* Layar lebih lebar dari kolom isi (72rem): apel menempel ke tepi layar, bukan tepi kolom. */
	@media (min-width: 72rem) {
		.trigger {
			justify-self: end;
			margin-right: calc((72rem - 100vw) / 2);
		}
	}
	.fruit {
		position: absolute;
		inset: 0;
		overflow: visible;
		color: var(--color-brand);
		opacity: var(--fruit);
		pointer-events: none;
	}
	.trigger.solid {
		box-shadow: 0 4px 10px -2px #89114138;
	}
	.leaf {
		transform-origin: 27px 4px;
		scale: var(--fruit);
	}
	.glyph {
		position: relative;
		translate: 0 calc(1.5px * var(--fruit));
	}
	.join {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		opacity: 0;
	}
	.trigger.solid:focus-visible {
		outline-color: var(--color-ink);
	}
	.trigger.dark {
		color: #951047;
	}
	.trigger:hover::before {
		background-color: #fff2;
	}
	@media (hover: hover) and (pointer: fine) {
		.trigger.solid:hover .fruit {
			color: var(--color-brand-dark);
		}
		.trigger.solid:hover .join {
			stroke-dashoffset: 0;
			opacity: 1;
		}
	}
	button:active {
		scale: 0.98;
	}
	.count {
		font: 700 12px/1 var(--font-sans);
		letter-spacing: 0;
		font-variant-numeric: lining-nums tabular-nums;
		display: grid;
		place-items: center;
		border-radius: 2em;
		padding: 0 5px;
		height: 22px;
		min-width: 22px;
		color: white;
		background: var(--color-ink);
		position: absolute;
		inset: -3px auto auto -5px;
		box-shadow: 0 0 0 2px var(--color-cream);
	}
	@media (prefers-reduced-motion: no-preference) {
		.fruit,
		.leaf,
		.glyph {
			transition:
				rotate 0.42s cubic-bezier(0.18, 0.85, 0.3, 1.45),
				color 0.25s ease;
		}
		.join {
			transition:
				stroke-dashoffset 0.28s ease-in-out,
				opacity 0.18s ease;
		}
		@media (hover: hover) and (pointer: fine) {
			.trigger.solid:hover .fruit {
				rotate: -6deg;
			}
			.trigger.solid:hover .leaf {
				rotate: 18deg;
			}
			.trigger.solid:hover .glyph {
				rotate: -8deg;
			}
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.trigger {
			transition: none;
		}
	}
</style>
