<script lang="ts">
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { rupiah } from '$lib/core/whatsapp-order';
	import type { GateReason } from '$lib/core/checkout-gate';
	import type { Outlet } from '$lib/core/contracts';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';

	interface Props {
		cartOutlet: Outlet | undefined;
		gate: { open: boolean; reason?: GateReason };
		needsConfirmation: boolean;
		onReviewChanges: () => void;
		onOpenSelector: () => void;
	}

	let { cartOutlet, gate, needsConfirmation, onReviewChanges, onOpenSelector }: Props = $props();
</script>

<!-- Ringkasan pesanan tetap terlihat saat daftar item digulir di desktop -->
<aside
	class="min-w-0 md:sticky md:top-24 md:col-span-5 lg:col-span-4"
	aria-label="Ringkasan pesanan"
>
	<OrderSummaryTicket variant="cart">
		<div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
			<h2 class="font-editorial text-xl font-extrabold">Total</h2>
			{#key cart.count}<span class="receipt-count motion-pop tabular-nums">{cart.count} cup</span
				>{/key}
		</div>

		{#if MENU_VERIFIED && liveMenu.verified(cart.outletId)}
			<p
				class="receipt-total font-editorial font-extrabold tabular-nums"
				aria-live="polite"
				aria-atomic="true"
			>
				{#key cart.subtotal}<span> {rupiah(cart.subtotal)}</span>{/key}
			</p>
		{/if}

		{#snippet footer()}
			{#if liveMenu.isLoading(cart.outletId)}
				<p role="status" class="text-sm text-muted">Memeriksa harga dan ketersediaan…</p>
			{:else if liveMenu.refreshFailedFor(cart.outletId)}
				<p role="status" class="text-sm text-muted">Harga terbaru belum bisa dimuat.</p>
				<button
					type="button"
					class="cart-primary tap-scale w-full"
					onclick={() => liveMenu.ensure(cart.outletId, true)}>Periksa ulang menu</button
				>
			{:else if needsConfirmation && cartOutlet}
				<p role="status" class="text-sm text-muted">Harga atau ketersediaan produk berubah.</p>
				<button type="button" class="cart-primary tap-scale w-full" onclick={onReviewChanges}
					>Periksa perubahan</button
				>
			{:else if gate.open}
				<a href="/checkout" class="cart-primary tap-scale w-full gap-2">
					Lanjut checkout <ArrowIcon class="size-4 shrink-0" />
				</a>
			{:else if gate.reason === 'outlet_closed'}
				<p role="status" class="text-sm text-muted">Outlet ini belum menerima pesanan online.</p>
				<button
					type="button"
					aria-haspopup="dialog"
					class="cart-primary tap-scale w-full"
					onclick={onOpenSelector}
				>
					Pilih outlet lain
				</button>
			{:else if gate.reason === 'no_qris'}
				<p role="status" class="receipt-status">Pembayaran online belum tersedia.</p>
			{:else}
				<p role="status" class="receipt-status">Pesanan online belum tersedia.</p>
			{/if}
		{/snippet}
	</OrderSummaryTicket>
</aside>
