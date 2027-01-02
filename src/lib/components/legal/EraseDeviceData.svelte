<script lang="ts">
	import { eraseDeviceData } from '$lib/stores/device-data';

	let confirming = $state(false);
	let result = $state<'done' | 'failed'>();

	function erase() {
		result = eraseDeviceData() ? 'done' : 'failed';
		confirming = false;
	}
</script>

<div class="mt-4">
	{#if confirming}
		<p id="erase-warning">
			Keranjang, riwayat Lacak, dan draf akan hilang dari browser ini. Pesanan yang sudah terkirim
			tetap diproses outlet, jadi simpan kode pesanannya dulu.
		</p>
		<div class="mt-3 flex flex-wrap gap-3">
			<button
				type="button"
				class="tap-scale min-h-11 rounded-full border border-line px-5 font-bold text-ink"
				onclick={() => (confirming = false)}
			>
				Batal
			</button>
			<button
				type="button"
				class="tap-scale min-h-11 rounded-full bg-brand px-5 font-extrabold text-white hover:bg-brand-hover"
				aria-describedby="erase-warning"
				onclick={erase}
			>
				Ya, hapus
			</button>
		</div>
	{:else}
		<button
			type="button"
			class="tap-scale min-h-11 rounded-full border border-line px-5 font-bold text-ink"
			onclick={() => {
				result = undefined;
				confirming = true;
			}}
		>
			Hapus data dari browser ini
		</button>
	{/if}
	<p role="status" class="mt-2">
		{#if result === 'done'}
			Data Zatiaras di browser ini sudah dihapus.
		{:else if result === 'failed'}
			Data belum terhapus. Hapus data situs lewat pengaturan browser.
		{/if}
	</p>
</div>
