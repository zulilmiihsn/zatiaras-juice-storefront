<script lang="ts">
	import type { Outlet } from '$lib/core/contracts';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import OutletChoice from '$lib/components/OutletChoice.svelte';

	interface Props {
		menuLoading: boolean;
		visibleMenus: number;
		totalMenus: number;
		activeOutletInfo: Outlet | undefined;
		showUnverifiedNotice: boolean;
		onopenoutlet: () => void;
	}

	let {
		menuLoading,
		visibleMenus,
		totalMenus,
		activeOutletInfo,
		showUnverifiedNotice,
		onopenoutlet
	}: Props = $props();
</script>

<!-- HEADER RINGKAS: judul editorial + pemilih outlet selaras brand homepage -->
<header class="menu-top scene-host">
	<svg class="menu-wave" viewBox="0 0 1200 320" preserveAspectRatio="none" aria-hidden="true">
		<path fill="#ffb5d2" fill-opacity=".52" d="M520 312C825 302 924 86 1200 126V320H520Z" />
		<path fill="var(--color-cream)" d="M0 241C300 146 726 461 1200 178V320H0Z" />
	</svg>
	<div class="menu-intro">
		<h1 class="motion-title font-editorial font-extrabold">
			<span class="whitespace-nowrap">Mau minum</span> <span class="text-brand">apa?</span>
		</h1>
		<p class="sr-only" role="status">
			{#if menuLoading}
				Memuat menu outlet…
			{:else if visibleMenus === totalMenus}
				{totalMenus} menu
			{:else}
				{visibleMenus} dari {totalMenus} menu
			{/if}
		</p>
		<!-- OUTLET SWITCHER: satu kapsul klikable ringkas dengan chevron -->
		{#if activeOutletInfo}
			<OutletChoice outlet={activeOutletInfo} onclick={onopenoutlet} />
		{/if}
	</div>
	<div class="menu-art">
		<div class="menu-art-entry motion-arrive" style:--enter-delay="80ms">
			<JuiceStillLife prioritizeLeft sizes="(max-width: 767px) 18vw, 220px" />
		</div>
	</div>
</header>

{#if showUnverifiedNotice}
	<div class="mt-3 flex items-center gap-2 text-sm font-semibold text-muted" role="status">
		<svg
			class="size-4 shrink-0 text-brand"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
		</svg>
		<p>Pesan online belum tersedia di outlet ini.</p>
	</div>
{/if}

<style>
	.menu-top {
		position: relative;
		isolation: isolate;
		display: grid;
		grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
		align-items: center;
		column-gap: 1rem;
	}
	.menu-wave {
		position: absolute;
		z-index: -1;
		left: 50%;
		bottom: 0;
		translate: -50%;
		width: 100vw;
		max-width: none;
		height: calc(100% + 1.5rem);
		background:
			linear-gradient(var(--color-cream), transparent 34%),
			linear-gradient(110deg, #fff6ed 6%, #ffe9e3 48%, #ffc7dc 89%);
		pointer-events: none;
	}
	.menu-intro {
		min-width: 0;
	}
	.menu-top h1 {
		font-size: clamp(3rem, 7.5vw, 5.8rem);
		line-height: 0.95;
		letter-spacing: -0.044em;
		color: var(--color-ink);
		margin-bottom: 1rem;
	}
	.menu-top h1 span {
		display: block;
	}
	.menu-art {
		height: clamp(13rem, 24vw, 18.5rem);
	}
	.menu-art-entry {
		height: 100%;
	}
	@supports (animation-timeline: view()) {
		@media (prefers-reduced-motion: no-preference) {
			.menu-art {
				animation: lift-away ease-in both;
				animation-timeline: view();
				animation-range: exit 0% exit 90%;
			}
		}
	}
	@keyframes lift-away {
		to {
			transform: translateY(-16%) rotate(4deg) scale(0.95);
			opacity: 0;
		}
	}
	@media (max-width: 767px) {
		.menu-top {
			gap: 0;
			grid-template-columns: 1.25fr 1fr;
		}
		.menu-top h1 {
			font-size: clamp(2.15rem, 7.55vw, 3.9rem);
			margin: 0;
		}
		.menu-art {
			height: clamp(8rem, 29vw, 13rem);
		}
	}
	@media (max-width: 639px) {
		.menu-top {
			grid-template-columns: 1.38fr 1fr;
		}
		.menu-top h1 {
			font-size: clamp(1.95rem, 8.5vw, 2.55rem);
		}
		.menu-intro {
			display: contents;
		}
		.menu-top :global(.outlet-choice) {
			grid-row: 2;
			grid-column: 1/-1;
			justify-self: start;
		}
		.menu-art {
			grid-row: 1;
			grid-column: 2;
			height: 33vw;
		}
	}
</style>
