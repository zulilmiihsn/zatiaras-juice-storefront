<script lang="ts">
	import { statusLabel } from '$lib/support';
	import { getOutlet } from '$lib/core/outlets';
	import { rupiah } from '$lib/core/format';
	import type { Order } from '$lib/core/contracts';
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import { FINAL_ORDER_STATES } from '$lib/core/order-machine';

	interface Props {
		orders: Order[];
		loadingHistory: boolean;
		refreshing: boolean;
		refreshIncomplete: boolean;
		onrefresh: () => void;
	}

	let { orders, loadingHistory, refreshing, refreshIncomplete, onrefresh }: Props = $props();
</script>

<!-- Pesanan yang dibuat di HP ini -->
<section class="history" aria-labelledby="pesananku">
	<header class="history-heading motion-arrive">
		<h2 id="pesananku" class="font-editorial font-extrabold">Riwayat pesanan</h2>
		<p>Tersimpan di perangkat ini.</p>
		{#if orders.length}
			<span class="history-count">{orders.length} pesanan</span>
		{/if}
	</header>

	{#if loadingHistory}
		<div class="history-skeleton" role="status">
			<p class="sr-only">Memuat riwayat pesanan.</p>
			<span aria-hidden="true"></span>
			<span aria-hidden="true"></span>
		</div>
	{:else if orders.length === 0}
		<div class="history-empty motion-arrive">
			<span class="empty-cup" aria-hidden="true">
				<img src={zcup} alt="" width="28" height="36" />
			</span>
			<div class="empty-copy">
				<p class="empty-title">Belum ada pesanan</p>
				<p class="empty-sub">Jus segar yang dipesan di perangkat ini akan muncul di sini.</p>
			</div>
			<a href="/menu" class="empty-cta tap-scale">
				Lihat menu
				<svg
					aria-hidden="true"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M5 12h14m-6-6 6 6-6 6" />
				</svg>
			</a>
		</div>
	{:else}
		{#if refreshing || refreshIncomplete}
			<div class="history-notice">
				<p role="status">
					{refreshing ? 'Memperbarui status pesanan…' : 'Sebagian status belum bisa diperbarui.'}
				</p>
				{#if refreshIncomplete}
					<button type="button" class="text-link tap-scale" onclick={onrefresh}> Coba lagi </button>
				{/if}
			</div>
		{/if}
		<ul class="history-list" role="list">
			{#each orders as order, i (order.id)}
				<li class="motion-arrive" style:--enter-delay={Math.min(i, 4) * 35 + 'ms'}>
					<a
						class="history-order tap-scale"
						class:is-ready={order.state === 'READY'}
						class:is-active={!FINAL_ORDER_STATES.includes(order.state) && order.state !== 'READY'}
						href={'/order/' + encodeURIComponent(order.id)}
					>
						<span class="order-outlet"
							>Outlet {getOutlet(order.outletId)?.name ?? order.outletId}</span
						>
						<span class="order-code font-mono">{order.id}</span>
						<span class="order-total">{rupiah(order.payTotal ?? order.total)}</span>
						<span
							class="order-status"
							class:ready={order.state === 'READY'}
							class:active={!FINAL_ORDER_STATES.includes(order.state)}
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
