<script lang="ts">
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import type { GateReason } from '$lib/core/checkout-gate';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	interface Props {
		outletId: string;
		gateReason?: GateReason;
	}

	let { outletId, gateReason }: Props = $props();
</script>

{#if liveMenu.isLoading(outletId)}
	<div class="checking-card motion-arrive" role="status">
		<span aria-hidden="true" class="checking-bar"></span>
		<p>Memeriksa harga dan ketersediaan…</p>
	</div>
{:else}
	<div class="unavailable motion-arrive" role="status">
		<h2 class="font-editorial">Belum bisa pesan online</h2>
		<p>
			{gateReason === 'outlet_closed'
				? 'Pilih outlet lain di keranjang.'
				: gateReason === 'no_qris'
					? 'QRIS outlet ini belum tersedia.'
					: 'Coba lagi sebentar atau pesan langsung di kasir.'}
		</p>
		<div class="unavailable-actions">
			{#if liveMenu.refreshFailedFor(outletId)}
				<button
					type="button"
					class="primary tap-scale"
					onclick={() => liveMenu.ensure(outletId, true)}
				>
					Periksa ulang menu
				</button>
			{:else if gateReason === 'outlet_closed'}
				<a href="/cart" class="primary tap-scale">
					Pilih outlet di keranjang <ArrowIcon class="size-4 shrink-0" />
				</a>
			{:else}
				<a href="/locations" class="primary tap-scale">
					Cari outlet <ArrowIcon class="size-4 shrink-0" />
				</a>
				<a href="/cart" class="secondary-link tap-scale">Kembali ke keranjang</a>
			{/if}
		</div>
	</div>
{/if}
