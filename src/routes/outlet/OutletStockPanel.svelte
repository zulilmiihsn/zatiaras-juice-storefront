<script lang="ts">
	import { MENU } from '$lib/data/menu';
	import { outlet } from '$lib/stores/outlet.svelte';

	interface Props {
		tab: string;
		outletName: string;
	}

	let { tab, outletName }: Props = $props();
</script>

<div class="mt-8 rounded-3xl border border-line bg-white p-4 sm:p-6">
	<h2 class="font-editorial text-2xl font-bold text-ink">
		Stok menu (Outlet {outletName})
	</h2>
	<p class="text-xs text-neutral-500">
		Tekan tombol untuk mengubah status stok jika buah habis mendadak.
	</p>

	<div class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
		{#each MENU as m (m.slug)}
			{@const cur = outlet.getAvail(tab, m.slug)}
			<div class="rounded-2xl border border-black/10 bg-neutral-50 p-4">
				<div class="flex items-center justify-between">
					<span class="text-sm font-bold text-ink">{m.name}</span>
					<span
						class="rounded-md px-2 py-0.5 text-[10px] font-bold {cur === 'AVAILABLE'
							? 'bg-emerald-100 text-emerald-800'
							: cur === 'LIMITED'
								? 'bg-amber-100 text-amber-800'
								: 'bg-rose-100 text-rose-800'}"
					>
						{cur}
					</span>
				</div>

				<div class="mt-3 grid grid-cols-3 gap-1 text-[11px] font-bold">
					<button
						type="button"
						onclick={() => outlet.setAvail(tab, m.slug, 'AVAILABLE')}
						class="tap-scale rounded-lg py-2 transition {cur === 'AVAILABLE'
							? 'bg-emerald-600 text-white'
							: 'border border-black/10 bg-white text-neutral-700'}"
					>
						Tersedia
					</button>
					<button
						type="button"
						onclick={() => outlet.setAvail(tab, m.slug, 'LIMITED')}
						class="tap-scale rounded-lg py-2 transition {cur === 'LIMITED'
							? 'bg-amber-300 text-ink'
							: 'border border-black/10 bg-white text-neutral-700'}"
					>
						Terbatas
					</button>
					<button
						type="button"
						onclick={() => outlet.setAvail(tab, m.slug, 'SOLD_OUT')}
						class="tap-scale rounded-lg py-2 transition {cur === 'SOLD_OUT'
							? 'bg-rose-600 text-white'
							: 'border border-black/10 bg-white text-neutral-700'}"
					>
						Habis
					</button>
				</div>
			</div>
		{/each}
	</div>
</div>
