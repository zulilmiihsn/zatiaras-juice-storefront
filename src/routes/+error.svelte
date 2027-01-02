<script lang="ts">
	import { page } from '$app/state';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	const notFound = $derived(page.status === 404);
	const retryable = $derived(page.status >= 500);
	const title = $derived(notFound ? 'Halaman tidak ditemukan' : 'Halaman belum bisa dibuka');
</script>

<svelte:head>
	<title>{title} | Zatiaras Juice</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<section class="error-stage overflow-clip" aria-labelledby="error-title">
	<div class="error-grid mx-auto grid max-w-6xl items-center">
		<div class="error-copy">
			<h1 id="error-title" class="error-title motion-title font-editorial font-extrabold text-ink">
				<span class="sr-only">{page.status} · {title}: </span>
				{#if notFound}
					Ups, salah <em class="inline-block whitespace-nowrap text-brand not-italic">belok</em>
				{:else}
					Oke, <em class="inline-block whitespace-nowrap text-brand not-italic">sebentar</em>
				{/if}
			</h1>
			<p class="error-lead motion-arrive mt-4 max-w-[32ch] text-muted">
				{notFound
					? 'Tautannya nyasar, tapi yang segar-segar masih ada di menu'
					: 'Halaman ini belum bisa tampil sekarang — coba lagi sebentar atau lanjut lihat menu'}
			</p>
			<nav class="mt-[clamp(1.05rem,2.8vw,1.65rem)]" aria-label="Lanjut dari halaman ini">
				<div class="flex flex-wrap gap-[0.55rem]">
					{#if retryable}
						<a
							href={page.url.href}
							data-sveltekit-reload
							class="error-btn error-primary tap-scale inline-flex min-h-12 items-center justify-center gap-[0.6rem] rounded-full border font-extrabold"
						>
							Muat ulang <ArrowIcon />
						</a>
						<a
							href="/menu"
							class="error-btn error-secondary tap-scale inline-flex min-h-12 items-center justify-center gap-[0.6rem] rounded-full border font-extrabold"
						>
							Lihat Menu
						</a>
					{:else}
						<a
							href="/menu"
							class="error-btn error-primary tap-scale inline-flex min-h-12 items-center justify-center gap-[0.6rem] rounded-full border font-extrabold"
						>
							Lihat Menu <ArrowIcon />
						</a>
						<a
							href="/"
							class="error-btn error-secondary tap-scale inline-flex min-h-12 items-center justify-center gap-[0.6rem] rounded-full border font-extrabold"
						>
							Ke Beranda
						</a>
					{/if}
				</div>
				<a
					href="/locations"
					class="mt-[0.35rem] inline-flex min-h-11 items-center gap-[0.4rem] text-[0.8rem] font-bold text-brand-dark underline underline-offset-[0.23em]"
				>
					<svg
						class="w-[1.15rem] flex-none"
						viewBox="0 0 20 20"
						fill="none"
						stroke="currentColor"
						stroke-width="1.65"
						aria-hidden="true"
					>
						<path d="M16 8.25c0 4.05-6 8-6 8s-6-3.95-6-8a6 6 0 1 1 12 0Z" />
						<circle cx="10" cy="8.25" r="2" />
					</svg>
					Cari outlet Zatiaras
				</a>
			</nav>
		</div>

		<div class="error-art relative isolate justify-self-center select-none" aria-hidden="true">
			<div class="poster-blob absolute"></div>
			<div class="poster-orbit absolute rounded-full"></div>
			<span class="poster-code absolute text-brand">{page.status}</span>
			<svg
				class="poster-spark spark-one absolute w-[8%] stroke-current text-brand"
				viewBox="0 0 48 48"
				fill="none"
			>
				<path d="M24 4c0 12-8 20-20 20 12 0 20 8 20 20 0-12 8-20 20-20-12 0-20-8-20-20Z" />
			</svg>
			<svg
				class="poster-spark spark-two absolute w-[5%] stroke-current text-brand"
				viewBox="0 0 48 48"
				fill="none"
			>
				<path d="M24 4c0 12-8 20-20 20 12 0 20 8 20 20 0-12 8-20 20-20-12 0-20-8-20-20Z" />
			</svg>
			<img
				class="poster-cup absolute object-contain"
				src="/images/assortment/mango-480.webp"
				alt=""
				width="480"
				height="480"
				fetchpriority="high"
			/>
			<span class="poster-note absolute rounded-full border border-ink bg-cream font-extrabold">
				{notFound ? 'SALAH BELOK!' : 'COBA LAGI, YA!'}
			</span>
		</div>
	</div>
</section>

<style>
	.error-stage {
		background: radial-gradient(ellipse at 85% 30%, #ffeaf1 0, transparent 52%), var(--color-cream);
		padding: clamp(1.25rem, 4.2vw, 4rem) clamp(1rem, 4vw, 2rem) clamp(2.75rem, 6vw, 5.5rem);
	}
	.error-grid {
		grid-template-areas: 'art' 'copy';
		gap: clamp(0.6rem, 3vw, 2.75rem);
	}
	.error-copy {
		grid-area: copy;
	}
	.error-title {
		font-size: clamp(3.05rem, 8.3vw, 6.1rem);
		line-height: 0.95;
		letter-spacing: -0.025em;
		text-wrap: initial;
	}
	.error-lead {
		font-size: clamp(0.94rem, 1.5vw, 1.1rem);
		line-height: 1.65;
	}
	.error-btn {
		padding: 0.62rem clamp(0.9rem, 3vw, 1.4rem);
		font-size: 0.86rem;
	}
	.error-primary {
		border-color: var(--color-brand);
		background: var(--color-brand);
		color: var(--color-ink);
	}
	.error-primary:hover {
		border-color: var(--color-brand-hover);
		background: var(--color-brand-hover);
		color: white;
	}
	.error-secondary {
		border-color: var(--color-ink);
		color: var(--color-ink);
	}
	.error-secondary:hover {
		background: var(--color-ink);
		color: var(--color-cream);
	}
	.error-art {
		grid-area: art;
		width: min(100%, 31rem);
		aspect-ratio: 1.6;
		container-type: inline-size;
	}
	.poster-blob {
		inset: 8% 6% 8% 5%;
		border-radius: 49% 51% 38% 62% / 51% 49% 51% 49%;
		background: linear-gradient(145deg, #fff1f7, #ffd7e7 75%);
		transform: rotate(-10deg);
	}
	.poster-orbit {
		inset: 24% 3% 18% 4%;
		border: 1px dashed rgb(184 0 87 / 0.36);
		transform: rotate(-16deg);
	}
	.poster-code {
		inset: 48% auto auto 50%;
		font: 800 clamp(6rem, 39cqi, 12.25rem) / 0.8 var(--font-editorial);
		letter-spacing: -0.055em;
		text-shadow: 0 0.038em 0 #ffc0d9;
		transform: translate(-50%, -50%) rotate(-10deg);
	}
	.poster-cup {
		inset: 4% 29% 0;
		width: 42%;
		height: 90%;
		filter: drop-shadow(0 0.75rem 0.75rem #7a224b3d);
		transform: rotate(12deg) translate(0, 3%);
	}
	.poster-note {
		right: 1%;
		bottom: 12%;
		box-shadow: -0.15rem 0.18rem var(--color-ink);
		padding: 0.38em 0.8em;
		font-size: clamp(0.52rem, 2.5cqi, 0.8rem);
		letter-spacing: 0.08em;
		transform: rotate(8deg);
	}
	.poster-spark {
		stroke-width: 2.4;
	}
	.spark-one {
		top: 9%;
		left: 7%;
		transform: rotate(12deg);
	}
	.spark-two {
		top: 13%;
		right: 8%;
		transform: rotate(-12deg);
	}
	@media (min-width: 821px) {
		.error-grid {
			grid-template-areas: 'copy art';
			grid-template-columns: minmax(0, 0.93fr) minmax(0, 1.07fr);
			min-height: clamp(25rem, 66svh, 39rem);
		}
		.error-title {
			font-size: clamp(4rem, 7.4vw, 6.4rem);
		}
		.error-art {
			width: 100%;
			aspect-ratio: 1.24;
		}
	}
	@media (max-width: 799px) {
		.error-copy {
			width: min(100%, 31rem);
			justify-self: center;
		}
	}
	@media (forced-colors: active) {
		.error-art {
			display: none;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.poster-cup {
			animation: tilt-in 0.75s cubic-bezier(0.19, 0.84, 0.32, 1.18) backwards;
		}
		.poster-blob {
			animation: inflate 0.56s ease-out backwards;
		}
		.poster-spark {
			animation: glint 0.36s cubic-bezier(0.2, 0.9, 0.2, 1.3) 0.38s backwards;
		}
		.poster-note {
			animation: glint 0.37s cubic-bezier(0.2, 0.9, 0.2, 1.3) 0.5s backwards;
		}
	}
	@keyframes tilt-in {
		from {
			translate: 0 -8%;
			rotate: -20deg;
			opacity: 0;
		}
	}
	@keyframes inflate {
		from {
			scale: 0.75;
			rotate: 18deg;
		}
	}
	@keyframes glint {
		from {
			scale: 0.5;
			opacity: 0;
			rotate: -12deg;
		}
	}
</style>
