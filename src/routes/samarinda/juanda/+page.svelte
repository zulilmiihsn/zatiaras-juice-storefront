<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { getOutlet } from '$lib/core/outlets';
	import { onMount } from 'svelte';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';

	const outlet = getOutlet('juanda')!;

	onMount(() => track('outlet_view', { outlet: 'juanda' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'juanda', city: 'Samarinda', source: 'outlet-page' });
		void goto('/menu?outlet=juanda');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
