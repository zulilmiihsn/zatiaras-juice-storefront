<script lang="ts">
	import { rupiah } from '$lib/core/format';
	import OrderCopyButton from './OrderCopyButton.svelte';
	import type { OrderView } from './order-helpers';

	interface Props {
		view: OrderView;
		amountCopied: boolean;
		oncopyamount: () => void;
	}

	const { view, amountCopied, oncopyamount }: Props = $props();
	const { order, kiosk, cashierWait, payTotal, qrImage, deadline, timeLeft } = $derived(view);

	// Gagal muat hanya berlaku untuk gambar itu. QRIS baru langsung dicoba lagi.
	let failedImage = $state<string>();
	const qrFailed = $derived(qrImage !== undefined && failedImage === qrImage);
</script>

<!-- BAYAR: satu nominal, satu QRIS -->
<div class="amount-row">
	<p>{cashierWait ? 'Total pesanan' : 'Total bayar'}</p>
	<OrderCopyButton copied={amountCopied} idleLabel="Salin nominal" onclick={oncopyamount} />
</div>
<p class="amount font-editorial" style:--digits={String(payTotal).length}>
	{rupiah(payTotal)}
</p>
{#if kiosk}
	<p class="instruction">
		Bayar lewat QRIS di outlet. Tunjukkan bukti pembayaran dan kode
		<strong>{order.id}</strong> ke kasir.
	</p>
{:else if !cashierWait && qrImage && !qrFailed}
	<img
		class="qr"
		src={qrImage}
		alt={'QRIS pembayaran ' + order.id}
		onerror={() => (failedImage = qrImage)}
	/>
	{#if order.state === 'AWAITING_CASHIER'}
		<a class="primary tap-scale" href={qrImage} download> Simpan gambar QRIS </a>
	{:else}
		<p class="instruction">Pindai QRIS dengan aplikasi bank atau dompet digital.</p>
	{/if}
{:else if !cashierWait && qrFailed}
	<p class="instruction" role="alert">Gambar QRIS gagal dimuat.</p>
	<button class="link tap-scale" type="button" onclick={() => (failedImage = undefined)}>
		Muat ulang QRIS
	</button>
{:else if !cashierWait && order.state === 'PENDING_PAYMENT'}
	<p class="instruction">Menunggu QRIS dari penyedia pembayaran.</p>
{:else if !cashierWait}
	<p class="instruction">QRIS outlet belum tersedia. Periksa status sebelum membayar.</p>
{/if}
{#if deadline}
	<div class="deadline">
		<span>
			{cashierWait ? 'Batas konfirmasi' : 'Batas bayar'}
			<strong>{deadline} WITA</strong>
		</span>
		<span class="timer" role="timer" aria-label="Sisa waktu">
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"
			>
				<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />
			</svg>
			{timeLeft}
		</span>
	</div>
{/if}
