<script lang="ts">
	import { rupiah } from '$lib/core/format';
	import type { OutletId } from '$lib/core/contracts';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { posImagePath, posLineId } from '$lib/core/live-menu';
	import type { MenuCard, MenuSection } from '$lib/core/menu-sections';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { buildMenuHref, getMenuStatusBadge } from './menu-helpers';
	import './menu-catalog.css';

	interface Props {
		menuLoading: boolean;
		sections: MenuSection[];
		hasCategoryFilter: boolean;
		query: string;
		stockFilterOn: boolean;
		activeOutlet: OutletId;
		qtyBySlug: Record<string, number>;
		canOrderHere: boolean;
		onquickadd: (card: MenuCard) => void;
		onresetfilters: () => void;
	}

	let {
		menuLoading,
		sections,
		hasCategoryFilter,
		query,
		stockFilterOn,
		activeOutlet,
		qtyBySlug,
		canOrderHere,
		onquickadd,
		onresetfilters
	}: Props = $props();
</script>

<div class="menu-catalog mx-auto max-w-6xl px-4 sm:px-6">
	{#if menuLoading && sections.length === 0}
		<ul class="products mt-8 motion-safe:animate-pulse" aria-busy="true" aria-hidden="true">
			{#each Array(8).keys() as idx (idx)}
				<li class="product">
					<div class="art bg-ink/[0.06]"></div>
					<div class="space-y-2">
						<div class="h-4 w-3/4 rounded-full bg-ink/[0.08]"></div>
						<div class="h-3 w-1/2 rounded-full bg-ink/[0.05]"></div>
					</div>
					<div class="size-11 rounded-full bg-ink/[0.07]"></div>
				</li>
			{/each}
		</ul>
	{:else}
		<!-- DAFTAR MENU: dikelompokkan per kategori -->
		{#each sections as section (section.slug)}
			<section class="collection" aria-labelledby={`kat-${section.slug}`}>
				<h2
					class={['font-editorial font-extrabold', { 'sr-only': hasCategoryFilter }]}
					id={`kat-${section.slug}`}
				>
					{section.name}
				</h2>
				<ul class="products">
					{#each section.items as row, i (row.key)}
						{const item = $derived(row.website)}
						{const pos = $derived(row.pos)}
						{const status = $derived(
							item
								? liveMenu.availabilityFor(item, activeOutlet)
								: pos?.available
									? 'AVAILABLE'
									: 'SOLD_OUT'
						)}
						{const badge = $derived(getMenuStatusBadge(liveMenu.verified(activeOutlet), status))}
						{const isSoldOut = $derived(liveMenu.verified(activeOutlet) && status === 'SOLD_OUT')}
						{const price = $derived(item ? liveMenu.priceFor(item, activeOutlet) : pos?.price)}
						{const inCartQty = $derived(qtyBySlug[item?.slug ?? posLineId(row.key)] ?? 0)}
						<li style:--i={Math.min(i, 5)}>
							<article class="product group">
								<div class="art" data-drink={item?.slug}>
									<ProductThumb
										catalog
										slug={item?.slug ?? posLineId(row.key)}
										name={row.name}
										imageSrc={posImagePath(pos?.imageKey)}
										class="size-full"
										dim={isSoldOut}
									/>
									{#if inCartQty > 0}
										{#key inCartQty}
											<span class="quantity motion-pop" aria-label={`${inCartQty} di keranjang`}>
												{inCartQty}×
											</span>
										{/key}
									{/if}
								</div>
								<div class="info">
									<h3 class="font-editorial font-bold text-ink">
										{#if item}
											<a href={`/menu/${item.slug}`}>{row.name}</a>
										{:else}
											{row.name}
										{/if}
									</h3>
									{#if MENU_VERIFIED && liveMenu.verified(activeOutlet) && price !== undefined}
										<p class="price">{rupiah(price)}</p>
									{/if}
									{#if !item && pos && pos.jumboPrice !== null}
										<p class="text-xs text-muted">
											Jumbo {rupiah(pos.jumboPrice)}
										</p>
									{/if}
									{#if badge}
										<span
											class="mt-1 inline-block rounded-full border px-2 py-0.5 text-xs font-bold {badge.class}"
										>
											{badge.label}
										</span>
									{/if}
								</div>
								{#if canOrderHere && !isSoldOut}
									<button
										class="add tap-scale"
										type="button"
										aria-label={`Tambah ${row.name}`}
										aria-haspopup="dialog"
										onclick={() => onquickadd(row)}
									>
										<svg
											width="21"
											height="21"
											viewBox="0 0 20 20"
											fill="none"
											stroke="currentColor"
											stroke-width="2.4"
											stroke-linecap="round"
											aria-hidden="true"
										>
											<path d="M4 10h12M10 4v12" />
										</svg>
									</button>
								{:else if item}
									<ArrowIcon class="ml-auto size-5 shrink-0 text-muted" />
								{/if}
							</article>
						</li>
					{/each}
				</ul>
			</section>
		{:else}
			<div class="py-16 text-center">
				<p class="font-editorial text-xl font-bold [overflow-wrap:anywhere] text-ink">
					{query
						? `“${query}” tidak ditemukan`
						: stockFilterOn
							? 'Belum ada menu tersedia'
							: 'Menu sedang disiapkan'}
				</p>
				<a
					class="tap-scale mt-5 inline-flex min-h-11 items-center rounded-full bg-brand px-5 text-[1.1875rem] font-bold text-white"
					href={buildMenuHref(activeOutlet)}
					onclick={onresetfilters}
				>
					Lihat semua menu
				</a>
			</div>
		{/each}
	{/if}
</div>
