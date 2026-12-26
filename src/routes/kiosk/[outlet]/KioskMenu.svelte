<script lang="ts">
	import { onMount } from 'svelte';
	import type { Outlet } from '$lib/core/contracts';
	import { posImagePath, posLineId } from '$lib/core/live-menu';
	import { filterMenuSections, menuSections, type MenuCard } from '$lib/core/menu-sections';
	import { jumboEligible, type DrinkExtras, type ItemOptions } from '$lib/core/options';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { setQty, subtotal, type Line } from '$lib/stores/cart-logic';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import ItemOptionsSheet from '$lib/components/ItemOptionsSheet.svelte';
	import KioskCatalog from './KioskCatalog.svelte';
	import KioskTicket from './KioskTicket.svelte';
	import { addKioskCardLine, setupTabletIdleWatch, submitKioskOrder } from './kiosk-menu';

	let {
		outlet,
		sessionId,
		tablet,
		menuProof
	}: {
		outlet: Outlet;
		sessionId: string;
		tablet: boolean;
		menuProof: string;
	} = $props();

	let idlePrompt = $state<HTMLDialogElement>();
	let search = $state('');
	let name = $state('');
	let lines = $state<Line[]>([]);
	let selected = $state<MenuCard>();
	let sending = $state(false);
	let uncertain = $state(false);
	let problem = $state('');
	let ticketView: KioskTicket;
	const locked = $derived(sending || uncertain);
	const catalog = $derived(liveMenu.catalogFor(outlet.id));
	const ready = $derived(MENU_VERIFIED && liveMenu.verified(outlet.id) && !!catalog);
	const sections = $derived(
		filterMenuSections(menuSections(catalog ?? []), { query: search, availableOnly: true })
	);
	const cups = $derived(lines.reduce((n, line) => n + line.qty, 0));
	const total = $derived(subtotal(lines));
	const idleUrl = $derived('/kiosk/' + outlet.id + '?tablet=1');

	onMount(() => {
		const close = liveMenu.watch(outlet.id);
		void liveMenu.ensure(outlet.id, true);
		return () => close?.();
	});

	// Hanya tablet bersama yang harus mengosongkan keranjang terbengkalai. Refresh di background tidak pernah dihitung sebagai input.
	onMount(() => {
		if (!tablet) return;
		return setupTabletIdleWatch({
			idleUrl: () => idleUrl,
			isSending: () => sending,
			getPrompt: () => idlePrompt
		});
	});

	function add(opts: ItemOptions, qty: number, price: number, extras: DrinkExtras) {
		const card = selected;
		selected = undefined;
		if (!card?.pos || locked) return;
		const outcome = addKioskCardLine(lines, card, opts, qty, price, outlet.id, extras);
		if (outcome.problem) {
			problem = outcome.problem;
			return;
		}
		if (outcome.lines) {
			problem = '';
			lines = outcome.lines;
		}
	}

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (sending || !lines.length || (!ready && !uncertain)) return;
		if (!name.trim()) {
			problem = 'Isi nama panggilan dulu.';
			return;
		}
		sending = true;
		problem = '';
		try {
			const outcome = await submitKioskOrder({
				outletId: outlet.id,
				sessionId,
				menuProof,
				name,
				lines,
				total,
				tablet
			});
			if (!outcome.ok) {
				if (outcome.uncertain !== undefined) uncertain = outcome.uncertain;
				if (outcome.problem) problem = outcome.problem;
				if (outcome.refreshMenu) void liveMenu.ensure(outlet.id, true);
			}
		} finally {
			sending = false;
		}
	}

	$effect(() => {
		const product = selected?.pos;
		if (!product) return;
		const current = catalog?.find((entry) => entry.id === product.id);
		if (!ready || !current?.available || JSON.stringify(current) !== JSON.stringify(product)) {
			selected = undefined;
			problem = 'Menu berubah. Pilih menu lagi.';
		}
	});
</script>

<div class="bar">
	<strong>{outlet.name}, {outlet.city}</strong>
	{#if tablet}
		<button type="button" disabled={locked} onclick={() => location.replace(idleUrl)}
			>Mulai ulang</button
		>
	{/if}
</div>

<div class="workspace">
	<KioskCatalog
		bind:search
		{ready}
		loading={liveMenu.isLoading(outlet.id)}
		{sections}
		{locked}
		{cups}
		onretry={() => liveMenu.ensure(outlet.id, true)}
		onselect={(card) => {
			selected = card;
		}}
		onshowticket={() => ticketView.scrollIntoViewAndFocus()}
	/>

	<KioskTicket
		bind:this={ticketView}
		{lines}
		{cups}
		{total}
		bind:name
		{problem}
		{locked}
		{sending}
		{uncertain}
		{ready}
		onqtychange={(key, qty) => {
			lines = setQty(lines, key, qty);
			problem = '';
		}}
		onsubmit={submit}
	/>
</div>

{#if selected?.pos}
	<ItemOptionsSheet
		item={{
			slug: selected.website?.slug ?? posLineId(selected.pos.id),
			name: selected.name,
			addOns: selected.pos.addOns,
			imageSrc: posImagePath(selected.pos.imageKey)
		}}
		basePrice={selected.pos.price}
		jumboPrice={selected.website && !jumboEligible(selected.website.category)
			? null
			: selected.pos.jumboPrice}
		onadd={add}
		onclose={() => {
			selected = undefined;
		}}
	/>
{/if}

{#if tablet}
	<dialog bind:this={idlePrompt} aria-labelledby="idle-title" aria-describedby="idle-description">
		<h2 id="idle-title" class="font-editorial">Masih memilih?</h2>
		<p id="idle-description">Sebentar lagi layar akan kembali ke awal dan pilihanmu dihapus.</p>
		<button class="primary tap-scale" type="button" onclick={() => idlePrompt?.close()}
			>Lanjut memilih</button
		>
	</dialog>
{/if}

<style>
	.bar,
	.primary {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}
	.bar {
		justify-content: space-between;
		position: sticky;
		top: 0;
		z-index: 3;
		background: var(--color-cream);
		border-bottom: 1px solid var(--color-line);
		padding-block: 0.6rem;
		font-size: 0.9375rem;
	}
	.bar button {
		font-weight: 750;
		color: var(--color-brand-dark);
		font-size: 0.875rem;
		min-height: 44px;
	}
	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(21rem, 24rem);
		gap: clamp(1.5rem, 4vw, 3rem);
		margin-top: 1.5rem;
		align-items: start;
	}
	dialog {
		width: min(90vw, 23rem);
		margin: auto;
		padding: 1.5rem;
		border-radius: 1.5rem;
		background: var(--color-cream);
		color: var(--color-ink);
	}
	dialog::backdrop {
		background: rgb(36 26 32 / 45%);
	}
	dialog h2 {
		line-height: 1.05;
		font-weight: 800;
		letter-spacing: -0.025em;
		overflow-wrap: anywhere;
		font-size: clamp(1.45rem, 2.5vw, 1.8rem);
	}
	dialog p {
		margin: 0.8rem 0 1.25rem;
		color: var(--color-muted);
	}
	.primary {
		width: 100%;
		border-radius: 4rem;
		background: var(--color-brand);
		font-size: 1.1rem;
		font-weight: 800;
		justify-content: center;
		color: white;
		min-height: 3.25rem;
	}
	@media (max-width: 820px) {
		.workspace {
			grid-template-columns: 1fr;
			margin-top: 1rem;
		}
	}
</style>
