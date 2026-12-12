<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { getOutlet } from '$lib/core/outlets';
	import { onMount } from 'svelte';
	import { canonical, localBusinessJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';

	const outlet = getOutlet('juanda')!;
	const url = canonical('/samarinda/juanda');

	const ldBusiness = jsonLdTag(
		localBusinessJsonLd({
			name: 'Juanda Samarinda',
			url,
			hours: 'Mo-Su 07:00-23:00',
			city: 'Samarinda',
			address: outlet.address
		})
	);
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Outlet', url: canonical('/locations') },
			{ name: 'Juanda Samarinda', url }
		])
	);
	onMount(() => track('outlet_view', { outlet: 'juanda' }));

	function orderHere() {
		track('outlet_selected', { outlet: 'juanda', city: 'Samarinda', source: 'outlet-page' });
		void goto('/menu?outlet=juanda');
	}
</script>

<svelte:head>
	<title>Zatiaras Juice Juanda Samarinda | Pesan Online</title>
	<meta
		name="description"
		content="Zatiaras Juice Outlet Juanda Samarinda. Buka setiap hari 07:00–23:00 WITA. Pilih menu untuk pickup."
	/>
	<link rel="canonical" href={url} />
	{@html ldBusiness}
	{@html ldCrumb}
</svelte:head>

<OutletPage {outlet} onOrder={orderHere} />
