<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	// Tombol pesan mengikuti data outlet; aktif lagi otomatis bila outlet dibuka untuk pesanan web.
	const outlet = getOutlet('wahid-hasyim')!;

	onMount(() => track('outlet_view', { outlet: 'wahid-hasyim', city: 'Samarinda' }));

	function orderHere() {
		track('outlet_selected', {
			outlet: 'wahid-hasyim',
			city: 'Samarinda',
			source: 'outlet-page'
		});
		void goto('/menu?outlet=wahid-hasyim');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
