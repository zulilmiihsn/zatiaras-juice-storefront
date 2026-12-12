<script lang="ts">
	import OutletPage from '$lib/components/OutletPage.svelte';
	import { onMount } from 'svelte';
	import { canonical, localBusinessJsonLd, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { track } from '$lib/analytics/events';
	import { goto } from '$app/navigation';
	import { getOutlet } from '$lib/core/outlets';

	// Tombol pesan mengikuti data outlet; aktif lagi otomatis bila outlet dibuka untuk pesanan web.
	const outlet = getOutlet('wahid-hasyim')!;
	const url = canonical('/samarinda/wahid-hasyim');

	const ldBusiness = jsonLdTag(
		localBusinessJsonLd({
			name: 'Wahid Hasyim 1 (M Yamin) Samarinda',
			url,
			hours: 'Mo-Su 07:00-23:00',
			city: 'Samarinda',
			address: outlet.address
		})
	);
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Samarinda', url: canonical('/samarinda') },
			{ name: 'Wahid Hasyim 1 (M Yamin)', url }
		])
	);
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

<svelte:head>
	<title>Zatiaras Juice Wahid Hasyim 1 (M Yamin) Samarinda</title>
	<meta
		name="description"
		content="Zatiaras Juice Outlet Wahid Hasyim 1 (M Yamin) Samarinda, samping kiri Universitas Widya Gama Mahakam. Buka setiap hari 07.00–23.00 WITA."
	/>
	<link rel="canonical" href={url} />
	{@html ldBusiness}
	{@html ldCrumb}
</svelte:head>

<OutletPage {outlet} onOrder={orderHere} />
