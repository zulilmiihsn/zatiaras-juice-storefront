<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('kutilang')!;

	onMount(() => track('outlet_view', { outlet: 'kutilang', city: 'Balikpapan' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'kutilang', city: 'Balikpapan', source: 'outlet-page' });
		void goto('/menu?outlet=kutilang');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
