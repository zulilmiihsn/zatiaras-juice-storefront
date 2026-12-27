<script lang="ts">
	import type { Order, Outlet } from '$lib/core/contracts';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';
	import OrderStatusBody from './OrderStatusBody.svelte';
	import OrderDetailsSection from './OrderDetailsSection.svelte';
	import OrderCopyButton from './OrderCopyButton.svelte';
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
		cups: number;
		qrImage: string | undefined;
		qrFailed: boolean;
		deadline: string | null;
		timeLeft: string;
		queueLabel: string | null;
		pickupName: string;
		reorderUrl: string;
		help: string | null;
		routeUrl: string | undefined;
		copyStatus: 'amount' | 'code' | 'failed' | null;
		unavailable: boolean;
		offline: boolean;
		refreshing: boolean;
		onCopy: (kind: 'amount' | 'code') => void;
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
		cups,
		qrImage,
		qrFailed,
		deadline,
		timeLeft,
		queueLabel,
		pickupName,
		reorderUrl,
		help,
		routeUrl,
		copyStatus,
		unavailable,
		offline,
		refreshing,
		onCopy,
		onQrError,
		onQrRetry,
		onManualRefresh
	}: Props = $props();
</script>

<div class="order-panel">
	<OrderSummaryTicket variant="status" label="Status pesanan">
		<div class="status-summary" class:queue-ticket={stage === 1 || stage === 2}>
			<div class="location">
				<svg
					viewBox="0 0 24 24"
					width="20"
					height="20"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					aria-hidden="true"
				>
					<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
						cx="12"
						cy="10"
						r="2.5"
					/>
				</svg>
				<strong>{outletName}{outlet?.city ? `, ${outlet.city}` : ''}</strong>
				{#if routeUrl && (stage === 1 || stage === 2)}
					<a
						aria-label="Rute ke outlet"
						href={routeUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="directions link tap-scale"
					>
						Rute <ArrowIcon direction="up-right" class="size-4" />
					</a>
				{/if}
			</div>
			<OrderStatusBody
				{order}
				{outlet}
				{outletName}
				{stage}
				{kiosk}
				{cashierWait}
				{activePayment}
				{checkingPayment}
				{expired}
				{reviewExpired}
				{payTotal}
				{amountDigits}
				{qrImage}
				{qrFailed}
				{deadline}
				{timeLeft}
				{queueLabel}
				{pickupName}
				{reorderUrl}
				{help}
				{routeUrl}
				amountCopied={copyStatus === 'amount'}
				onCopyAmount={() => onCopy('amount')}
				{onQrError}
				{onQrRetry}
			/>
		</div>
		{#if order.items.length}
			<OrderDetailsSection {order} {cups} {kiosk} {payTotal} />
		{/if}
		{#if (stage === 1 || stage === 2) && outlet && !outlet.address.startsWith('VERIFY')}
			<div class="address">
				<strong>Alamat pengambilan</strong>
				<p>{outlet.address}</p>
			</div>
		{/if}
		{#snippet footer()}
			<div class="code motion-arrive">
				<div>
					<span>Kode pesanan</span>
					<strong>{order.id}</strong>
				</div>
				<OrderCopyButton
					copied={copyStatus === 'code'}
					idleLabel="Salin"
					ariaLabel={copyStatus === 'code' ? 'Kode tersalin' : 'Salin kode pesanan'}
					onclick={() => onCopy('code')}
				/>
			</div>
		{/snippet}
	</OrderSummaryTicket>

	<p role="status" class:sr-only={copyStatus !== 'failed'} class="copy-feedback">
		{#if copyStatus === 'failed'}Pilih teks dan salin secara manual.{:else if copyStatus === 'code'}Kode
			tersalin{:else if copyStatus === 'amount'}Nominal tersalin{/if}
	</p>
	{#if unavailable}
		<div class="offline">
			<p role="status">Menampilkan status terakhir. Periksa koneksi internet.</p>
			{#if offline}
				<RefreshStatusButton {refreshing} onclick={onManualRefresh} />
			{/if}
		</div>
	{/if}
</div>
