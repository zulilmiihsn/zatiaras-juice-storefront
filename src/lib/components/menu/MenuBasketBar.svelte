<script lang="ts">
	import { posImagePath, type PosCatalogItem } from '$lib/core/live-menu';
	import type { Line } from '$lib/stores/cart-logic';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { getOutlet } from '$lib/core/outlets';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { cart } from '$lib/stores/cart.svelte';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	interface Props {
		outletCatalog: PosCatalogItem[] | undefined;
		frontDrink: Line | undefined;
		backDrink: Line | undefined;
		notice: { message: string; added: boolean } | null;
	}

	let { outletCatalog, frontDrink, backDrink, notice }: Props = $props();

	const outletName = $derived(getOutlet(cart.outletId)?.name ?? cart.outletId);
	const total = $derived(
		MENU_VERIFIED && liveMenu.verified(cart.outletId) ? rupiah(cart.subtotal) : ''
	);
</script>

<aside class="basket" aria-label="Ringkasan keranjang">
	<a
		href="/cart"
		class="basket-link tap-scale"
		class:confirming={notice?.added}
		aria-label={`Lihat keranjang, ${cart.count} cup, ${outletName}${total ? ', ' + total : ''}`}
	>
		<div class="basket-art" aria-hidden="true">
			{#each [backDrink, frontDrink] as drink, index (index)}
				{#if drink}
					{@const image = outletCatalog?.find(
						(product) => product.id === drink.posProductId
					)?.imageKey}
					{#key index === 1 && notice?.added ? notice : drink.menuItemId}
						<span class="basket-cup" class:front={index === 1} class:solo={!backDrink}>
							<ProductThumb
								compact
								slug={drink.menuItemId}
								name={drink.name}
								imageSrc={posImagePath(image)}
								class="size-full"
							/>
						</span>
					{/key}
				{/if}
			{/each}
		</div>
		<div class="basket-info">
			{#if notice?.added}
				{#key notice}
					<span class="basket-added truncate">{notice.message}</span>
				{/key}
				<span class="basket-meta">Sudah masuk</span>
			{:else}
				<span class="basket-title"
					><span class="max-[410px]:hidden">Lihat&nbsp;</span>keranjang</span
				>
				<span class="basket-meta truncate">{cart.count} cup · {outletName}</span>
			{/if}
		</div>
		{#if total}
			<span class="basket-total">{total}</span>
		{/if}
		<span class="basket-arrow" aria-hidden="true">
			<ArrowIcon class="size-5" />
			<svg
				class="check"
				width="22"
				height="22"
				viewBox="0 0 20 20"
				fill="none"
				stroke="currentColor"
				stroke-width="2.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M4 10l4 4 8-9" />
			</svg>
		</span>
	</a>
</aside>

<style>
	.basket {
		position: fixed;
		z-index: 30;
		left: 0;
		right: 0;
		margin-inline: auto;
		width: min(28rem, 100% - 2rem);
		bottom: calc(1rem + env(safe-area-inset-bottom));
	}
	.basket-link {
		display: flex;
		position: relative;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem 1.125rem 0.75rem 6.375rem;
		min-height: 4.625rem;
		border-radius: 1.625rem;
		color: white;
		font-variant-numeric: tabular-nums;
		background:
			radial-gradient(ellipse 26% 125% at 7% 0%, #ff72b1, transparent), var(--color-brand);
		box-shadow:
			inset 0 2px 0 #ffffff35,
			0 10px 24px -10px rgb(255 16 129 / 48%);
	}
	.basket-art {
		position: absolute;
		pointer-events: none;
		bottom: 0.4rem;
		left: 0.75rem;
		width: 4.75rem;
		height: 5.875rem;
		filter: drop-shadow(2px 5px 4px #7805304d);
	}
	.basket-cup {
		position: absolute;
		inset: auto auto 0 0;
		width: 68%;
		height: 90%;
		rotate: -11deg;
	}
	.basket-cup.front {
		left: 30%;
		width: 73%;
		height: 100%;
		rotate: 10deg;
	}
	.basket-cup.solo {
		left: 14%;
		rotate: -7deg;
	}
	.basket-info {
		flex: 1;
		display: grid;
		min-width: 0;
		gap: 0.2rem;
		line-height: 1.15;
	}
	.basket-added,
	.basket-title,
	.basket-total {
		font-size: 1.1875rem;
		font-weight: 800;
		letter-spacing: -0.035em;
	}
	.basket-meta {
		font-size: 0.8125rem;
		font-weight: 750;
		color: inherit;
		text-shadow: 0 1px 2px rgb(94 0 44 / 65%);
	}
	.basket-total {
		flex: none;
		white-space: nowrap;
	}
	.basket-arrow {
		display: grid;
		place-items: center;
		flex: none;
	}
	.basket-arrow :global(svg) {
		grid-area: 1/1;
	}
	.basket-arrow .check,
	.confirming .basket-arrow :global(svg:not(.check)) {
		opacity: 0;
		transform: translateY(0.35rem) scale(0.85);
	}
	.confirming .basket-arrow .check {
		opacity: 1;
		transform: none;
	}
	@media (max-width: 460px) {
		.basket {
			width: calc(100% - 1.5rem);
		}
		.basket-link {
			gap: 0.45rem;
			min-height: 4.25rem;
			border-radius: 1.375rem;
			padding: 0.6rem 0.875rem 0.6rem 4.85rem;
		}
		.basket-art {
			left: 0.5rem;
			width: 3.65rem;
			height: 4.625rem;
		}
		.basket-title::first-letter {
			text-transform: uppercase;
		}
		.basket-meta {
			font-size: 0.75rem;
		}
	}
	@media (max-width: 360px) {
		.basket-link {
			padding-inline: 3.7rem 0.65rem;
			gap: 0.375rem;
		}
		.basket-cup:not(.front) {
			display: none;
		}
		.basket-cup.front {
			left: 0;
			rotate: -7deg;
		}
	}
	@media (prefers-reduced-motion: no-preference) {
		.basket,
		.basket-added,
		.basket-title {
			animation: basket-entry 0.32s cubic-bezier(0.2, 0.8, 0.24, 1) backwards;
		}
		.confirming .basket-cup.front {
			animation: cup-arrive 0.56s cubic-bezier(0.24, 0.86, 0.32, 1.15) backwards;
		}
		.basket-arrow :global(svg) {
			transition:
				transform 0.28s ease-out,
				opacity 0.18s ease-out;
		}
		.basket-link:not(.confirming):is(:hover, :focus-visible)
			.basket-arrow
			:global(svg:not(.check)) {
			transform: translateX(2px);
		}
	}
	@keyframes basket-entry {
		from {
			opacity: 0.72;
			transform: translateY(8px);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@keyframes cup-arrive {
		from {
			opacity: 0;
			transform: translateY(12px) rotate(-12deg) scale(0.85);
		}
		65% {
			transform: translateY(-6px) rotate(4deg);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}
	@media (forced-colors: active) {
		.basket-link {
			border: 2px solid LinkText;
		}
	}
</style>
