<script lang="ts">
	import { onDestroy } from 'svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';
	import OrderStatusBody from './OrderStatusBody.svelte';
	import OrderDetailsSection from './OrderDetailsSection.svelte';
	import OrderCopyButton from './OrderCopyButton.svelte';
	import PinIcon from '$lib/components/PinIcon.svelte';
	import RefreshStatusButton from './RefreshStatusButton.svelte';
	import type { OrderView } from './order-helpers';

	interface Props {
		view: OrderView;
		offline: boolean;
		refreshing: boolean;
		onrefresh: () => void;
	}

	const { view, offline, refreshing, onrefresh }: Props = $props();
	const { order, outlet, outletName, stage, routeUrl, unavailable } = $derived(view);

	let copyStatus = $state<'amount' | 'code' | 'failed' | null>(null);
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	async function copy(kind: 'amount' | 'code') {
		try {
			await navigator.clipboard.writeText(kind === 'amount' ? String(view.payTotal) : order.id);
			copyStatus = kind;
		} catch {
			copyStatus = 'failed';
		}
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => (copyStatus = null), 2500);
	}

	onDestroy(() => clearTimeout(copyTimer));
</script>

<div class="order-panel">
	<OrderSummaryTicket variant="status" label="Status pesanan">
		<div class={['status-summary', { 'queue-ticket': stage === 1 || stage === 2 }]}>
			<div class="location">
				<PinIcon class="size-5" />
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
				{view}
				amountCopied={copyStatus === 'amount'}
				oncopyamount={() => copy('amount')}
			/>
		</div>
		{#if order.items.length}
			<OrderDetailsSection {order} kiosk={view.kiosk} payTotal={view.payTotal} />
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
					onclick={() => copy('code')}
				/>
			</div>
		{/snippet}
	</OrderSummaryTicket>

	<p role="status" class={['copy-feedback', { 'sr-only': copyStatus !== 'failed' }]}>
		{#if copyStatus === 'failed'}Pilih teks dan salin secara manual.{:else if copyStatus === 'code'}Kode
			tersalin{:else if copyStatus === 'amount'}Nominal tersalin{/if}
	</p>
	{#if unavailable}
		<div class="offline">
			<p role="status">Menampilkan status terakhir. Periksa koneksi internet.</p>
			{#if offline}
				<RefreshStatusButton {refreshing} onclick={onrefresh} />
			{/if}
		</div>
	{/if}
</div>
