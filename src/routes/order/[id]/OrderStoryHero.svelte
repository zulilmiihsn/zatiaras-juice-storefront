<script lang="ts">
	import OrderAlerts from './OrderAlerts.svelte';
	import type { Order } from '$lib/core/contracts';
	import { flavourFor } from '$lib/data/flavours';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { ORDER_STEPS } from './order-helpers';

	interface Props {
		order: Order;
		unavailable: boolean;
		qrImage: string | undefined;
		stage: number;
		kiosk: boolean;
		cashierWait: boolean;
		activePayment: boolean;
		checkingPayment: boolean;
		expired: boolean;
		reviewExpired: boolean;
		featuredDrink: string | undefined;
	}

	let {
		order,
		unavailable,
		qrImage,
		stage,
		kiosk,
		cashierWait,
		activePayment,
		checkingPayment,
		expired,
		reviewExpired,
		featuredDrink
	}: Props = $props();
</script>

<div class="story scene-host">
	<!-- Tahap pesanan -->
	{#if stage >= 0 && !checkingPayment}
		<ol class="steps" aria-label="Tahap pesanan">
			{#each ORDER_STEPS as label, i (label)}
				<li
					class:done={i < stage}
					class:current={i === stage}
					aria-current={i === stage ? 'step' : undefined}
				>
					<span class="marker">
						{#if i < stage}
							<svg
								width="20"
								height="20"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2.6"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path pathLength="1" d="m5 12 4 4L19 6" />
							</svg>
							<span class="sr-only">Selesai</span>
						{:else if i === 0}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path
									d="M4 9V6.5A2.5 2.5 0 0 1 6.5 4H9M15 4h2.5A2.5 2.5 0 0 1 20 6.5V9M20 15v2.5a2.5 2.5 0 0 1-2.5 2.5H15M9 20H6.5A2.5 2.5 0 0 1 4 17.5V15"
								/>
								<path d="M7.5 12h9" />
							</svg>
						{:else if i === 1}
							<svg viewBox="0 0 24 24" aria-hidden="true"
								><path
									d="M6 7h12l-1.7 14H7.7L6 7ZM4 7h16M6 7l1-3h10l1 3M12 4V2m-5 10c4-3 6 3 10 0"
								/></svg
							>
						{:else}
							<svg viewBox="0 0 24 24" aria-hidden="true"
								><path d="M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4m-6 5 2 2 4-4" /></svg
							>
						{/if}
					</span>
					{label}
				</li>
			{/each}
		</ol>
	{/if}

	<!-- Kepala: outlet, lalu satu judul yang menjawab "sekarang aku harus apa" -->
	<header class="headline">
		<div class="min-w-0">
			<h1 class="font-editorial" aria-live="polite" aria-atomic="true">
				{#key checkingPayment ? 'checking' : order.state}<span class="state-title motion-title">
						{#if order.state === 'PENDING_APPROVAL'}
							Menunggu <span>persetujuan</span>
						{:else if order.state === 'REJECTED'}
							Pesanan <span>ditolak</span>
						{:else if reviewExpired}
							Jadwal ambil <span>terlewat</span>
						{:else if activePayment}
							{#if kiosk}
								Bayar di <span>kasir</span>
							{:else if cashierWait}
								Menunggu <span>konfirmasi</span>
							{:else if order.state === 'AWAITING_CASHIER' && !qrImage}
								QRIS belum <span>tersedia</span>
							{:else}
								Bayar dengan <span>QRIS</span>
							{/if}
						{:else if checkingPayment}
							Mengecek <span>pembayaran</span>
						{:else if expired}
							Waktu bayar <span>habis</span>
						{:else if order.state === 'PAID'}
							Pembayaran <span>diterima</span>
						{:else if order.state === 'CONFIRMED'}
							Pesanan <span>diterima</span>
						{:else if stage === 1}
							Sedang <span>dibuat</span>
						{:else if order.state === 'READY'}
							Siap diambil <span>sekarang</span>
						{:else if order.state === 'COMPLETED'}
							Terima <span>kasih!</span>
						{:else if order.state === 'CANCELLED'}
							Pesanan <span>dibatalkan</span>
						{:else if order.state === 'REFUND_PENDING'}
							Pengembalian dana <span>diproses</span>
						{:else if order.state === 'REFUNDED'}
							Dana <span>dikembalikan</span>
						{:else}
							Ada kendala <span>pesanan</span>
						{/if}
					</span>{/key}
			</h1>
			{#key order.id}<OrderAlerts state={unavailable ? undefined : order.state} />{/key}
		</div>
		{#key expired || checkingPayment ? 'time' : stage}
			<div class="art" aria-hidden="true">
				{#if stage === 2}
					<img class="kiosk" src="/images/outlet-finder/kiosk-3d.webp" alt="" />
				{:else if stage === 1}
					{#if featuredDrink && !featuredDrink.startsWith('pos:')}
						<div class="drink-scene" style:--flavour={flavourFor(featuredDrink).field}>
							<ProductThumb compact slug={featuredDrink} class="size-full" />
						</div>
					{:else}
						<img class="mix" src="/home/img/bar-cup-scene.webp" alt="" />
					{/if}
				{:else if expired || checkingPayment || order.state === 'PENDING_APPROVAL'}
					<div class="fruit-clock">
						<img src="/images/outlet-finder/decor-leaf-single.webp" alt="" />
						<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linecap="round">
							{#each [0, 90, 180, 270] as angle (angle)}
								<path d="M50 11v5" stroke-width="4" transform={`rotate(${angle} 50 50)`} />
							{/each}
							<path class="hands" d="M50 26v24l17 11" stroke-width="6" />
							<circle cx="50" cy="50" r="5" fill="var(--color-brand)" stroke="none" />
						</svg>
					</div>
				{:else}
					<JuiceStillLife lead={stage === 3 ? 'mangga' : 'stroberi'} />
				{/if}
			</div>
		{/key}
	</header>
</div>
