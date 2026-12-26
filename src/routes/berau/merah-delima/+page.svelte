<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('merah-delima')!;

	function orderHere() {
		void goto('/menu?outlet=merah-delima');
	}
</script>

<OutletPage {outlet} onOrder={orderHere} />
