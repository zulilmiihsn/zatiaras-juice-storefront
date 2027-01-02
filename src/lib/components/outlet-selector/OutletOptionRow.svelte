<script lang="ts">
	import type { Outlet } from '$lib/core/contracts';
	import { canAcceptWebOrders, formatOutletHours } from '$lib/core/outlets';

	let {
		outlet,
		selected,
		index,
		onselect
	}: {
		outlet: Outlet;
		selected: boolean;
		index: number;
		onselect: () => void;
	} = $props();
</script>

<li style:--row-delay={`${index * 42}ms`}>
	<button
		type="button"
		onclick={onselect}
		aria-current={selected ? 'true' : undefined}
		class="outlet tap-scale flex w-full items-center gap-3 rounded-xl py-4 text-left"
	>
		<span class="pin grid shrink-0 place-items-center" aria-hidden="true">
			<svg
				width="21"
				height="21"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.9"
				stroke-linejoin="round"
			>
				<path
					d="M20 10c0 5.1-5.6 10.1-7.45 11.6a.87.87 0 0 1-1.1 0C9.6 20.1 4 15.1 4 10a8 8 0 1 1 16 0Z"
				/>
				<circle cx="12" cy="10" r="2.8" />
			</svg>
		</span>
		<span class="min-w-0 flex-1">
			<span class="block text-base leading-snug font-extrabold tracking-tight">{outlet.name}</span>
			{#if outlet.hours && !outlet.hours.startsWith('VERIFY')}
				<span class="mt-1 block text-[13px] leading-snug text-muted tabular-nums">
					{formatOutletHours(outlet.hours)}
				</span>
			{/if}
			{#if !canAcceptWebOrders(outlet)}
				<span class="mt-1 block text-xs font-semibold text-brand-dark">
					Pesan langsung di outlet
				</span>
			{/if}
		</span>
		{#if selected}
			<span
				class="motion-pop grid size-6 shrink-0 place-items-center rounded-full bg-brand text-white"
			>
				<svg
					width="16"
					height="16"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2.8"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="m4 10 4 4 8-8" />
				</svg>
				<span class="sr-only">Dipilih</span>
			</span>
		{:else}
			<svg
				class="arrow text-muted"
				width="24"
				height="20"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2.1"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="m9 6 6 6-6 6" />
			</svg>
		{/if}
	</button>
</li>

<style>
	.pin {
		width: clamp(2.25rem, 10vw, 2.75rem);
		aspect-ratio: 1;
		background: var(--color-brand-wash);
		color: var(--color-ink);
		border-radius: 55% 45% 48% 52% / 48% 55% 45% 52%;
	}
	[aria-current] .pin {
		background: var(--color-brand);
		color: white;
	}
	.outlet:focus-visible {
		color: var(--color-brand-dark);
	}
	@media (hover: hover) {
		.outlet:hover {
			color: var(--color-brand-dark);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		li {
			animation: outlet-swap 0.3s cubic-bezier(0.22, 0.85, 0.28, 1) var(--row-delay) backwards;
		}
		li:focus-within {
			animation: none;
		}
		.arrow,
		.pin svg {
			transition: transform 0.28s cubic-bezier(0.22, 0.85, 0.28, 1.14);
		}
		.outlet:is(:focus-visible, :active) .arrow {
			transform: translateX(4px);
		}
		.outlet:is(:focus-visible, :active) .pin svg {
			transform: translateY(-2px);
		}
	}
	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.outlet:hover .arrow {
			transform: translateX(4px);
		}
		.outlet:hover .pin svg {
			transform: translateY(-2px);
		}
	}
	@keyframes outlet-swap {
		from {
			opacity: 0.35;
			translate: 0 0.4rem;
		}
	}
</style>
