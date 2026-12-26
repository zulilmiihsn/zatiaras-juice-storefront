<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('kutilang')!;

	function orderHere() {
		void goto('/menu?outlet=kutilang');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
