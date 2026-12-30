<script lang="ts">
	import { onMount } from 'svelte';
	let scene: HTMLDivElement;
	let {
		lead = 'alpukat',
		prioritizeLeft = false,
		sizes = '(max-width: 767px) 40vw, 250px'
	}: {
		lead?: 'alpukat' | 'mangga' | 'stroberi';
		prioritizeLeft?: boolean;
		/** Lebar tampil gelas, supaya layar kecil tidak mengunduh gambar besar. */
		sizes?: string;
	} = $props();
	const left = $derived(lead === 'mangga' ? 'alpukat' : 'mangga');
	const right = $derived(lead === 'stroberi' ? 'alpukat' : 'stroberi');
	onMount(() => {
		const host = scene.closest<HTMLElement>('.scene-host');
		if (!host) return;
		const motion = matchMedia(
			'(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
		);
		function move(event: PointerEvent) {
			if (!motion.matches || event.pointerType !== 'mouse') return;
			const bounds = scene.getBoundingClientRect();
			const x = (event.clientX - bounds.left) / bounds.width - 0.5;
			const y = (event.clientY - bounds.top) / bounds.height - 0.5;
			scene.style.setProperty('--drift-x', Math.min(1, Math.max(-1, x * 2)) * 10 + 'px');
			scene.style.setProperty('--drift-y', Math.min(1, Math.max(-1, y * 2)) * 7 + 'px');
		}
		function reset() {
			scene.style.removeProperty('--drift-x');
			scene.style.removeProperty('--drift-y');
		}
		host.addEventListener('pointermove', move);
		host.addEventListener('pointerleave', reset);
		motion.addEventListener('change', reset);
		return () => {
			host.removeEventListener('pointermove', move);
			host.removeEventListener('pointerleave', reset);
			motion.removeEventListener('change', reset);
		};
	});
</script>

<div bind:this={scene} class="still-life" aria-hidden="true">
	<div class="glow"></div>
	<img
		class="cup left"
		src="/home/img/cup-{left}.webp"
		srcset="/images/decor/cup-{left}-240.webp 240w, /images/decor/cup-{left}-360.webp 360w, /home/img/cup-{left}.webp 543w"
		{sizes}
		alt=""
		fetchpriority={prioritizeLeft ? 'high' : 'low'}
	/>
	<img
		class="cup right"
		src="/home/img/cup-{right}.webp"
		srcset="/images/decor/cup-{right}-240.webp 240w, /images/decor/cup-{right}-360.webp 360w, /home/img/cup-{right}.webp 543w"
		{sizes}
		alt=""
		fetchpriority="low"
	/>
	<img
		class="cup lead"
		src="/home/img/cup-{lead}.webp"
		srcset="/images/decor/cup-{lead}-240.webp 240w, /images/decor/cup-{lead}-360.webp 360w, /home/img/cup-{lead}.webp 543w"
		{sizes}
		alt=""
	/>
	<img
		class="citrus"
		src="/images/decor/citrus-360.webp"
		srcset="/images/decor/citrus-240.webp 240w, /images/decor/citrus-360.webp 360w"
		{sizes}
		alt=""
		fetchpriority="low"
	/>
	<img
		class="berry"
		src="/images/decor/strawberry-360.webp"
		srcset="/images/decor/strawberry-240.webp 240w, /images/decor/strawberry-360.webp 360w"
		{sizes}
		alt=""
		fetchpriority="low"
	/>
	<img
		class="leaf"
		src="/images/decor/leaf-360.webp"
		srcset="/images/decor/leaf-240.webp 240w, /images/decor/leaf-360.webp 360w"
		{sizes}
		alt=""
		fetchpriority="low"
	/>
</div>

<style>
	.still-life {
		position: relative;
		isolation: isolate;
		height: 100%;
		width: 100%;
		pointer-events: none;
	}
	.glow {
		position: absolute;
		inset: 7% -6% -3%;
		background: radial-gradient(closest-side, var(--scene-light, #ffd5e6), transparent);
	}
	.still-life::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 6%;
		width: 88%;
		height: 14%;
		z-index: -1;
		background: radial-gradient(closest-side, rgb(85 28 24 / 18%), transparent);
	}
	img {
		position: absolute;
		object-fit: contain;
		height: auto;
		filter: drop-shadow(0 10px 9px rgb(78 37 12 / 14%));
	}
	.cup {
		width: 39%;
		height: 77%;
		top: 10%;
	}
	.left {
		left: 8%;
		rotate: -17deg;
	}
	.right {
		right: 9%;
		rotate: 17deg;
	}
	.lead {
		left: 29%;
		top: 2%;
		width: 42%;
		height: 90%;
		rotate: -4deg;
	}
	.citrus {
		width: 22%;
		left: 13%;
		bottom: 3%;
		rotate: -25deg;
	}
	.berry {
		width: 18%;
		right: 19%;
		bottom: 2%;
		rotate: 18deg;
	}
	.leaf {
		width: 13%;
		right: 3%;
		top: 2%;
		rotate: 18deg;
	}
	@media (prefers-reduced-motion: no-preference) {
		img {
			animation: rise 680ms cubic-bezier(0.19, 1, 0.22, 1) backwards;
			transition:
				translate 600ms cubic-bezier(0.2, 0.82, 0.22, 1),
				rotate 650ms cubic-bezier(0.2, 0.85, 0.26, 1.25);
		}
		.lead {
			animation-delay: 60ms;
		}
		.berry,
		.citrus,
		.leaf {
			animation-delay: 120ms;
		}
		:global(.scene-host:hover) .left {
			rotate: -22deg;
			translate: -4% -2%;
		}
		:global(.scene-host:hover) .right {
			rotate: 22deg;
			translate: 4% -2%;
		}
		:global(.scene-host:hover) .lead {
			rotate: 1deg;
			translate: 0 -4%;
		}
		:global(.scene-host:hover) .leaf {
			translate: 8% -9%;
			rotate: 32deg;
		}
	}
	@media (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference) {
		:global(.scene-host:hover) .lead {
			translate: var(--drift-x, 0px) calc(-4% + var(--drift-y, 0px));
		}
		.berry,
		.citrus {
			translate: calc(var(--drift-x, 0px) * 1.65) calc(var(--drift-y, 0px) * 1.65);
		}
		:global(.scene-host:hover) .leaf {
			translate: calc(8% - var(--drift-x, 0px)) calc(-9% - var(--drift-y, 0px));
		}
	}
	@keyframes rise {
		from {
			opacity: 0;
			transform: translateY(14%) scale(0.88);
		}
	}
</style>
