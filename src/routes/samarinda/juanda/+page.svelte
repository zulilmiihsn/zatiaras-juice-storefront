<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { getOutlet } from '$lib/core/outlets';
	import { goto } from '$app/navigation';

	const outlet = getOutlet('juanda')!;

	function orderHere() {
		void goto('/menu?outlet=juanda');
	}
</script>

<OutletPage {outlet} onorder={orderHere} />
