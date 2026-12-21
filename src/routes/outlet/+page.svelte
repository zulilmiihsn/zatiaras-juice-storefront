<script lang="ts">
	import { onMount } from 'svelte';
	import { dev } from '$app/environment';
	import { outlet } from '$lib/stores/outlet.svelte';
	import { listOrders, moveOrder, failOrder, seedDemo } from '$lib/stores/orders';
	import { FAIL_REASONS } from '$lib/stores/outlet-logic';
	import { listGroups, type GroupRequest } from '$lib/group/logic';
	import { track } from '$lib/analytics/events';
	import type { Order, OutletLoad } from '$lib/core/contracts';
	import { OUTLETS, getOutlet } from '$lib/core/outlets';
	import OutletOrderBoard from './OutletOrderBoard.svelte';
	import OutletStockPanel from './OutletStockPanel.svelte';
	import OutletGroupApprovals from './OutletGroupApprovals.svelte';
	import OutletOrderHistory from './OutletOrderHistory.svelte';

	let tab = $state<string>('juanda');
	let orders = $state<Order[]>([]);
	let reason = $state<Record<string, string>>({});
	let groups = $state<GroupRequest[]>([]);

	const loads: { id: OutletLoad; label: string; desc: string; color: string }[] = [
		{
			id: 'NORMAL',
			label: 'Normal',
			desc: 'Antrean lancar',
			color: 'border-emerald-300 bg-emerald-50 text-emerald-800'
		},
		{
			id: 'BUSY',
			label: 'Ramai',
			desc: 'Antrean meningkat',
			color: 'border-amber-300 bg-amber-50 text-amber-800'
		},
		{
			id: 'VERY_BUSY',
			label: 'Sangat Ramai',
			desc: 'Antrean sangat padat',
			color: 'border-orange-300 bg-orange-50 text-orange-800'
		},
		{
			id: 'PAUSED',
			label: 'Jeda Order',
			desc: 'Tutup order web',
			color: 'border-rose-400 bg-rose-100 text-rose-900'
		}
	];

	function refresh(): void {
		orders = listOrders().filter((o) => o.outletId === tab);
		groups = listGroups().filter((g) => g.outletId === tab);
	}

	function ensureSeed(): void {
		seedDemo();
		refresh();
	}

	function act(id: string, to: Parameters<typeof moveOrder>[1]): void {
		moveOrder(id, to);
		const o = orders.find((entry) => entry.id === id);
		if (to === 'PREPARING') track('order_preparing', { outlet: tab });
		if (to === 'READY') track('order_ready', { outlet: tab });
		if (to === 'COMPLETED') track('order_completed', { outlet: tab, value: o?.total ?? 0 });
		refresh();
	}

	function fail(id: string): void {
		const selectedReason = reason[id] ?? FAIL_REASONS[0];
		failOrder(id, selectedReason);
		track('fulfillment_failed', { outlet: tab, reason: selectedReason });
		refresh();
	}

	const outletName = $derived(getOutlet(tab)?.name ?? tab);
	const currentLoad = $derived(outlet.getLoad(tab));
	const baru = $derived(orders.filter((o) => o.state === 'PAID' || o.state === 'CONFIRMED'));
	const proses = $derived(orders.filter((o) => o.state === 'PREPARING'));
	const siap = $derived(orders.filter((o) => o.state === 'READY'));
	const selesai = $derived(orders.filter((o) => o.state === 'COMPLETED'));
	const kendala = $derived(orders.filter((o) => o.state === 'FULFILLMENT_FAILED'));

	onMount(refresh);
</script>

<svelte:head>
	<title>Panel Kru Outlet | Zatiaras Juice</title>
</svelte:head>

