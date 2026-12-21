<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import CityOutletPage from '$lib/components/CityOutletPage.svelte';

	const url = canonical('/samarinda');

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Samarinda', url }
		])
	);
</script>

<svelte:head>
	<title>Zatiaras Juice Samarinda | Juanda + Wahid Hasyim 1</title>
	<meta
		name="description"
		content="Zatiaras Juice Samarinda: outlet Juanda dan Wahid Hasyim 1 (M Yamin). Order pickup, menu, jam buka."
	/>
	<link rel="canonical" href={url} />
	{@html ldCrumb}
</svelte:head>

<CityOutletPage cityId="samarinda" fruit="mangga" />
