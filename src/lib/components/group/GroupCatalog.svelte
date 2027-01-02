<script lang="ts">
	import type { Outlet, OutletId } from '$lib/core/contracts';
	import { rupiah } from '$lib/core/format';
	import { MAX_GROUP_LINES, MAX_GROUP_QTY } from '$lib/group/limits';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import QuantityStepper from '$lib/components/QuantityStepper.svelte';
	import GroupCatalogTools from './GroupCatalogTools.svelte';
	import type { GroupMenuItem, GroupMenuSection } from './group-types';
	import './group-catalog.css';

	interface Props {
		outlet: Outlet | undefined;
		outletId: OutletId | '';
		locked: boolean;
		pending: boolean;
		search: string;
		sections: GroupMenuSection[];
		activeCategory: string;
		menuReady: boolean;
		menuLoading: boolean;
		visibleMenu: GroupMenuItem[];
		totalMenuCount: number;
		qty: Record<string, number>;
		selectedLineCount: number;
		cups: number;
		onpickoutlet: () => void;
		onretry: () => void;
		onupdateqty: (id: string, value: number, itemName?: string) => void;
		onresetsearch: () => void;
	}

	let {
		outlet,
		outletId,
		locked,
		pending,
		search = $bindable(),
		sections,
		activeCategory = $bindable(),
		menuReady,
		menuLoading,
		visibleMenu,
		totalMenuCount,
		qty,
		selectedLineCount,
		cups,
		onpickoutlet,
		onretry,
		onupdateqty,
		onresetsearch
	}: Props = $props();

	let catalog: HTMLElement;

	function returnToMenu() {
		// Jaga hasil cocok pertama tetap terlihat saat memfilter dari posisi jauh di bawah daftar.
		if (catalog.getBoundingClientRect().top < 0) catalog.scrollIntoView({ block: 'start' });
	}
</script>

<section bind:this={catalog} class="catalog group-catalog" id="pilihan" aria-labelledby="grp-menu">
	<GroupCatalogTools
		{outlet}
		{outletId}
		{locked}
		bind:search
		{sections}
		bind:activeCategory
		{onpickoutlet}
		onfilter={returnToMenu}
	/>
	{#if !menuReady && menuLoading}
		<p class="sr-only" role="status">Memuat menu outlet</p>
		<ul class="drinks loading" aria-hidden="true">
			{#each [1, 2, 3, 4] as row (row)}
				<li><span></span><span></span><span></span></li>
			{/each}
		</ul>
	{:else if !outletId}
		<div class="menu-message menu-pick">
			<p>Pilih outlet dulu untuk melihat menu dan harga.</p>
			<button
				type="button"
				class="menu-pick-btn tap-scale"
				aria-haspopup="dialog"
				onclick={onpickoutlet}
			>
				Pilih outlet <ArrowIcon class="size-4" />
			</button>
		</div>
	{:else if !menuReady}
		<div class="menu-message">
			<p role="status">Menu outlet belum bisa dimuat.</p>
			<button type="button" class="tap-scale" onclick={onretry}>Coba lagi</button>
		</div>
	{:else}
		<ul class="drinks">
			{#each visibleMenu as m (m.id)}
				{const n = $derived(qty[m.id] ?? 0)}
				<li class={['group', { chosen: n > 0 }]}>
					<ProductThumb
						catalog
						slug={m.id}
						name={m.name}
						imageSrc={m.imageSrc}
						class="size-[var(--thumb)] shrink-0 rounded-2xl"
					/>
					<div class="drink-copy">
						<span class="drink-name font-editorial font-bold">{m.name}</span>
						<span class="drink-price">{rupiah(m.price)} <small>/ item</small></span>
					</div>
					{#if !locked}
						<div class="ml-auto shrink-0">
							<QuantityStepper
								value={n}
								label={m.name}
								max={n || selectedLineCount < MAX_GROUP_LINES ? MAX_GROUP_QTY : 0}
								editable
								onchange={(next) => onupdateqty(m.id, next, m.name)}
							/>
						</div>
					{/if}
				</li>
			{:else}
				<li class="empty">
					{#if totalMenuCount}
						<p role="status">Menu tidak ditemukan.</p>
						<button type="button" class="tap-scale" onclick={onresetsearch}>
							Lihat semua menu
						</button>
					{:else}
						<p role="status">Belum ada menu yang tersedia di outlet ini.</p>
						<button type="button" class="tap-scale" onclick={onpickoutlet} disabled={pending}>
							Ganti outlet
						</button>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
	{#if cups}
		<div class="jump">
			<a class="tap-scale" href="#data-pemesan">
				<span>{cups} item</span>
				Lihat pesanan <ArrowIcon class="size-4" />
			</a>
		</div>
	{/if}
</section>
