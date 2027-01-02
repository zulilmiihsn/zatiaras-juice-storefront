<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import CityOutletPage from '$lib/components/CityOutletPage.svelte';

	const url = canonical('/balikpapan');
	const title = 'Jus, Camilan & Smoothies Bowl di Balikpapan | Zatiaras Juice';
	const description =
		'Cari jus, camilan, atau smoothies bowl di Balikpapan? Temukan menu dan jam buka Zatiaras Juice Kutilang, Gunung Bahagia.';

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Balikpapan', url }
		])
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={description} />
	<meta property="og:url" content={url} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<CityOutletPage
	cityId="balikpapan"
	fruit="stroberi"
	menuDescription="Di Kutilang, pilihan menu mencakup jus buah, camilan, salad buah, serta smoothies bowl alpukat, mangga, dan mixberry."
/>
