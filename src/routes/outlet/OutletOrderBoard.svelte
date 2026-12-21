<script lang="ts">
	import type { Order } from '$lib/core/contracts';
	import { FAIL_REASONS, canFail, nextOutletAction } from '$lib/stores/outlet-logic';
	import type { moveOrder } from '$lib/stores/orders';

	interface Props {
		baru: Order[];
		proses: Order[];
		siap: Order[];
		reason: Record<string, string>;
		onact: (id: string, to: Parameters<typeof moveOrder>[1]) => void;
		onfail: (id: string) => void;
	}

	let { baru, proses, siap, reason = $bindable(), onact, onfail }: Props = $props();
</script>

<div class="mt-8">
	<h2 class="font-editorial text-2xl font-bold text-ink">
		Antrean pesanan <span class="text-brand-dark tabular-nums"
			>{baru.length + proses.length + siap.length}</span
		>
	</h2>

	<div class="mt-4 grid gap-6 md:grid-cols-3">
		<!-- KOLOM 1: PESANAN BARU (MASUK) -->
		<div class="flex min-w-0 flex-col rounded-3xl border border-line bg-white p-4 sm:p-5">
			<div class="flex items-center justify-between border-b border-black/10 pb-3">
				<div class="flex items-center gap-2">
					<span class="h-2.5 w-2.5 rounded-full bg-brand"></span>
					<h3 class="text-sm font-bold text-ink">Pesanan baru</h3>
				</div>
				<span class="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-bold text-brand-dark">
					{baru.length}
				</span>
			</div>

			<div class="mt-4 space-y-3">
				{#if baru.length === 0}
					<p class="py-6 text-center text-xs text-muted">Tidak ada pesanan baru</p>
				{/if}

				{#each baru as o (o.id)}
					{@const next = nextOutletAction(o.state)}
					<div class="rounded-2xl border-2 border-brand-soft bg-brand-soft/25 p-4 shadow-xs">
						<div class="flex items-center justify-between">
							<span class="font-mono text-xs font-bold text-brand-dark">#{o.id}</span>
							<span class="text-xs font-extrabold text-ink"
								>Rp{o.total.toLocaleString('id-ID')}</span
							>
						</div>
						<p class="mt-1 text-sm font-bold text-ink">{o.contact.name}</p>
						<p class="text-xs text-neutral-500">Slot: {o.pickupSlotId}</p>

						<div class="mt-3 divide-y divide-black/5 text-xs">
							{#each o.items as item, i (`${item.posProductId ?? item.menuItemId}-${i}`)}
								<div class="flex justify-between py-1 text-neutral-700">
									<span>{item.menuItemId}</span>
									<strong>×{item.qty}</strong>
								</div>
							{/each}
						</div>

						<div class="mt-4 flex flex-col gap-2">
							{#if next}
								<button
									type="button"
									onclick={() => onact(o.id, next.to)}
									class="tap-scale w-full rounded-xl bg-brand py-3 text-[1.1875rem] font-bold text-white hover:bg-brand-hover"
								>
									{next.label} →
								</button>
							{/if}

							{#if canFail(o.state)}
								<div class="flex gap-1.5 pt-1">
									<select
										bind:value={reason[o.id]}
										class="w-full rounded-xl border border-black/15 bg-white px-2 py-2 text-[11px] text-neutral-700"
									>
										{#each FAIL_REASONS as r (r)}
											<option value={r}>{r}</option>
										{/each}
									</select>
									<button
										type="button"
										onclick={() => onfail(o.id)}
										class="tap-scale shrink-0 rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
									>
										Kendala
									</button>
								</div>
							{/if}
						</div>
					</div>
				{/each}
			</div>
		</div>

		<!-- KOLOM 2: SEDANG DIRACIK (DAPUR) -->
		<div class="flex min-w-0 flex-col rounded-3xl border border-line bg-white p-4 sm:p-5">
			<div class="flex items-center justify-between border-b border-black/10 pb-3">
				<div class="flex items-center gap-2">
					<span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>
					<h3 class="text-sm font-bold text-ink">Sedang diracik</h3>
				</div>
				<span class="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
					{proses.length}
				</span>
			</div>

			<div class="mt-4 space-y-3">
				{#if proses.length === 0}
					<p class="py-6 text-center text-xs text-muted">Dapur sedang santai</p>
				{/if}

				{#each proses as o (o.id)}
					<div class="rounded-2xl border-2 border-amber-200 bg-amber-50/40 p-4 shadow-xs">
						<div class="flex items-center justify-between">
							<span class="font-mono text-xs font-bold text-amber-900">#{o.id}</span>
							<span class="text-xs font-extrabold text-ink"
								>Rp{o.total.toLocaleString('id-ID')}</span
							>
						</div>
						<p class="mt-1 text-sm font-bold text-ink">{o.contact.name}</p>

						<div class="mt-3 divide-y divide-black/5 text-xs">
							{#each o.items as item, i (`${item.posProductId ?? item.menuItemId}-${i}`)}
								<div class="flex justify-between py-1 text-neutral-700">
									<span>{item.menuItemId}</span>
									<strong>×{item.qty}</strong>
								</div>
							{/each}
						</div>

						<button
							type="button"
							onclick={() => onact(o.id, 'READY')}
							class="tap-scale mt-4 w-full rounded-xl bg-emerald-600 py-3.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
						>
							✓ Selesai Diracik (Siap Ambil)
						</button>
					</div>
				{/each}
			</div>
		</div>

		<!-- KOLOM 3: SIAP DIAMBIL (MEJA DISPLAY) -->
		<div class="flex min-w-0 flex-col rounded-3xl border border-line bg-white p-4 sm:p-5">
			<div class="flex items-center justify-between border-b border-black/10 pb-3">
				<div class="flex items-center gap-2">
					<span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
					<h3 class="text-sm font-bold text-ink">Siap diambil</h3>
				</div>
				<span class="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
					{siap.length}
				</span>
			</div>

			<div class="mt-4 space-y-3">
				{#if siap.length === 0}
					<p class="py-6 text-center text-xs text-muted">Belum ada pesanan di meja pickup</p>
				{/if}

				{#each siap as o (o.id)}
					<div class="rounded-2xl border-2 border-emerald-300 bg-emerald-50/50 p-4 shadow-xs">
						<div class="flex items-center justify-between">
							<span class="font-mono text-xs font-bold text-emerald-900">#{o.id}</span>
							<span class="text-xs font-bold text-emerald-800">SIAP DIAMBIL</span>
						</div>
						<p class="mt-1 text-sm font-bold text-ink">{o.contact.name}</p>
						<p class="text-xs text-neutral-500">Total: Rp{o.total.toLocaleString('id-ID')}</p>

						<button
							type="button"
							onclick={() => onact(o.id, 'COMPLETED')}
							class="tap-scale mt-4 w-full rounded-xl bg-ink py-3 text-xs font-bold text-white shadow-sm hover:bg-neutral-800"
						>
							Telah Diambil Pelanggan (Selesai)
						</button>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>
