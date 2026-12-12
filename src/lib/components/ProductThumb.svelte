<script lang="ts">
	// Gambar produk di daftar menu, keranjang, dan pesanan: bidang warna rasa, lalu foto produk resmi
	// bila ada, atau tanda cup resmi dengan nada warna rasanya (seperti panel kategori di beranda).
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import { flavourFor } from '$lib/data/flavours';

	let {
		slug,
		alt = '',
		class: className = '',
		dim = false,
		imageSrc
	}: { slug: string; alt?: string; class?: string; dim?: boolean; imageSrc?: string } = $props();

	const flavour = $derived(flavourFor(slug));
	let failedImage = $state<string>();
</script>

<div
	class="thumb {className}"
	class:dim
	style:--field={flavour.field}
	style:--tone={flavour.tone}
	style:--cup={`url("${zcup}")`}
>
	{#if imageSrc && imageSrc !== failedImage}
		<img
			src={imageSrc}
			{alt}
			loading="lazy"
			decoding="async"
			class="catalog-photo"
			onerror={() => (failedImage = imageSrc)}
		/>
	{:else if flavour.image}
		<img
			src={`/images/assortment/${flavour.image}-480.webp`}
			{alt}
			loading="lazy"
			decoding="async"
			class="photo"
		/>
	{:else}
		<span class="cup" role={alt ? 'img' : undefined} aria-label={alt || undefined}></span>
	{/if}
</div>

<style>
	.thumb {
		position: relative;
		display: flex;
		align-items: flex-end;
		justify-content: center;
		overflow: hidden;
		background: var(--field);
	}
	.catalog-photo {
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center;
	}
	.photo {
		width: 100%;
		height: 100%;
		object-fit: contain;
		object-position: bottom center;
		padding-top: 6%;
		filter: drop-shadow(0 10px 10px rgb(36 26 32 / 0.18));
		transition: transform 400ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	/* Tanda cup resmi, satu warna, nada rasa yang dicampur dengan bidangnya. */
	.cup {
		align-self: center;
		width: 54%;
		aspect-ratio: 1;
		background: color-mix(in srgb, var(--tone) 78%, var(--field));
		mask: var(--cup) center / contain no-repeat;
		-webkit-mask: var(--cup) center / contain no-repeat;
		transition: transform 400ms cubic-bezier(0.22, 1, 0.36, 1);
	}
	.dim {
		filter: grayscale(1);
		opacity: 0.6;
	}
	:global(.group:hover) .photo,
	:global(.group:hover) .cup {
		transform: translateY(-4px) scale(1.04);
	}
	@media (prefers-reduced-motion: reduce) {
		.photo,
		.cup {
			transition: none;
		}
		:global(.group:hover) .photo,
		:global(.group:hover) .cup {
			transform: none;
		}
	}
	@media (forced-colors: active) {
		.cup {
			background: CanvasText;
		}
	}
</style>
