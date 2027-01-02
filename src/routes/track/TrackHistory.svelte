<script lang="ts">
	import { statusLabel } from '$lib/support';
	import { getOutlet } from '$lib/core/outlets';
	import { rupiah } from '$lib/core/format';
	import type { Order } from '$lib/core/contracts';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { FINAL_ORDER_STATES } from '$lib/core/order-machine';

	interface Props {
		orders: Order[];
		loadingHistory: boolean;
		refreshing: boolean;
		refreshIncomplete: boolean;
		refreshMissing?: boolean;
		onrefresh: () => void;
	}

	let {
		orders,
		loadingHistory,
		refreshing,
		refreshIncomplete,
		refreshMissing = false,
		onrefresh
	}: Props = $props();
</script>

<!-- Pesanan yang dibuat di HP ini -->
<section class="history support-panel motion-arrive" aria-labelledby="pesananku">
	<header class="history-heading">
		<h2 id="pesananku" class="support-title">
			<svg
				width="23"
				height="23"
				viewBox="0 0 24 24"
				aria-hidden="true"
				fill="none"
				stroke="currentColor"
				stroke-width="1.9"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M3 10a9 9 0 1 1 2 8M3 5v5h5m4-3v5l3 2" />
			</svg>
			Riwayat pesanan
		</h2>
		{#if orders.length}<span class="history-count">{orders.length}</span>{/if}
	</header>
	{#if loadingHistory}
		<div class="history-skeleton" role="status">
			<p class="sr-only">Memuat riwayat pesanan.</p>
			<span aria-hidden="true"></span><span aria-hidden="true"></span>
		</div>
	{:else if orders.length === 0}
		<div class="history-empty">
			<div class="empty-copy">
				<p class="empty-title">Belum ada pesanan</p>
				<p class="empty-sub">Pesanan dari perangkat ini akan muncul di sini.</p>
			</div>
			<a href="/menu" class="support-link tap-scale">Lihat menu <ArrowIcon /></a>
		</div>
	{:else}
		<p class="history-note">Tersimpan di perangkat ini.</p>
		{#if refreshing || refreshIncomplete || refreshMissing}
			<div class="history-notice">
				<p role="status">
					{#if refreshing}
						Memperbarui status pesanan…
					{:else if refreshIncomplete}
						Sebagian status belum bisa diperbarui.
					{:else}
						Sebagian pesanan tidak lagi tersimpan di server (riwayat server disimpan 60 hari).
					{/if}
				</p>
				{#if refreshIncomplete}
					<button type="button" class="text-link tap-scale" onclick={onrefresh}> Coba lagi </button>
				{/if}
			</div>
		{/if}
		<ul class="history-list" role="list">
			{#each orders as order, i (order.id)}
				<li class="motion-arrive" style:--enter-delay={Math.min(i, 4) * 35 + 'ms'}>
					<a class="history-order tap-scale" href={'/order/' + encodeURIComponent(order.id)}>
						<span class="order-outlet">
							Outlet {getOutlet(order.outletId)?.name ?? order.outletId}
						</span>
						<span class="order-code font-mono">{order.id}</span>
						<span class="order-total">{rupiah(order.payTotal ?? order.total)}</span>
						<span
							class={[
								'order-status',
								{
									ready: order.state === 'READY',
									active: !FINAL_ORDER_STATES.includes(order.state)
								}
							]}
						>
							<span aria-hidden="true"></span>
							{statusLabel(order.state)}
						</span>
						<svg
							class="order-chevron"
							aria-hidden="true"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path d="m9 5 7 7-7 7" />
						</svg>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</section>
