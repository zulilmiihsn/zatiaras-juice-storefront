<!-- Renderer cipratan cairan WebGL2 interaktif (garis gelombang 1D, alun bertabrakan, permukaan cipratan)
dengan fallback gambar statis. -->
<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { smooth } from '$lib/liquid/splash-camera';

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
		/** Progres scroll 0..1; gelombang naik dan menutup layar pada 1. */
		progress?: number;
		/** Pusat mahkota cipratan sebagai pecahan kotak canvas (desktop). */
		anchorX?: number;
		/** Bibir genangan sebagai pecahan tinggi canvas, dikurangi 0.1 (desktop). */
		anchorY?: number;
		/** Tinggi mahkota cipratan sebagai pecahan tinggi canvas. */
		size?: number;
		/** Tinggi cairan pada progres 1; 7.4 menutup kotak, nilai lebih rendah menyisakan permukaan yang terlihat. */
		maxLevel?: number;
		/** Batas bawah energi alun (0..1), supaya permukaan terus bergulung di posisi scroll mana pun. */
		minSwell?: number;
		/** False membuat puncak gelombang tidak melempar tetesan. */
		spray?: boolean;
		/** Warna cairan di display space (RGB 0..1); default pink brand. */
		dye?: [number, number, number];
		/** Meluruhkan cairan ke warna rata (RGB 0..1) sepanjang pecahan bagian bawah kotak ini. */
		fade?: { color: [number, number, number]; height: number };
		/** Mengganti gambar diam default saat renderer hidup tidak tersedia. */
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
		// Tunda context WebGL2 + kompilasi shader sampai gelombang mendekati viewport
		// dan scroll berhenti, supaya footer di bawah layar tidak pernah menghambat frame scroll aktif.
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
			// Mesin cairan hanya diunduh saat gelombang mendekati layar, bukan di setiap halaman.
			const engine = await import('$lib/liquid/splash-controller').catch(() => null);
			if (disposed) return;
			if (!engine) {
				mode = 'still';
				return;
			}
			const cleanup = await engine.startLiveSplash(el, {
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
		class={['absolute inset-0 h-full w-full', { invisible: mode !== 'live' }]}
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
