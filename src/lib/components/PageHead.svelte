<script lang="ts">
	import type { Snippet } from 'svelte';
	import KernedText from './KernedText.svelte';

	// Kepala halaman bergaya kartu "Paling Laris" di beranda: bidang warna rasa, judul stiker,
	// dan foto cup resmi yang mengintip dari bawah.
	// Warna rasa = aksen produk (Brand Guidelines: "Product owns appetite"), bukan palet baru.
	type Tint = 'avocado' | 'mango' | 'choco' | 'berry';
	type Cup = 'avocado' | 'avocado-chocolate' | 'mango';

	const TINTS: Record<Tint, { field: string; tone: string }> = {
		avocado: { field: '#cde48d', tone: '#33570c' },
		mango: { field: '#ffd56b', tone: '#b83c0a' },
		choco: { field: '#efcbb0', tone: '#6b3a1f' },
		berry: { field: '#ffd6e8', tone: '#b80057' }
	};

	let {
		title,
		intro = '',
		tint = 'berry',
		cups = [],
		top,
		children
	}: {
		title: string;
		intro?: string;
		tint?: Tint;
		/** Satu atau dua foto cup resmi, kiri lalu kanan. */
		cups?: Cup[];
		/** Isi kecil di atas judul, mis. badge jam buka. */
		top?: Snippet;
		/** Tombol atau isi tambahan di bawah kalimat pembuka. */
		children?: Snippet;
	} = $props();

	const colors = $derived(TINTS[tint]);
</script>

<header
	class="head"
	class:has-cups={cups.length > 0}
	style:--field={colors.field}
	style:--tone={colors.tone}
>
	<div class="copy">
		{#if top}<div class="top">{@render top()}</div>{/if}
		<h1 class="title title-sticker font-display" aria-label={title}>
			<KernedText text={title} />
			<svg class="spark spark-a" viewBox="0 0 24 24" aria-hidden="true"
				><path
					d="M12 0c1.2 6.6 5.4 10.8 12 12-6.6 1.2-10.8 5.4-12 12C10.8 17.4 6.6 13.2 0 12 6.6 10.8 10.8 6.6 12 0Z"
				/></svg
			>
			<svg class="spark spark-b" viewBox="0 0 24 24" aria-hidden="true"
				><path
					d="M12 0c1.2 6.6 5.4 10.8 12 12-6.6 1.2-10.8 5.4-12 12C10.8 17.4 6.6 13.2 0 12 6.6 10.8 10.8 6.6 12 0Z"
				/></svg
			>
		</h1>
		{#if intro}<p class="intro">{intro}</p>{/if}
		{#if children}<div class="actions">{@render children()}</div>{/if}
	</div>

	{#each cups as cup, i (cup + i)}
		<img
			class="cup cup-{i === 0 ? 'left' : 'right'}"
			class:solo={cups.length === 1}
			src={`/images/assortment/${cup}-480.webp`}
			alt=""
			width="480"
			height="480"
			decoding="async"
		/>
	{/each}
</header>

<style>
	.head {
		position: relative;
		isolation: isolate;
		container-type: inline-size;
		overflow: hidden;
		border-radius: 2.5rem;
		background: var(--field);
		padding: clamp(2rem, 6vw, 3.5rem) clamp(1.25rem, 5vw, 3rem);
		text-align: center;
	}
	/* Ruang untuk cup di bawah teks pada layar sempit. */
	.head.has-cups {
		padding-bottom: clamp(10rem, 44cqi, 13rem);
	}

	.copy {
		position: relative;
		z-index: 2;
		display: flex;
		flex-direction: column;
		align-items: center;
		max-width: 36rem;
		margin-inline: auto;
	}
	.top {
		margin-bottom: 1rem;
	}
	.title {
		position: relative;
		font-size: clamp(2.5rem, 12cqi, 4.75rem);
		font-weight: 800;
		line-height: 0.95;
		rotate: -2deg;
		animation: slap 620ms cubic-bezier(0.34, 1.56, 0.64, 1) 80ms backwards;
	}
	.spark {
		position: absolute;
		fill: var(--color-brand);
		stroke: #fffdf9;
		stroke-width: 2px;
		paint-order: stroke fill;
		pointer-events: none;
	}
	.spark-a {
		top: -0.45em;
		right: -0.52em;
		width: 0.42em;
		height: 0.42em;
	}
	.spark-b {
		top: 0.08em;
		right: -0.72em;
		width: 0.2em;
		height: 0.2em;
	}
	@container (max-width: 24rem) {
		.spark {
			display: none;
		}
	}
	.intro {
		margin-top: 1rem;
		max-width: 30rem;
		font-size: clamp(1rem, 2.6cqi, 1.125rem);
		line-height: 1.55;
		color: var(--color-ink);
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 1.5rem;
	}

	.cup {
		position: absolute;
		z-index: 1;
		bottom: -6%;
		width: auto;
		height: clamp(9.5rem, 46cqi, 13.5rem);
		object-fit: contain;
		filter: drop-shadow(0 14px 14px rgb(36 26 32 / 0.2));
		pointer-events: none;
		animation: float 6s ease-in-out infinite;
	}
	.cup-left {
		left: 4%;
		rotate: -9deg;
	}
	.cup-right {
		right: 4%;
		rotate: 8deg;
		animation-delay: -3s;
	}
	.cup.solo {
		left: 50%;
		right: auto;
		translate: -50% 0;
		rotate: 0deg;
	}

	/* Layar lebar: teks di tengah, cup mengapit di kiri dan kanan. */
	@container (min-width: 44rem) {
		.head.has-cups {
			padding-bottom: clamp(2rem, 6vw, 3.5rem);
		}
		.copy {
			max-width: min(27rem, calc(100% - 2 * 15rem));
		}
		/* Cup cukup kecil supaya tidak menimpa teks di tengah (dicek di 768–1280px). */
		.cup {
			bottom: -8%;
			height: min(78%, 16rem);
		}
		.cup-left {
			left: 2.5%;
		}
		.cup-right {
			right: 2.5%;
		}
		.cup.solo {
			left: auto;
			right: 4%;
			translate: none;
			rotate: 8deg;
		}
	}

	@keyframes slap {
		from {
			opacity: 0;
			scale: 1.4;
			rotate: -8deg;
		}
		55% {
			opacity: 1;
			scale: 0.95;
			rotate: 0deg;
		}
		to {
			opacity: 1;
			scale: 1;
			rotate: -2deg;
		}
	}
	@keyframes float {
		50% {
			translate: 0 -8px;
		}
	}
	.cup.solo {
		animation-name: float-solo;
	}
	@keyframes float-solo {
		50% {
			transform: translateY(-8px);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.title,
		.cup {
			animation: none;
		}
	}
	@media (forced-colors: active) {
		.spark {
			display: none;
		}
	}
</style>
