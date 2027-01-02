<script lang="ts">
	// Harga produk di tiap outlet dan menu lain sekategori, di bawah pilihan pesanan.
	import type { OutletId } from '$lib/core/contracts';
	import { rupiah } from '$lib/core/format';
	import { MENU, type PublicMenuItem } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';

	interface Branch {
		id: OutletId;
		name: string;
		city: string;
		path: string;
		price: number;
		jumboPrice: number | null;
		available: boolean;
	}
	let {
		item,
		outlet,
		branches
	}: { item: PublicMenuItem; outlet: OutletId; branches: Branch[] | Promise<Branch[]> } = $props();

	// Mulai dari produk sesudahnya supaya semua produk mendapat tautan, bukan hanya yang teratas.
	const related = $derived.by(() => {
		const at = MENU.indexOf(item);
		return [...MENU.slice(at + 1), ...MENU.slice(0, at)]
			.filter(
				(menu) =>
					menu.category === item.category &&
					(!liveMenu.verified(outlet) || liveMenu.productIdFor(menu, outlet))
			)
			.slice(0, 4);
	});
</script>

<div class="more">
	{#await branches then rows}
		{#if rows.length}
			<section aria-labelledby="harga-outlet">
				<h2 class="font-editorial font-extrabold" id="harga-outlet">Harga per outlet</h2>
				<ul class="prices">
					{#each rows as row (row.id)}
						<li>
							<a class="tap-scale" href={row.path}>
								<span><strong>{row.name}</strong>, {row.city}</span>
								<span class="amount tabular-nums">
									{#if row.available}
										{rupiah(row.price)}{#if row.jumboPrice}<small>
												Jumbo {rupiah(row.jumboPrice)}
											</small>{/if}
									{:else}
										Habis
									{/if}
								</span>
								<ArrowIcon class="size-4" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/await}
	{#if related.length}
		<section aria-labelledby="menu-serupa">
			<h2 class="font-editorial font-extrabold" id="menu-serupa">Coba juga</h2>
			<ul class="related">
				{#each related as menu (menu.slug)}
					<li>
						<a class="tap-scale" href={`/menu/${menu.slug}`}>
							<ProductThumb catalog slug={menu.slug} name={menu.name} class="related-thumb" />
							<span>{liveMenu.nameFor(menu, outlet)}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</div>

<style>
	.more {
		display: grid;
		grid-template-columns: minmax(0, 1.08fr) minmax(0, 1fr);
		gap: clamp(1.75rem, 5vw, 4.25rem);
		margin-top: clamp(1.75rem, 5vw, 3.5rem);
	}
	h2 {
		font-size: clamp(1.35rem, 2.6vw, 1.9rem);
		line-height: 1.1;
		margin-bottom: 0.6rem;
	}
	.prices li + li {
		border-top: 1px solid var(--color-line);
	}
	.prices a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3.25rem;
		font-size: 0.92rem;
	}
	.amount {
		margin-left: auto;
		text-align: right;
		font-weight: 800;
		color: var(--color-brand-dark);
	}
	.amount small {
		display: block;
		font-weight: 600;
		color: var(--color-muted);
	}
	.related {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.75rem;
	}
	.related a {
		display: grid;
		gap: 0.5rem;
		text-align: center;
		font-size: 0.82rem;
		font-weight: 700;
		line-height: 1.25;
	}
	.related :global(.related-thumb) {
		width: 100%;
		aspect-ratio: 1;
		border-radius: 1.25rem;
	}
	@media (max-width: 767px) {
		.more {
			grid-template-columns: 1fr;
		}
	}
</style>
