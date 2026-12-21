<script lang="ts">
	import type { Order } from '$lib/core/contracts';
	import { failReason } from '$lib/stores/orders';

	interface Props {
		kendala: Order[];
		selesai: Order[];
	}

	let { kendala, selesai }: Props = $props();
</script>

<div class="mt-8 grid gap-6 sm:grid-cols-2">
	<!-- KENDALA STOK -->
	<div class="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm">
		<h3 class="text-sm font-bold text-rose-900">Pesanan Terkendala ({kendala.length})</h3>
		<p class="text-xs text-neutral-500">
			Staf wajib segera menghubungi pelanggan via WhatsApp untuk solusi atau refund.
		</p>

		<div class="mt-3 space-y-2 text-xs">
			{#if kendala.length === 0}
				<p class="py-4 text-center text-muted">Tidak ada pesanan bermasalah.</p>
			{/if}
			{#each kendala as o (o.id)}
				<div class="rounded-xl border border-rose-200 bg-rose-50/50 p-3">
					<p class="font-bold text-ink">#{o.id} — {o.contact.name}</p>
					<p class="text-rose-700">Kendala: {failReason(o.id)}</p>
					<p class="text-neutral-500">WA: {o.contact.whatsapp}</p>
				</div>
			{/each}
		</div>
	</div>

	<!-- SELESAI -->
	<div class="rounded-3xl border border-line bg-white p-4 sm:p-6">
		<h3 class="text-sm font-bold text-ink">Riwayat Selesai Hari Ini ({selesai.length})</h3>
		<p class="text-xs text-neutral-500">Pesanan yang telah sukses diserahkan ke pelanggan.</p>

		<div class="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
			{#if selesai.length === 0}
				<p class="py-4 text-center text-muted">Belum ada pesanan selesai.</p>
			{/if}
			{#each selesai as o (o.id)}
				<div
					class="flex items-center justify-between rounded-xl border border-black/5 bg-neutral-50 p-2.5"
				>
					<div>
						<span class="font-mono font-bold text-neutral-700">#{o.id}</span>
						<span class="ml-1.5 text-neutral-500">{o.contact.name}</span>
					</div>
					<span class="font-bold text-emerald-700">Rp{o.total.toLocaleString('id-ID')}</span>
				</div>
			{/each}
		</div>
	</div>
</div>
