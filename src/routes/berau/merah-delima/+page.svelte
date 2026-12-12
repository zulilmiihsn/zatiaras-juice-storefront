<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { canonical, localBusinessJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	const outlet = getOutlet('merah-delima')!;
	const url = canonical('/berau/merah-delima');

	const ldBusiness = jsonLdTag(
		localBusinessJsonLd({
			name: 'Merah Delima Berau',
			url,
			hours: outlet.hours,
			city: 'Berau',
			address: outlet.address
		})
	);
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Berau', url: canonical('/berau') },
			{ name: 'Merah Delima', url }
		])
	);
	onMount(() => track('outlet_view', { outlet: 'merah-delima', city: 'Berau' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'merah-delima', city: 'Berau', source: 'outlet-page' });
		void goto('/menu?outlet=merah-delima');
	}
</script>

<svelte:head>
	<title>Zatiaras Juice Merah Delima Berau | Pesan Online</title>
	<meta
		name="description"
		content="Zatiaras Juice Outlet Merah Delima Berau. Pesan online, lalu ambil di outlet."
	/>
	<link rel="canonical" href={url} />
	{@html ldBusiness}
	{@html ldCrumb}
</svelte:head>

<OutletPage {outlet} onOrder={orderHere} />
