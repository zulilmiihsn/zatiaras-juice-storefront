<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { canonical, localBusinessJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('kutilang')!;
	const url = canonical('/balikpapan/kutilang');

	const ldBusiness = jsonLdTag(
		localBusinessJsonLd({
			name: 'Kutilang Balikpapan',
			url,
			hours: 'Mo-Su 08:00-22:00',
			city: 'Balikpapan',
			address: outlet.address
		})
	);
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Balikpapan', url: canonical('/balikpapan') },
			{ name: 'Kutilang', url }
		])
	);
	onMount(() => track('outlet_view', { outlet: 'kutilang', city: 'Balikpapan' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'kutilang', city: 'Balikpapan', source: 'outlet-page' });
		void goto('/menu?outlet=kutilang');
	}
</script>

<svelte:head>
	<title>Zatiaras Juice Kutilang Balikpapan | Pesan Online</title>
	<meta
		name="description"
		content="Zatiaras Juice Outlet Kutilang Balikpapan (Jl. Kutilang Raya No. 6, Gunung Bahagia). Pesan online, lalu ambil di outlet."
	/>
	<link rel="canonical" href={url} />
	{@html ldBusiness}
	{@html ldCrumb}
</svelte:head>

<OutletPage {outlet} onOrder={orderHere} />
