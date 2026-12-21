<script lang="ts">
	import { reviewGroup, totalCups, type GroupRequest } from '$lib/group/logic';
	import { track } from '$lib/analytics/events';

	interface Props {
		groups: GroupRequest[];
		tab: string;
		onrefresh: () => void;
	}

	let { groups, tab, onrefresh }: Props = $props();
</script>

<div class="mt-8 rounded-3xl border border-line bg-white p-4 sm:p-6">
	<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
		<div>
			<h2 class="text-base font-bold text-ink">
				Persetujuan Group Order ({groups.filter((g) => g.state === 'REVIEWING').length} Menunggu)
			</h2>
			<p class="text-xs text-neutral-500">Konfirmasi kapasitas dapur sebelum pelanggan membayar.</p>
		</div>
		<span class="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800">
			Batas persetujuan belum dikonfigurasi
		</span>
	</div>

	<div class="mt-4 space-y-3">
		{#if groups.length === 0}
			<p class="py-6 text-center text-xs text-muted">Tidak ada permintaan group order</p>
		{/if}

		{#each groups as g (g.id)}
			<div
				class="flex flex-col justify-between gap-3 rounded-2xl border border-black/10 bg-neutral-50/60 p-4 sm:flex-row sm:items-center"
			>
				<div>
					<div class="flex items-center gap-2">
						<span class="font-mono text-xs font-bold text-ink">#{g.id}</span>
						<span
							class="rounded-md bg-neutral-200 px-2 py-0.5 text-[10px] font-bold text-neutral-700"
							>{g.state}</span
						>
					</div>
					<p class="mt-1 text-sm font-bold text-ink">{g.name} ({g.whatsapp})</p>
					<p class="text-xs text-neutral-600">
						Jadwal: {g.schedule} · Total: {totalCups(g.lines)} cup
					</p>
				</div>

				{#if g.state === 'REVIEWING'}
					<div class="flex items-center gap-2">
						<button
							type="button"
							onclick={() => {
								reviewGroup(g.id, true);
								track('group_order_approved', { outlet: tab, cups: totalCups(g.lines) });
								onrefresh();
							}}
							class="tap-scale rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-emerald-700"
						>
							✓ Terima Pesanan
						</button>
						<button
							type="button"
							onclick={() => {
								reviewGroup(g.id, false, 'Kapasitas penuh');
								track('group_order_rejected', { outlet: tab });
								onrefresh();
							}}
							class="tap-scale rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
						>
							Tolak
						</button>
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>
