<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('merah-delima')!;

	onMount(() => track('outlet_view', { outlet: 'merah-delima', city: 'Berau' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'merah-delima', city: 'Berau', source: 'outlet-page' });
		void goto('/menu?outlet=merah-delima');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
