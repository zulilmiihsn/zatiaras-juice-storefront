<script lang="ts">
	import { cart } from '$lib/stores/cart.svelte';
	import { receiptOptions } from '$lib/core/options';
	import { lineKey } from '$lib/stores/cart-logic';
	import { rupiah } from '$lib/core/format';
	import { posImagePath, type PosCatalogItem } from '$lib/core/live-menu';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import LineExtras from '$lib/components/LineExtras.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';
	import { getCheckoutErrorMessage, needsCartReview } from './checkout-helpers';

	interface Props {
		catalog: PosCatalogItem[] | undefined;
		previewLimit: number;
		expanded: boolean;
		visibleLines: typeof cart.lines;
		sendError: string;
		reviewCart: boolean;
		otherErrors: string[];
		isSubmitting: boolean;
		submitDisabled: boolean;
		onsubmit: () => void;
	}

	let {
		catalog,
		previewLimit,
		expanded = $bindable(false),
		visibleLines,
		sendError,
		reviewCart,
		otherErrors,
		isSubmitting,
		submitDisabled,
		onsubmit
	}: Props = $props();
</script>

<!-- SUMMARY SIDEBAR -->
<aside aria-labelledby="order-title">
	<OrderSummaryTicket variant="checkout">
		<header class="receipt-heading">
			<h2 class="font-editorial" id="order-title">Pesananmu</h2>
			<span>{cart.count} item</span>
		</header>
		<!-- ITEMS LIST -->
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (Pengguna keyboard perlu fokus dan men-scroll daftar item.) -->
		<div
			class={['receipt-items', { expanded }]}
			role="region"
			aria-label="Daftar menu"
			tabindex="0"
		>
			<ul id="checkout-items">
				{#each visibleLines as line, i (lineKey(line))}
					{const imageKey = $derived(
						catalog?.find((product) => product.id === line.posProductId)?.imageKey
					)}
					{const options = $derived(receiptOptions(line))}
					<li class="item" style:--line-delay={Math.min(i, 3) * 50 + 'ms'}>
						<ProductThumb
							slug={line.menuItemId}
							name={line.name}
							imageSrc={posImagePath(imageKey)}
							class="size-14 rounded-2xl"
						/>
						<div class="item-detail">
							<strong>{line.name}</strong>
							{#if options}
								<p>{options}</p>
							{/if}
							<LineExtras addOns={line.addOns} note={line.note} />
							{#if line.qty > 1}
								<p>{line.qty} × {rupiah(line.price)}</p>
							{/if}
						</div>
						<b>{rupiah(line.price * line.qty)}</b>
					</li>
				{/each}
			</ul>
		</div>
		{#if cart.lines.length > previewLimit}
			<button
				type="button"
				class="expand tap-scale"
				aria-expanded={expanded}
				aria-controls="checkout-items"
				onclick={() => (expanded = !expanded)}
			>
				{expanded ? 'Ringkas daftar' : `Lihat ${cart.lines.length - previewLimit} pilihan lainnya`}
				<svg
					width="16"
					height="16"
					viewBox="0 0 20 20"
					fill="none"
					stroke="currentColor"
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
					aria-hidden="true"
				>
					<path d="m5 8 5 5 5-5" />
				</svg>
			</button>
		{/if}
		{#snippet footer()}
			<!-- PRICE BREAKDOWN -->
			<div class="total">
				<span>Total</span>
				{#key cart.subtotal}<strong class="motion-pop font-editorial">
						{rupiah(cart.subtotal)}
					</strong>{/key}
			</div>
			<!-- VALIDATION ERRORS -->
			{#if sendError}
				<p role="alert" class="warning">
					{sendError}
					{#if reviewCart}
						<a class="underline" href="/cart?refresh=1">Periksa keranjang</a>
					{/if}
				</p>
			{/if}
			{#if otherErrors.length}
				<ul class="warning" role="alert">
					{#each otherErrors as err (err)}
						<li>
							{getCheckoutErrorMessage(err)}
							{#if needsCartReview(err)}<a class="underline" href="/cart">Periksa keranjang</a>{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<!-- SUBMIT BUTTON -->
			<button
				type="button"
				onclick={onsubmit}
				disabled={submitDisabled}
				aria-busy={isSubmitting}
				aria-describedby="checkout-legal"
				class="primary tap-scale"
			>
				{#if isSubmitting}
					Memproses…
				{:else}
					Pesan &amp; bayar QRIS <ArrowIcon class="size-5 shrink-0" />
				{/if}
			</button>
		{/snippet}
	</OrderSummaryTicket>
	<p class="legal" id="checkout-legal">
		Dengan memesan, kamu setuju dengan
		<a href="/terms">Syarat</a> dan <a href="/privacy">Privasi</a>.
	</p>
</aside>
