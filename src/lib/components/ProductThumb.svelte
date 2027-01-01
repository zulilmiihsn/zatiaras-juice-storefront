<script lang="ts">
	// Gambar produk di daftar menu, keranjang, dan pesanan: tampilkan foto produk dari POS bila ada,
	// atau placeholder cup Zatiaras sewarna rasanya (bungkus camilan untuk makanan) selama foto belum ada.
	import { flavourFor } from '$lib/data/flavours';
	import { liveMenu } from '$lib/stores/live-menu.svelte';

	let {
		slug,
		name,
		alt = '',
		class: className = '',
		dim = false,
		catalog = false,
		compact = false,
		illustrated = false,
		showcase = false,
		imageSrc
	}: {
		slug: string;
		name?: string;
		alt?: string;
		class?: string;
		dim?: boolean;
		imageSrc?: string;
		catalog?: boolean;
		compact?: boolean;
		illustrated?: boolean;
		showcase?: boolean;
	} = $props();

	const flavour = $derived(flavourFor(slug, name));
	const placeholder = $derived(liveMenu.isFood(slug) ? 'camilan' : flavour.cup);
	let failedImage = $state<string>();
	const photo = $derived(!illustrated && imageSrc !== failedImage ? imageSrc : undefined);
</script>

<div
	class="thumb {className}"
	class:dim
	class:compact
	class:catalog
	class:showcase
	class:placeholder={!photo}
	style:--field={flavour.field}
	style:--tone={flavour.tone}
>
	{#if photo}
		<img
			src={photo}
			{alt}
			loading={showcase ? 'eager' : 'lazy'}
			fetchpriority={showcase ? 'high' : undefined}
			decoding="async"
			class="catalog-photo"
			onerror={() => (failedImage = photo)}
		/>
	{:else}
		<!-- Aset dari scripts/build-product-placeholders.mjs; gambar jadi jauh lebih ringan dari SVG per kartu. -->
		<img
			src={`/images/placeholder/${placeholder}${showcase ? '-lg' : ''}.webp`}
			{alt}
			width="623"
			height="980"
			loading={catalog ? 'lazy' : 'eager'}
			fetchpriority={showcase ? 'high' : undefined}
			decoding="async"
			class="illustration"
		/>
	{/if}
</div>

<style>
	.thumb {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		overflow: hidden;
		background:
			radial-gradient(circle at 26% 18%, rgb(255 255 255 / 0.42) 0%, transparent 56%),
			radial-gradient(
				circle at 76% 92%,
				color-mix(in srgb, var(--tone) 16%, transparent) 0%,
				transparent 60%
			),
			color-mix(in srgb, var(--field) 82%, #fffbf4);
	}
	.catalog-photo {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center;
		transition: transform 420ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.catalog {
		isolation: isolate;
		background: radial-gradient(
			ellipse at 40% 18%,
			color-mix(in srgb, var(--field) 36%, var(--color-cream)),
			var(--field)
		);
	}
	/* Tanda cup resmi di atas bidang organik lembut supaya kartu tanpa foto POS tetap rapi. */
	.placeholder::before {
		content: '';
		position: absolute;
		top: 50%;
		left: 50%;
		width: 76%;
		aspect-ratio: 1;
		translate: -50% -46%;
		border-radius: 54% 46% 56% 44% / 60% 51% 49% 40%;
		background: color-mix(in srgb, var(--field) 79%, var(--tone));
		rotate: -16deg;
	}
	.illustration {
		position: absolute;
		width: 85%;
		height: 88%;
		top: 6%;
		left: 7.5%;
		object-fit: contain;
		rotate: var(--tilt, -6deg);
	}

	@media (prefers-reduced-motion: no-preference) {
		.illustration,
		.catalog::before {
			transition:
				rotate 0.48s cubic-bezier(0.2, 0.85, 0.26, 1.3),
				scale 0.36s ease-out;
		}
		:global(.group:is(:hover, :focus-within)) .illustration {
			rotate: 0deg;
			scale: 1.07;
		}
		:global(.group:is(:hover, :focus-within)) .placeholder::before {
			rotate: 7deg;
			scale: 1.05;
		}
	}
	.showcase .illustration {
		rotate: -10deg;
	}
	.thumb.compact {
		background: transparent;
		overflow: visible;
		align-items: center;
	}
	.thumb.compact::before {
		display: none;
	}
	.compact .illustration {
		inset: 0;
		width: 100%;
		height: 100%;
		padding: 0;
		rotate: none;
	}
	.compact .catalog-photo {
		height: auto;
		aspect-ratio: 4 / 5;
		border-radius: 0.65rem;
		border: 2px solid var(--color-cream);
	}
	.dim {
		filter: grayscale(1);
		opacity: 0.6;
	}
	@media (prefers-reduced-motion: no-preference) {
		:global(.group:hover) .catalog-photo {
			transform: scale(1.035);
		}
	}
</style>
