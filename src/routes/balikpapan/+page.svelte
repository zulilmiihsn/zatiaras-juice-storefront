<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import CityOutletPage from '$lib/components/CityOutletPage.svelte';

	const url = canonical('/balikpapan');

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Balikpapan', url }
		])
	);
</script>

<svelte:head>
	<title>Zatiaras Juice Balikpapan | Kutilang</title>
	<meta
		name="description"
		content="Zatiaras Juice Balikpapan: outlet Kutilang (Jl. Kutilang Raya No. 6, Gunung Bahagia). Order pickup dan menu."
	/>
	<link rel="canonical" href={url} />
	{@html ldCrumb}
</svelte:head>

<CityOutletPage cityId="balikpapan" fruit="stroberi" />
