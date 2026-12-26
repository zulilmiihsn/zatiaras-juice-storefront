<script lang="ts">
	import type { Order, Outlet } from '$lib/core/contracts';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { track } from '$lib/analytics/events';
	import OrderCopyButton from './OrderCopyButton.svelte';

	interface Props {
		order: Order;
		outlet: Outlet | undefined;
		kiosk: boolean;
		cashierWait: boolean;
		payTotal: number;
		amountDigits: number;
		qrImage: string | undefined;
		qrFailed: boolean;
		deadline: string | null;
		timeLeft: string;
		amountCopied: boolean;
		onCopyAmount: () => void;
		onQrError: () => void;
		onQrRetry: () => void;
	}

	let {
		order,
		outlet,
		kiosk,
		cashierWait,
		payTotal,
		amountDigits,
		qrImage,
		qrFailed,
		deadline,
		timeLeft,
		amountCopied,
		onCopyAmount,
		onQrError,
		onQrRetry
	}: Props = $props();
</script>

<!-- BAYAR: satu nominal, satu QRIS -->
<div class="amount-row">
	<p>{cashierWait ? 'Total pesanan' : 'Total bayar'}</p>
	<OrderCopyButton copied={amountCopied} idleLabel="Salin nominal" onclick={onCopyAmount} />
</div>
<p class="amount font-editorial" style:--digits={amountDigits}>
	{rupiah(payTotal)}
</p>
{#if kiosk}
	<p class="instruction">
		Bayar lewat QRIS di outlet. Tunjukkan bukti pembayaran dan kode
		<strong>{order.id}</strong> ke kasir.
	</p>
{:else if !cashierWait && qrImage && !qrFailed}
	<img class="qr" src={qrImage} alt={'QRIS pembayaran ' + order.id} onerror={onQrError} />
	{#if order.state === 'AWAITING_CASHIER' && outlet}
		<p class="instruction">
			Masukkan tepat {rupiah(payTotal)}, termasuk kode unik {rupiah(order.uniqueCode ?? 0)}. Kasir {outlet.name}
			akan mencocokkan pembayaran.
		</p>
		<a
			class="primary tap-scale"
			href={qrImage}
			download
			onclick={() => track('payment_created', { outlet: outlet?.id ?? '' })}
		>
			Simpan gambar QRIS
		</a>
		<details class="instructions">
			<summary>
				Cara bayar dari galeri
				<svg
					width="16"
					height="16"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="m5 8 5 5 5-5" />
				</svg>
			</summary>
			<p>
				Buka pemindai QRIS di aplikasi bank atau dompet digital. Pilih gambar dari galeri dan bayar
				tepat {rupiah(payTotal)}.
			</p>
		</details>
	{:else}
		<p class="instruction">Pindai QRIS dengan aplikasi bank atau dompet digital.</p>
	{/if}
{:else if !cashierWait && qrFailed}
	<p class="instruction" role="alert">Gambar QRIS gagal dimuat.</p>
	<button class="link tap-scale" type="button" onclick={onQrRetry}>Muat ulang QRIS</button>
{:else if !cashierWait && order.state === 'PENDING_PAYMENT'}
	<p class="instruction">Menunggu QRIS dari penyedia pembayaran.</p>
{:else if !cashierWait}
	<p class="instruction">QRIS outlet belum tersedia. Periksa status sebelum membayar.</p>
{/if}
{#if deadline}
	<div class="deadline">
		<span
			>{cashierWait ? 'Batas konfirmasi' : 'Batas bayar'}
			<strong>{deadline} WITA</strong></span
		>
		<span class="timer" role="timer" aria-label="Sisa waktu">
			<svg
				width="16"
				height="16"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linecap="round"
				aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg
			>
			{timeLeft}
		</span>
	</div>
{/if}
