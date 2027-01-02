<script lang="ts">
	import { cart } from '$lib/stores/cart.svelte';
	import { MENU_VERIFIED } from '$lib/data/menu';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { rupiah } from '$lib/core/format';
	import type { GateReason } from '$lib/core/checkout-gate';
	import type { Outlet } from '$lib/core/contracts';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';

	interface Props {
		cartOutlet: Outlet | undefined;
		gate: { open: boolean; reason?: GateReason };
		needsConfirmation: boolean;
		onreviewchanges: () => void;
		onopenselector: () => void;
	}

	let { cartOutlet, gate, needsConfirmation, onreviewchanges, onopenselector }: Props = $props();

	const checking = $derived(liveMenu.isLoading(cart.outletId));
	const failed = $derived(liveMenu.refreshFailedFor(cart.outletId));
	const showTotal = $derived(
		MENU_VERIFIED && liveMenu.verified(cart.outletId) && !failed && !needsConfirmation
	);
</script>

<!-- Ringkasan pesanan tetap terlihat saat daftar item digulir di desktop -->
<aside
	class="min-w-0 md:sticky md:top-24 md:col-span-5 lg:col-span-4"
	aria-label="Ringkasan pesanan"
>
	<OrderSummaryTicket variant="cart">
		<div class="flex flex-wrap items-baseline gap-x-3 gap-y-1 md:justify-between">
			<h2 class="font-editorial text-xl font-extrabold">Total</h2>
			{#key cart.count}<span class="receipt-count motion-pop tabular-nums">
					{cart.count} item
				</span>{/key}
		</div>

		<p
			class="receipt-total font-editorial font-extrabold tabular-nums"
			aria-live="polite"
			aria-atomic="true"
		>
			{#if checking}
				<span class="price-placeholder" aria-hidden="true"></span>
			{:else if showTotal}
				{#key cart.subtotal}<span> {rupiah(cart.subtotal)}</span>{/key}
			{:else}
				<span aria-label="Total belum tersedia">&mdash;</span>
			{/if}
		</p>

		{#snippet footer()}
			{#if checking}
				<p role="status" class="receipt-status checking">Memeriksa harga dan stok…</p>
			{:else if failed}
				<p role="status" class="receipt-notice">Harga belum tersedia.</p>
				<button
					type="button"
					class="cart-primary tap-scale w-full"
					onclick={() => liveMenu.ensure(cart.outletId, true)}
				>
					Coba lagi
				</button>
			{:else if needsConfirmation && cartOutlet}
				<p role="status" class="receipt-notice">Harga atau stok berubah.</p>
				<button type="button" class="cart-primary tap-scale w-full" onclick={onreviewchanges}>
					Tinjau perubahan
				</button>
			{:else if gate.open}
				<a href="/checkout" class="cart-primary tap-scale w-full gap-2">
					Lanjut checkout <ArrowIcon class="size-4 shrink-0" />
				</a>
			{:else if gate.reason === 'outlet_closed'}
				<p role="status" class="receipt-notice">Outlet belum menerima pesanan online.</p>
				<button
					type="button"
					aria-haspopup="dialog"
					class="cart-primary tap-scale w-full"
					onclick={onopenselector}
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
