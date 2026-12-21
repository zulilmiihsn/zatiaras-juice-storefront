<script lang="ts">
	import type { Order, Outlet } from '$lib/core/contracts';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { track } from '$lib/analytics/events';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderPaymentBody from './OrderPaymentBody.svelte';
	import PickupPassDialog from './PickupPassDialog.svelte';
	import RefreshStatusButton from './RefreshStatusButton.svelte';

	interface Props {
		order: Order;
		outlet: Outlet | undefined;
		outletName: string;
		stage: number;
		kiosk: boolean;
		cashierWait: boolean;
		activePayment: boolean;
		checkingPayment: boolean;
		expired: boolean;
		reviewExpired: boolean;
		payTotal: number;
		amountDigits: number;
		qrImage: string | undefined;
		qrFailed: boolean;
		deadline: string | null;
		timeLeft: string;
		queueLabel: string | null;
		pickupName: string;
		reorderUrl: string;
		help: string | null;
		routeUrl: string | undefined;
		amountCopied: boolean;
		refreshing: boolean;
		checked: boolean;
		onCopyAmount: () => void;
		onQrError: () => void;
		onQrRetry: () => void;
		onManualRefresh: () => void;
	}

	let {
		order,
		outlet,
		outletName,
		stage,
		kiosk,
		cashierWait,
		activePayment,
		checkingPayment,
		expired,
		reviewExpired,
		payTotal,
		amountDigits,
		qrImage,
		qrFailed,
		deadline,
		timeLeft,
		queueLabel,
		pickupName,
		reorderUrl,
		help,
		routeUrl,
		amountCopied,
		refreshing,
		checked,
		onCopyAmount,
		onQrError,
		onQrRetry,
		onManualRefresh
	}: Props = $props();

	let pickupDialog = $state<HTMLDialogElement>();
</script>

