<script lang="ts">
	import { type LiquidDrop, dropPath, ease } from './liquid-nav-math';

	let {
		moving,
		ink,
		drops,
		origin,
		swell,
		radius,
		amount
	}: {
		moving: boolean;
		ink: number;
		drops: LiquidDrop[];
		origin: { x: number; y: number };
		swell: number;
		radius: number;
		amount: number;
	} = $props();
</script>

<svg
	aria-hidden="true"
	class="fluid"
	style:display={moving ? 'block' : 'none'}
	style:color={`color-mix(in srgb, var(--color-brand) ${100 * ink}%, var(--color-cream))`}
>
	{#if moving}
		<g fill="currentColor">
			{#each drops as drop (drop.el)}
				{#if drop.r > 0.35}
					<path d={dropPath(drop.x, drop.y, drop.r, drop.bend)} />
				{/if}
			{/each}
			<ellipse
				cx={origin.x - 5 * swell}
				cy={origin.y}
				rx={radius * (1 + 0.3 * swell)}
				ry={radius * (1 - 0.1 * swell)}
				opacity={1 - ease(0.88, 1, amount)}
			/>
		</g>
	{/if}
</svg>

<style>
	.fluid {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
		overflow: visible;
		/* tanpa paint: tetesan menuju apel boleh keluar dari kolom. */
		contain: layout;
		transform: translateZ(0);
	}
</style>
