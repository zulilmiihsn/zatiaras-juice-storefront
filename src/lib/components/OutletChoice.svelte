<script lang="ts">
	import type { Outlet } from '$lib/core/contracts';
	let { outlet, onclick }: { outlet: Outlet; onclick: () => void } = $props();
</script>

<button
	type="button"
	{onclick}
	class="outlet-choice tap-scale inline-flex min-h-11 max-w-full items-center gap-2 rounded-full text-left text-sm font-bold hover:text-brand-dark"
	aria-haspopup="dialog"
	aria-label={`Ganti outlet, saat ini ${outlet.name}`}
>
	<span class="pin shrink-0 text-brand" aria-hidden="true">
		<svg
			viewBox="0 0 24 24"
			class="size-[1.2rem]"
			fill="none"
			stroke="currentColor"
			stroke-width="2.1"
			><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
				cx="12"
				cy="10"
				r="2.5"
			/></svg
		>
	</span>
	{#key outlet.id}
		<span class="outlet-name min-w-0 truncate">{outlet.name}, {outlet.city}</span>
	{/key}
	<svg
		viewBox="0 0 24 24"
		class="chevron size-4 shrink-0 text-muted"
		fill="none"
		stroke="currentColor"
		stroke-width="2.2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="m6 9 6 6 6-6" />
	</svg>
</button>

<style>
	.outlet-choice {
		padding: 0 14px;
		background: white;
		border: 1px solid var(--color-line);
		color: var(--color-ink);
	}
	@media (hover: hover) {
		.outlet-choice:hover {
			border-color: var(--color-brand);
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.outlet-name {
			animation: name-change 0.28s cubic-bezier(0.22, 0.9, 0.3, 1) backwards;
		}
		.pin,
		.chevron {
			transition: translate 0.28s cubic-bezier(0.22, 0.86, 0.3, 1.2);
		}
		.outlet-choice:is(:focus-visible, :active) .pin {
			translate: 0 -2px;
		}
		.outlet-choice:is(:focus-visible, :active) .chevron {
			translate: 0 2px;
		}
	}
	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.outlet-choice:hover .pin {
			translate: 0 -2px;
		}
		.outlet-choice:hover .chevron {
			translate: 0 2px;
		}
	}
	@keyframes name-change {
		from {
			opacity: 0.5;
			translate: -4px;
		}
	}
	@media (max-width: 767px) {
		.outlet-choice {
			padding: 0;
			border: 0;
			background: none;
		}
	}
</style>
