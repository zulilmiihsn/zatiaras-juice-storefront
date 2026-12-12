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

<section class="error-stage" aria-labelledby="error-title">
	<div class="error-grid">
		<div class="error-copy">
			<h1 id="error-title" class="error-title font-editorial">
				<span class="sr-only">{page.status} · {title}: </span>
				{#if notFound}
					Ups, salah <em>belok</em>
				{:else}
					Oke, <em>sebentar</em>
				{/if}
			</h1>
			<p class="error-lead">
				{notFound
					? 'Tautannya nyasar, tapi yang segar-segar masih ada di menu'
					: 'Halaman ini belum bisa tampil sekarang — coba lagi sebentar atau lanjut lihat menu'}
			</p>
			<nav class="error-actions" aria-label="Lanjut dari halaman ini">
				<div class="error-buttons">
					{#if retryable}
						<a href={page.url.href} data-sveltekit-reload class="error-primary tap-scale">
							Muat ulang <ArrowIcon />
						</a>
						<a href="/menu" class="error-secondary tap-scale">Lihat Menu</a>
					{:else}
						<a href="/menu" class="error-primary tap-scale">Lihat Menu <ArrowIcon /></a>
						<a href="/" class="error-secondary tap-scale">Ke Beranda</a>
					{/if}
				</div>
				<a href="/locations" class="error-location">
					<svg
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

		<div class="error-art" aria-hidden="true">
			<div class="poster-blob"></div>
			<div class="poster-orbit"></div>
			<span class="poster-code">{page.status}</span>
			<svg class="poster-spark spark-one" viewBox="0 0 48 48" fill="none">
				<path d="M24 4c0 12-8 20-20 20 12 0 20 8 20 20 0-12 8-20 20-20-12 0-20-8-20-20Z" />
			</svg>
			<svg class="poster-spark spark-two" viewBox="0 0 48 48" fill="none">
				<path d="M24 4c0 12-8 20-20 20 12 0 20 8 20 20 0-12 8-20 20-20-12 0-20-8-20-20Z" />
			</svg>
			<img
				class="poster-cup"
				src="/images/assortment/mango-480.webp"
				alt=""
				width="480"
				height="480"
				fetchpriority="high"
			/>
			<span class="poster-note">{notFound ? 'SALAH BELOK!' : 'COBA LAGI, YA!'}</span>
		</div>
	</div>
</section>

<style>
	.error-stage {
		overflow: clip;
		background: radial-gradient(ellipse at 85% 30%, #ffeaf1 0, transparent 52%), var(--color-cream);
		padding: clamp(1.25rem, 4.2vw, 4rem) clamp(1rem, 4vw, 2rem) clamp(2.75rem, 6vw, 5.5rem);
	}

	.error-grid {
		display: grid;
		grid-template-areas: 'art' 'copy';
		gap: clamp(0.6rem, 3vw, 2.75rem);
		align-items: center;
		max-width: 72rem;
		margin-inline: auto;
	}

	.error-copy {
		grid-area: copy;
	}

	.error-title {
		font-size: clamp(3.05rem, 8.3vw, 6.1rem);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: -0.025em;
		text-wrap: initial;
	}

	.error-title em {
		display: inline-block;
		color: var(--color-brand);
		font-style: normal;
		white-space: nowrap;
	}

	.error-lead {
		max-width: 32ch;
		margin-top: 1rem;
		color: var(--color-muted);
		font-size: clamp(0.94rem, 1.5vw, 1.1rem);
		line-height: 1.65;
	}

	.error-actions {
		margin-top: clamp(1.05rem, 2.8vw, 1.65rem);
	}

	.error-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: 0.55rem;
	}

	.error-primary,
	.error-secondary {
		display: inline-flex;
		min-height: 3rem;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		border: 1px solid transparent;
		border-radius: 10rem;
		padding: 0.62rem clamp(0.9rem, 3vw, 1.4rem);
		font-size: 0.86rem;
		font-weight: 800;
	}

	.error-primary {
		border-color: var(--color-brand);
		background: var(--color-brand);
		color: var(--color-ink);
	}

	.error-primary:hover {
		border-color: var(--color-berry);
		background: var(--color-berry);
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

	.error-location {
		display: inline-flex;
		min-height: 2.75rem;
		align-items: center;
		gap: 0.4rem;
		margin-top: 0.35rem;
		color: var(--color-berry);
		font-size: 0.8rem;
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 0.23em;
	}

	.error-location svg {
		width: 1.15rem;
		flex: none;
	}

	.error-art {
		position: relative;
		grid-area: art;
		isolation: isolate;
		width: min(100%, 31rem);
		aspect-ratio: 1.6;
		justify-self: center;
		container-type: inline-size;
		user-select: none;
	}

	.poster-blob {
		position: absolute;
		inset: 8% 6% 8% 5%;
		border-radius: 49% 51% 38% 62% / 51% 49% 51% 49%;
		background: linear-gradient(145deg, #fff1f7, #ffd7e7 75%);
		transform: rotate(-10deg);
	}

	.poster-orbit {
		position: absolute;
		inset: 24% 3% 18% 4%;
		border: 1px dashed rgb(184 0 87 / 0.36);
		border-radius: 50%;
		transform: rotate(-16deg);
	}

	.poster-code {
		position: absolute;
		inset: 48% auto auto 50%;
		color: var(--color-brand);
		font: 800 clamp(6rem, 39cqi, 12.25rem) / 0.8 var(--font-editorial);
		letter-spacing: -0.055em;
		text-shadow: 0 0.038em 0 #ffc0d9;
		transform: translate(-50%, -50%) rotate(-10deg);
	}

	.poster-cup {
		position: absolute;
		inset: 4% 29% 0;
		width: 42%;
		height: 90%;
		object-fit: contain;
		filter: drop-shadow(0 0.75rem 0.75rem #7a224b3d);
		transform: rotate(12deg) translate(0, 3%);
	}

	.poster-note {
		position: absolute;
		right: 1%;
		bottom: 12%;
		border: 1px solid var(--color-ink);
		border-radius: 10rem;
		background: var(--color-cream);
		box-shadow: -0.15rem 0.18rem var(--color-ink);
		padding: 0.38em 0.8em;
		font-size: clamp(0.52rem, 2.5cqi, 0.8rem);
		font-weight: 800;
		letter-spacing: 0.08em;
		transform: rotate(8deg);
	}

	.poster-spark {
		position: absolute;
		width: 8%;
		color: var(--color-berry);
		stroke: currentColor;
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
		width: 5%;
		transform: rotate(-12deg);
	}

	@media (min-width: 800px) {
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
</style>
