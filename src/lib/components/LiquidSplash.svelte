<!-- Interactive WebGL2 liquid splash renderer (1D wave line, colliding swells, splash surface)
with static picture fallback. -->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { smooth } from '$lib/liquid/splash-camera';
	import { startLiveSplash } from '$lib/liquid/splash-controller';

	let {
		progress = 0,
		anchorX = 0.75,
		anchorY = 0.86,
		size = 0.62,
		maxLevel = 7.4,
		minSwell = 0,
		spray = true,
		dye,
		fade,
		still,
		oncovered,
		class: className = ''
	}: {
		/** 0..1 scroll progress; the wave rises and covers the screen at 1. */
		progress?: number;
		/** Crown centre as a fraction of the canvas box (desktop). */
		anchorX?: number;
		/** Puddle lip as a fraction of the canvas height, minus 0.1 (desktop). */
		anchorY?: number;
		/** Crown height as a fraction of the canvas height. */
		size?: number;
		/** Liquid level at progress 1; 7.4 covers the box, lower values keep a visible surface. */
		maxLevel?: number;
		/** Swell energy floor (0..1), so the surface keeps rolling at any scroll position. */
		minSwell?: number;
		/** False keeps crests from throwing droplets. */
		spray?: boolean;
		/** Display-space liquid colour (0..1 RGB); defaults to brand pink. */
		dye?: [number, number, number];
		/** Eases the liquid into a flat colour (0..1 RGB) over this fraction of the box bottom. */
		fade?: { color: [number, number, number]; height: number };
		/** Replaces the default still image when the live renderer is unavailable. */
		still?: Snippet;
		oncovered?: (covered: boolean) => void;
		class?: string;
	} = $props();

	let canvas: HTMLCanvasElement | undefined = $state();
	let mode = $state<'pending' | 'live' | 'still'>('pending');

	const safeProgress = $derived(Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0);
	const fallbackCover = $derived(smooth(0.48, 0.82, safeProgress));

	$effect(() => {
		if (mode !== 'live') oncovered?.(fallbackCover >= 1);
	});

	onMount(() => {
		if (!canvas) return;
		const el = canvas;
		const connection = (navigator as Navigator & { connection?: { saveData?: boolean } })
			.connection;
		const coarse = matchMedia('(pointer: coarse)').matches;
		const motion = matchMedia('(prefers-reduced-motion: reduce)');
		const reduced = motion.matches;
		if (connection?.saveData || reduced) {
			mode = 'still';
			return;
		}
		// Defer WebGL2 context + shader compilation until the wave approaches the viewport
		// and scrolling pauses, so below-the-fold footers never stall active scroll frames.
		let disposed = false;
		let cleanupLive: (() => void) | null = null;
		let bootTimer: ReturnType<typeof setTimeout> | null = null;
		let lastScrollAt = 0;
		const markScrolling = () => {
			lastScrollAt = performance.now();
		};
		window.addEventListener('scroll', markScrolling, { passive: true });
		window.addEventListener('wheel', markScrolling, { passive: true });
		window.addEventListener('touchmove', markScrolling, { passive: true });

		const bootLive = async () => {
			if (disposed || cleanupLive) return;
			const cleanup = await startLiveSplash(el, {
				coarse,
				motion,
				reduced,
				getConfig: () => ({
					safeProgress,
					anchorX,
					anchorY,
					size,
					maxLevel,
					minSwell,
					spray,
					dye,
					fade,
					oncovered
				}),
				onFallback: () => {
					mode = 'still';
				}
			});
			if (disposed) cleanup?.();
			else if (cleanup) {
				mode = 'live';
				cleanupLive = cleanup;
			}
		};

		let isNear = false;
		const scheduleBoot = () => {
			if (disposed || cleanupLive || !isNear) return;
			if (bootTimer) clearTimeout(bootTimer);
			const waitIdle = () => {
				bootTimer = null;
				if (disposed || cleanupLive || !isNear) return;
				const zj = (window as unknown as { ZJ?: { lenis?: { isSmooth?: boolean } } }).ZJ;
				const idleMs = performance.now() - lastScrollAt;
				if ((zj?.lenis?.isSmooth || (lastScrollAt > 0 && idleMs < 560)) && !document.hidden) {
					bootTimer = setTimeout(waitIdle, 280);
					return;
				}
				bootObserver.disconnect();
				void bootLive();
			};
			if (lastScrollAt === 0) {
				bootObserver.disconnect();
				void bootLive();
			} else {
				bootTimer = setTimeout(waitIdle, 600);
			}
		};

		const bootObserver = new IntersectionObserver(
			([entry]) => {
				isNear = entry.isIntersecting;
				if (isNear) {
					scheduleBoot();
				} else if (bootTimer) {
					clearTimeout(bootTimer);
					bootTimer = null;
				}
			},
			{ rootMargin: '100px 0px' }
		);
		bootObserver.observe(el);

		return () => {
			disposed = true;
			if (bootTimer) clearTimeout(bootTimer);
			bootObserver.disconnect();
			window.removeEventListener('scroll', markScrolling);
			window.removeEventListener('wheel', markScrolling);
			window.removeEventListener('touchmove', markScrolling);
			cleanupLive?.();
		};
	});
</script>

<div
	class="liquid-splash pointer-events-none {className}"
	data-liquid-mode={mode}
	aria-hidden="true"
>
	<canvas
		bind:this={canvas}
		class="absolute inset-0 h-full w-full"
		class:invisible={mode !== 'live'}
	></canvas>
	{#if mode !== 'live' && still}
		{@render still()}
	{:else if mode !== 'live'}
		<picture>
			<source media="(max-aspect-ratio: 9/10)" srcset="/images/liquid1/wave-mobile.png" />
			<img
				class="still"
				src="/images/liquid1/wave-desktop.png"
				alt=""
				width="1200"
				height="750"
				loading="eager"
				decoding="async"
			/>
		</picture>
		<div class="fallback-cover" style:opacity={fallbackCover}></div>
	{/if}
</div>

<style>
	.liquid-splash {
		position: absolute;
		inset: 0;
		overflow: hidden;
	}
	.still {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: 65% bottom;
	}
	.fallback-cover {
		position: absolute;
		inset: 0;
		background: #ff1081;
	}
	@media (max-aspect-ratio: 9/10) {
		.still {
			object-position: 80% bottom;
		}
	}
</style>
