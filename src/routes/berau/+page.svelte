<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import CityOutletPage from '$lib/components/CityOutletPage.svelte';

	const url = canonical('/berau');

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Berau', url }
		])
	);
</script>

<svelte:head>
	<title>Zatiaras Juice Berau | Merah Delima</title>
	<meta
		name="description"
		content="Zatiaras Juice Berau: outlet Merah Delima. Order pickup, menu, jam buka."
	/>
	<link rel="canonical" href={url} />
	{@html ldCrumb}
</svelte:head>

<CityOutletPage cityId="berau" fruit="alpukat" />
