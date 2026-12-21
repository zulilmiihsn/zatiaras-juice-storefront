<script lang="ts">
	// Gambar produk di daftar menu, keranjang, dan pesanan: tampilkan foto produk dari POS bila ada,
	// atau placeholder cup resmi dengan nada warna rasa selama foto belum diunggah di POS.
	import { flavourFor } from '$lib/data/flavours';

	const shade = $props.id();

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
	let failedImage = $state<string>();
</script>

<div
	class="thumb {className}"
	class:dim
	class:compact
	class:catalog
	class:showcase
	style:--field={flavour.field}
	style:--tone={flavour.tone}
>
	{#if !illustrated && imageSrc && imageSrc !== failedImage}
		<img
			src={imageSrc}
			{alt}
			loading={showcase ? 'eager' : 'lazy'}
			decoding="async"
			class="catalog-photo"
			onerror={() => (failedImage = imageSrc)}
		/>
	{:else}
		<!-- Placeholder sementara (siluet gelas 543 × 900 + lockup resmi) untuk menu tanpa foto POS. -->
		<svg
			class="illustration"
			viewBox="0 0 543 900"
			fill="none"
			role={alt ? 'img' : undefined}
			aria-label={alt || undefined}
			aria-hidden={!alt}
		>
			<defs>
				<linearGradient id={shade}>
					<stop stop-color="var(--tone)" stop-opacity=".23" />
					<stop offset=".1" stop-color="white" stop-opacity=".4" />
					<stop offset=".26" stop-color="white" stop-opacity=".05" />
					<stop offset=".7" stop-color="var(--tone)" stop-opacity=".1" />
					<stop offset=".94" stop-color="var(--tone)" stop-opacity=".32" />
					<stop offset="1" stop-color="white" stop-opacity=".36" />
				</linearGradient>
				<path id={`${shade}-body`} d="M31 194H512L415 839C405 907 138 907 128 839Z" />
			</defs>
			<g stroke="white" stroke-opacity=".55" stroke-width="5">
				<use href={`#${shade}-body`} fill="var(--field)" />
				<use href={`#${shade}-body`} fill={`url(#${shade})`} />
				<path d="M131 838C144 892 399 892 412 838" stroke-opacity=".65" />
				<path d="M30 172L34 80H509L513 172Z" fill="var(--field)" />
				<path d="M30 172L34 80H509L513 172Z" fill={`url(#${shade})`} />
				<ellipse cx="271.5" cy="80" rx="237.5" ry="38" fill="var(--field)" />
				<ellipse cx="271.5" cy="80" rx="237.5" ry="38" fill="white" fill-opacity=".38" />
				<path
					d="M10 139Q10 127 31 120L30 144C42 193 501 193 513 144L512 120Q533 128 533 139V191C533 255 10 255 10 191Z"
					fill="var(--color-cream)"
					fill-opacity=".5"
				/>
				<path
					d="M10 139C10 200 533 200 533 139V191C533 255 10 255 10 191Z"
					fill={`url(#${shade})`}
				/>
			</g>
			<path d="M88 246L118 260L148 491Z" fill="white" opacity=".36" />
			<path d="M137 66V36H207V66Q172 77 137 66Z" fill="white" opacity=".42" />
			<path d="M140 41V21Q172 10 204 21V41Q172 53 140 41Z" fill="#e92122" />
			<path d="M177 24Q223 -11 288 66" stroke="#e92122" stroke-width="9" stroke-linecap="round" />
			<image href="/home/img/lockup-print.webp" x="108" y="440" width="327" height="94" />
		</svg>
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
	.thumb:has(.illustration)::before {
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
		filter: drop-shadow(3px 6px 4px color-mix(in srgb, var(--tone) 20%, transparent));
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
		:global(.group:is(:hover, :focus-within)) .thumb:has(.illustration)::before {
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
		filter: none;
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
