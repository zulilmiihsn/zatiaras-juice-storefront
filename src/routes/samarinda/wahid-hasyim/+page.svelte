<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	// Tombol pesan mengikuti data outlet; aktif lagi otomatis bila outlet dibuka untuk pesanan web.
	const outlet = getOutlet('wahid-hasyim')!;

	function orderHere() {
		void goto('/menu?outlet=wahid-hasyim');
	}
</script>

<OutletPage {outlet} onorder={orderHere} />