{#key order.state}
	<div class="status-body">
		{#if order.state === 'PENDING_APPROVAL'}
			<div class="expiry">
				<h2 class="font-editorial">{order.pickupNote}</h2>
				<p>Outlet sedang mengecek pesananmu. Pembayaran tersedia setelah disetujui.</p>
				{#if !order.items.length}<p>Total {rupiah(order.total)}</p>{/if}
			</div>
		{:else if order.state === 'REJECTED' || reviewExpired}
			<div class="expiry">
				<h2 class="font-editorial">Coba jadwal lain</h2>
				<p>
					{reviewExpired
						? 'Outlet belum menyetujui pesanan sampai waktu ambil.'
						: 'Outlet belum bisa menerima pesanan ini.'} Belum ada pembayaran.
				</p>
				<a class="primary tap-scale" href={reorderUrl}>Pesan lagi <ArrowIcon class="size-5" /></a>
			</div>
		{:else if activePayment}
			<OrderPaymentBody
				{order}
				{outlet}
				{kiosk}
				{cashierWait}
				{payTotal}
				{amountDigits}
				{qrImage}
				{qrFailed}
				{deadline}
				{timeLeft}
				{amountCopied}
				{onCopyAmount}
				{onQrError}
				{onQrRetry}
			/>
		{:else if checkingPayment}
			<div class="expiry">
				<p>Waktu bayar sudah habis. Tunggu hasil pengecekan sebelum memesan lagi.</p>
				<p class="instruction">Sudah bayar? Simpan bukti pembayaran.</p>
			</div>
		{:else if expired}
			<div class="expiry">
				<h2 class="font-editorial">Belum bayar?</h2>
				{#if deadline}<p>
						Pesanan berakhir pukul <strong>{deadline} WITA</strong>.
					</p>{/if}
				{#if kiosk}
					<p>Pindai lagi QR di outlet untuk memesan di sini.</p>
				{:else}
					<a class="primary tap-scale" href={reorderUrl}
						>Pilih menu lagi <ArrowIcon class="size-5" /></a
					>
				{/if}
				<div class="paid-help">
					<h3>Sudah bayar?</h3>
					<p>
						Tunjukkan bukti pembayaran dan kode <strong>{order.id}</strong> ke kasir.
					</p>
					{#if help}
						<a
							class="link tap-scale"
							href={help}
							target="_blank"
							rel="noopener noreferrer"
							onclick={() => track('whatsapp_support_clicked', { outlet: order.outletId })}
						>
							Hubungi outlet <ArrowIcon direction="up-right" class="size-4" />
						</a>
					{:else if routeUrl}
						<a class="link tap-scale" href={routeUrl} target="_blank" rel="noopener noreferrer">
							Rute ke outlet <ArrowIcon direction="up-right" class="size-4" />
						</a>
					{/if}
				</div>
			</div>
		{:else if stage === 1}
			<!-- DIBUAT: nomor antrean POS, sama dengan yang dilihat kasir -->
			{#if queueLabel}
				<div class="queue-top">
					<p class="queue-caption">Nomor antrean</p>
					{#if routeUrl}<RefreshStatusButton
							{refreshing}
							{checked}
							onclick={onManualRefresh}
						/>{/if}
				</div>
				<p data-testid="queue-number" class="queue font-editorial" aria-live="polite">
					{queueLabel}
				</p>
			{/if}
			<div class="waiting">
				<span class="activity" aria-hidden="true"><i></i><i></i><i></i></span>
				<p>
					{queueLabel
						? 'Sebut nomor antrean ini saat mengambil pesanan.'
						: 'Menunggu nomor antrean dari kasir.'}
				</p>
			</div>
			{#if !queueLabel && routeUrl}<RefreshStatusButton
					{refreshing}
					{checked}
					onclick={onManualRefresh}
				/>{/if}
		{:else if stage === 2}
			<div class="pickup-pass" style:--length={queueLabel?.length ?? 3}>
				{#if queueLabel}
					<p class="queue-caption">Nomor antrean</p>
					<p data-testid="queue-number" class="queue font-editorial" aria-live="polite">
						{queueLabel}
					</p>
				{:else if pickupName}
					<p class="queue-caption">Atas nama</p>
					<p class="pickup-name font-editorial">{pickupName}</p>
				{:else}
					<p>Sebut nama pemesan di kasir.</p>
				{/if}
				<button
					type="button"
					class="primary tap-scale"
					aria-haspopup="dialog"
					onclick={() => pickupDialog?.showModal()}
				>
					<svg
						width="18"
						height="18"
						viewBox="0 0 24 24"
						stroke="currentColor"
						stroke-linecap="round"
						stroke-width="2.25"
						fill="none"
						aria-hidden="true"
					>
						<path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5" />
					</svg>
					Tunjukkan ke kasir
				</button>
			</div>
			{#if routeUrl}
				<a
					class="directions link tap-scale"
					href={routeUrl}
					target="_blank"
					rel="noopener noreferrer"
				>
					Buka rute ke outlet <ArrowIcon direction="up-right" class="size-4" />
				</a>
			{/if}
			<PickupPassDialog
				bind:dialog={pickupDialog}
				{outletName}
				outletCity={outlet?.city}
				{queueLabel}
				{pickupName}
				orderId={order.id}
			/>
		{:else if stage === 3}
			<p>Pesanan sudah diambil. Selamat menikmati!</p>
			<a href="/menu" class="primary tap-scale">Pesan lagi <ArrowIcon class="size-5" /></a>
		{:else}
			<!-- Dibatalkan, gagal, atau refund -->
			{#if order.state === 'REFUNDED'}
				<p>Hubungi outlet jika dana belum diterima.</p>
			{:else if order.state === 'REFUND_PENDING'}
				<p>Simpan bukti pembayaran hingga dana diterima.</p>
			{:else}
				<p>Jika sudah membayar, tunjukkan bukti pembayaran ke kasir untuk pengembalian dana.</p>
			{/if}
			{#if help}
				<a
					href={help}
					target="_blank"
					rel="noopener noreferrer"
					onclick={() => track('whatsapp_support_clicked', { outlet: order.outletId })}
					class="primary tap-scale">Hubungi outlet</a
				>
			{/if}
			{#if order.state === 'CANCELLED'}
				<a href="/menu" class="link tap-scale">Pesan lagi <ArrowIcon class="size-4" /></a>
			{/if}
		{/if}
	</div>
{/key}
