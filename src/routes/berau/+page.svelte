<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { getOutletsByCity } from '$lib/core/outlets';
	import PageHead from '$lib/components/PageHead.svelte';
	import OutletCard from '$lib/components/OutletCard.svelte';

	const outlets = getOutletsByCity('berau');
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

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Zatiaras Berau"
			intro="Satu outlet di Tanjung Redeb. Pesan online, lalu ambil di sana."
			tint="avocado"
			cups={['avocado', 'avocado-chocolate']}
		/>
		<div class="mt-5 grid gap-4 sm:gap-5 md:grid-cols-2">
			{#each outlets as o (o.id)}
				<OutletCard outlet={o} source="city-berau" />
			{/each}
		</div>
		<div class="mt-8 text-center">
			<a
				href="/locations"
				class="inline-flex min-h-11 items-center text-base font-bold text-brand-dark hover:text-brand"
			>
				Lihat outlet di kota lain →
			</a>
		</div>
	</div>
</div>
