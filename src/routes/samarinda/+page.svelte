<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import CityOutletPage from '$lib/components/CityOutletPage.svelte';

	const url = canonical('/samarinda');
	const title = 'Jus & Camilan di Samarinda | Zatiaras Juice';
	const description =
		'Cari jus buah, alpukat kocok, atau camilan di Samarinda? Lihat menu, alamat, dan jam buka Zatiaras Juice Juanda dan M. Yamin.';

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Samarinda', url }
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
	cityId="samarinda"
	fruit="mangga"
	menuDescription="Di Juanda, pilihan menu mencakup jus buah, alpukat kocok, serta camilan seperti puding dan salad buah."
/>
