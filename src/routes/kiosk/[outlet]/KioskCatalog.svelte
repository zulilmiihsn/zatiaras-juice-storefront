<script lang="ts">
	import { posImagePath, posLineId } from '$lib/core/live-menu';
	import type { MenuCard, MenuSection } from '$lib/core/menu-sections';
	import { rupiah } from '$lib/core/whatsapp-order';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	interface Props {
		search: string;
		ready: boolean;
		loading: boolean;
		sections: MenuSection[];
		locked: boolean;
		cups: number;
		onretry: () => void;
		onselect: (card: MenuCard) => void;
		onshowticket: () => void;
	}

	let {
		search = $bindable(),
		ready,
		loading,
		sections,
		locked,
		cups,
		onretry,
		onselect,
		onshowticket
	}: Props = $props();
</script>

<section class="catalog" aria-labelledby="menu-title">
	<h1 id="menu-title" class="font-editorial">Pilih <span>minuman</span></h1>
	<input
		class="form-control search"
		type="search"
		placeholder="Cari minuman"
		aria-label="Cari minuman"
		bind:value={search}
	/>
	{#if !ready && loading}
		<p role="status">Memuat menu…</p>
	{:else if !ready}
		<p role="status">Menu outlet belum tersedia.</p>
		<button class="retry" type="button" onclick={onretry}>Coba lagi</button>
	{:else}
		{#each sections as section (section.slug)}
			<h2 class="font-editorial">{section.name}</h2>
			<div class="grid-list">
				{#each section.items as card (card.key)}
					{#if card.pos}
						<button
							type="button"
							class="drink tap-scale"
							disabled={locked}
							aria-label={'Pilih ' + card.name}
							onclick={() => onselect(card)}
						>
							<ProductThumb
								catalog
								slug={card.website?.slug ?? posLineId(card.pos.id)}
								name={card.name}
								imageSrc={posImagePath(card.pos.imageKey)}
								class="h-full w-full rounded-2xl"
							/>
							<span class="drink-info"
								><strong class="font-editorial">{card.name}</strong><span
									>{rupiah(card.pos.price)}</span
								></span
							>
							<span class="plus" aria-hidden="true">+</span>
						</button>
					{/if}
				{/each}
			</div>
		{:else}
			<p role="status">
				{search.trim() ? 'Minuman tidak ditemukan.' : 'Belum ada minuman yang tersedia.'}
			</p>
		{/each}
	{/if}
	{#if cups}
		<div class="jump">
			<button class="primary tap-scale" type="button" onclick={onshowticket}>
				Lihat pesanan · {cups} cup <ArrowIcon class="size-4" />
			</button>
		</div>
	{/if}
</section>

<style>
	.primary {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		width: 100%;
		border-radius: 4rem;
		background: var(--color-brand);
		font-size: 1.1rem;
		font-weight: 800;
		justify-content: center;
		color: white;
		min-height: 3.25rem;
	}
	.retry {
		font-weight: 750;
		color: var(--color-brand-dark);
		font-size: 0.875rem;
		min-height: 44px;
	}
	h1,
	h2,
	.drink-info strong {
		line-height: 1.05;
		font-weight: 800;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
	}
	h1 {
		font-size: clamp(2.35rem, 5vw, 4.2rem);
	}
	h1 span {
		color: var(--color-brand);
	}
	h2 {
		font-size: clamp(1.45rem, 2.5vw, 1.8rem);
	}
	.search {
		margin: 1rem 0 0.5rem;
		border-radius: 3rem;
	}
	.catalog h2 {
		margin: 1.15rem 0 0.8rem;
	}
	.grid-list {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1.25rem 0.9rem;
	}
	.drink {
		min-width: 0;
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 0.55rem;
		text-align: left;
		align-items: center;
		content-visibility: auto;
		contain-intrinsic-height: auto 14rem;
		overflow-clip-margin: 10px;
	}
	.drink :global(.thumb) {
		aspect-ratio: 1.22;
	}
	.drink-info {
		display: grid;
		gap: 0.2rem;
		padding-right: 2rem;
		font-weight: 650;
		font-size: 0.875rem;
	}
	.drink-info strong {
		font-size: 1.06rem;
	}
	.plus {
		position: absolute;
		bottom: 0.25rem;
		right: 0;
		display: grid;
		place-items: center;
		width: 1.8rem;
		aspect-ratio: 1;
		border-radius: 50%;
		font-size: 1.3rem;
		line-height: 1;
		background: var(--color-brand);
		color: white;
	}
	.jump {
		display: none;
	}
	@media (max-width: 1050px) {
		.grid-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (max-width: 820px) {
		.jump {
			display: block;
			position: sticky;
			bottom: 0;
			margin-top: 1rem;
			padding-block: 0.5rem calc(0.5rem + env(safe-area-inset-bottom));
			background: linear-gradient(transparent, var(--color-cream) 40%);
		}
		.catalog {
			min-width: 0;
		}
		.drink-info strong {
			font-size: 0.99rem;
		}
	}
</style>
