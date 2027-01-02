<script lang="ts">
	import type { Order } from '$lib/core/contracts';
	import { rupiah } from '$lib/core/format';
	import { receiptOptions } from '$lib/core/options';
	import LineExtras from '$lib/components/LineExtras.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';

	interface Props {
		order: Order;
		kiosk: boolean;
		payTotal: number;
	}

	let { order, kiosk, payTotal }: Props = $props();
	const cups = $derived(order.items.reduce((sum, item) => sum + item.qty, 0));
</script>

<!-- Isi pesanan: langsung terlihat di semua tahap, sebelum kode pesanan. -->
<section class="details" id="order-details" aria-labelledby="details-title">
	<header class="details-heading">
		<h2 class="font-editorial" id="details-title">Rincian pesanan</h2>
		<span>{cups} item</span>
	</header>
	<ul>
		{#each order.items as it, i (i)}
			{const options = $derived(receiptOptions(it))}
			<li>
				<ProductThumb slug={it.menuItemId} name={it.name} class="size-14 rounded-2xl" />
				<div>
					<div class="line-title">
						<strong>{it.name ?? it.menuItemId}</strong>
						<b>{rupiah(it.unitPrice * it.qty)}</b>
					</div>
					<p class="unit">
						{it.qty} item{#if it.qty > 1}{' × '}{rupiah(it.unitPrice)}{/if}
					</p>
					{#if options}<p class="options">{options}</p>{/if}
					<LineExtras addOns={it.addOns} note={it.note} />
				</div>
			</li>
		{/each}
	</ul>
	<dl>
		{#if order.contact.name}<div>
				<dt>Atas nama</dt>
				<dd>{order.contact.name}</dd>
			</div>{/if}
		{#if order.pickupNote && order.state !== 'PENDING_APPROVAL'}<div>
				<dt>{kiosk ? 'Pengambilan' : 'Waktu ambil'}</dt>
				<dd>{order.pickupNote}</dd>
			</div>{/if}
		{#if order.note}<div>
				<dt>Catatan</dt>
				<dd>{order.note}</dd>
			</div>{/if}
		<div>
			<dt>Subtotal</dt>
			<dd>{rupiah(order.total)}</dd>
		</div>
		{#if order.uniqueCode}<div>
				<dt>Kode unik</dt>
				<dd>{rupiah(order.uniqueCode)}</dd>
			</div>{/if}
		<div>
			<dt>Total</dt>
			<dd>{rupiah(payTotal)}</dd>
		</div>
	</dl>
</section>
