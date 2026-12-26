<!-- Footer divider: the live Liquid 1 surface rises and swells as the footer scrolls into
view. The supplied wave artwork stays as the still image for reduced motion, data saver,
missing WebGL2, and before the renderer starts. -->
<script lang="ts">
	import { onMount } from 'svelte';
	import LiquidSplash from '$lib/components/LiquidSplash.svelte';

	/** #d90359, the footer colour at the bottom edge of this box. */
	const FOOTER_MAGENTA: [number, number, number] = [217 / 255, 3 / 255, 89 / 255];

	let box: HTMLDivElement | undefined = $state();
	let progress = $state(0);

	onMount(() => {
		if (!box) return;
		const el = box;
		let raf = 0;
		let active = false;
		let absTop = 0;
		let boxH = 0;
		let geomDirty = true;
		const measureGeom = () => {
			geomDirty = false;
			const rect = el.getBoundingClientRect();
			absTop = rect.top + window.scrollY;
			boxH = rect.height;
		};
		const updateProgress = () => {
			raf = 0;
			if (geomDirty) measureGeom();
			const top = absTop - window.scrollY;
			// 0 when the divider's top meets the viewport bottom, 1 once it has risen
			// about 40% of the viewport, so the swell plays out while the footer arrives.
			const travel = boxH + innerHeight * 0.4;
			progress = Math.min(1, Math.max(0, (innerHeight - top) / travel));
		};
		const schedule = () => {
			if (active && !raf) raf = requestAnimationFrame(updateProgress);
		};
		const onResize = () => {
			geomDirty = true;
			schedule();
		};
		const ro = new ResizeObserver(onResize);
		ro.observe(el);
		if (document.body) ro.observe(document.body);
		const io = new IntersectionObserver(
			([entry]) => {
				active = entry.isIntersecting;
				if (active) {
					geomDirty = true;
					schedule();
				}
			},
			{ rootMargin: '240px 0px' }
		);
		io.observe(el);
		updateProgress();
		addEventListener('scroll', schedule, { passive: true });
		addEventListener('resize', onResize, { passive: true });
		return () => {
			ro.disconnect();
			io.disconnect();
			cancelAnimationFrame(raf);
			removeEventListener('scroll', schedule);
			removeEventListener('resize', onResize);
		};
	});
</script>

<div bind:this={box} class="footer-wave relative -mb-px w-full" aria-hidden="true">
	<LiquidSplash
		{progress}
		maxLevel={1.6}
		minSwell={0.8}
		spray={false}
		dye={[0.86, 0.006, 0.27]}
		fade={{ color: FOOTER_MAGENTA, height: 0.45 }}
		class="wave"
	>
		{#snippet still()}
			<picture>
				<source type="image/avif" srcset="/images/zatiaras-wave-divider-1920.avif" />
				<img
					src="/images/zatiaras-wave-divider-1920.webp"
					width="1920"
					height="615"
					loading="lazy"
					decoding="async"
					alt=""
					class="relative left-1/2 block h-auto w-full min-w-[760px] -translate-x-1/2"
					style="mask-image: linear-gradient(to bottom, black 78%, rgb(0 0 0 / 0.896) 82.4%, rgb(0 0 0 / 0.648) 86.8%, rgb(0 0 0 / 0.352) 91.2%, rgb(0 0 0 / 0.104) 95.6%, transparent 100%)"
					fetchpriority="low"
				/>
			</picture>
		{/snippet}
	</LiquidSplash>
</div>

<style>
	/* The artwork (3840 x 1229) keeps its proportions. --footer-wave-lift, a fraction of the width,
	shortens the box so the empty top of the artwork overlaps the page above. */
	.footer-wave {
		height: calc(var(--footer-wave-width) * (1229 / 3840 - var(--footer-wave-lift, 0)));
	}
	.footer-wave :global(.wave) {
		top: auto;
		height: calc(var(--footer-wave-width) * 1229 / 3840);
	}
	/* Feather the live canvas bottom into the footer's matching #d90359 layer so color-space
	differences and subpixel rounding never draw a visible horizontal seam. */
	.footer-wave :global(canvas) {
		-webkit-mask-image: linear-gradient(
			to bottom,
			black 76%,
			rgb(0 0 0 / 0.86) 84%,
			rgb(0 0 0 / 0.48) 92%,
			rgb(0 0 0 / 0.16) 97%,
			transparent 100%
		);
		mask-image: linear-gradient(
			to bottom,
			black 76%,
			rgb(0 0 0 / 0.86) 84%,
			rgb(0 0 0 / 0.48) 92%,
			rgb(0 0 0 / 0.16) 97%,
			transparent 100%
		);
	}
</style>
