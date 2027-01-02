<script lang="ts">
	const { pending, soldOut, onpick }: { pending: boolean; soldOut: boolean; onpick: () => void } =
		$props();
</script>

{#if pending}
	<div class="loading space-y-3 motion-safe:animate-pulse" role="status">
		<span class="sr-only">Memuat pilihan produk</span>
		<div class="h-12 rounded-full bg-ink/5"></div>
		<div class="h-12 rounded-full bg-ink/5"></div>
	</div>
{:else}
	<div class="unavailable" role="status">
		<p class="font-semibold">
			{soldOut ? 'Habis di outlet ini.' : 'Pesan online belum tersedia di outlet ini.'}
		</p>
		<button type="button" class="tap-scale" onclick={onpick}>Cek outlet lain</button>
	</div>
{/if}