<div class="crew min-h-[100dvh] bg-cream py-4 sm:py-7">
	<div class="mx-auto max-w-7xl px-4 sm:px-6">
		<!-- HEADER DASHBOARD -->
		<div class="crew-head motion-arrive">
			<h1
				class="motion-title font-display text-3xl leading-tight text-cream sm:text-5xl"
				aria-label={`Panel Kru Outlet · ${outletName}`}
			>
				Gerai {outletName}
			</h1>
			<div class="flex flex-wrap items-center gap-3">
				<div class="flex flex-wrap gap-1 rounded-2xl bg-cream p-1">
					{#each OUTLETS as o (o.id)}
						<button
							type="button"
							onclick={() => {
								tab = o.id;
								refresh();
							}}
							aria-pressed={tab === o.id}
							class="tap-scale min-h-11 rounded-xl px-4 py-2.5 text-sm font-bold transition {tab ===
							o.id
								? 'bg-brand-soft text-ink ring-1 ring-brand'
								: 'text-neutral-700 hover:bg-neutral-200'}"
						>
							{o.name}
						</button>
					{/each}
				</div>

				{#if dev}
					<button
						type="button"
						onclick={ensureSeed}
						class="tap-scale rounded-2xl border border-black/15 bg-white px-4 py-2.5 text-xs font-bold text-neutral-700 shadow-xs hover:bg-neutral-50"
					>
						+ Isi Data Demo
					</button>
				{/if}
			</div>
		</div>

		<div
			class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-950"
			role="status"
		>
			<strong>Pratinjau lokal.</strong> Pesanan dan pengaturan hanya tersimpan di browser ini. Panel belum
			terhubung ke POS.
		</div>

		<!-- STATUS BEBAN OUTLET (LOAD CONTROLLER) -->
		<div class="mt-6 rounded-3xl border border-line bg-white p-4 sm:p-6">
			<div class="flex items-center justify-between">
				<div>
					<h2 class="font-editorial text-2xl font-bold text-ink">Beban outlet</h2>
					<p class="text-sm text-muted">Simulasi ini hanya berlaku di panel kru.</p>
				</div>
				<span
					class="rounded-full px-3 py-1 text-xs font-bold {loads.find((l) => l.id === currentLoad)
						?.color}"
				>
					Mode: {loads.find((l) => l.id === currentLoad)?.label}
				</span>
			</div>

			<div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
				{#each loads as l (l.id)}
					<button
						type="button"
						onclick={() => outlet.setLoad(tab, l.id)}
						aria-pressed={currentLoad === l.id}
						class="tap-scale flex flex-col rounded-2xl border-2 p-3.5 text-left transition {currentLoad ===
						l.id
							? 'border-brand bg-brand-soft text-ink'
							: 'border-black/10 bg-white hover:border-black/30'}"
					>
						<span class="text-sm font-bold">{l.label}</span>
						<span class="text-[11px] {currentLoad === l.id ? 'text-ink' : 'text-neutral-500'}"
							>{l.desc}</span
						>
					</button>
				{/each}
			</div>

			{#if currentLoad === 'PAUSED'}
				<div
					class="mt-4 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs font-bold text-rose-800"
				>
					Perhatian: Pesanan web untuk outlet {outletName} sedang DIJEDA. Pelanggan baru tidak dapat melakukan
					checkout.
				</div>
			{/if}
		</div>

		<OutletOrderBoard {baru} {proses} {siap} bind:reason onact={act} onfail={fail} />
		<OutletStockPanel {tab} {outletName} />
		<OutletGroupApprovals {groups} {tab} onrefresh={refresh} />
		<OutletOrderHistory {kendala} {selesai} />
	</div>
</div>

<style>
	.crew-head {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 1.25rem;
		position: relative;
		isolation: isolate;
		overflow: hidden;
		padding: clamp(1.125rem, 3vw, 2.25rem);
		border-radius: 1.75rem;
		background: var(--color-brand);
	}
	.crew-head::after {
		content: '';
		position: absolute;
		z-index: -1;
		right: -1%;
		bottom: -14%;
		height: 120%;
		width: 25%;
		background: url('/images/outlet-finder/kiosk-3d.webp') center / contain no-repeat;
		rotate: -7deg;
		pointer-events: none;
	}
	.crew-head h1 {
		max-width: 76%;
		overflow-wrap: anywhere;
	}
	.crew-head button:focus-visible {
		outline-offset: -3px;
	}
	@media (max-width: 1000px) {
		.crew-head::after {
			display: none;
		}
		.crew-head h1 {
			max-width: 100%;
			font-size: clamp(1.65rem, 5vw, 2.75rem);
		}
	}
</style>
