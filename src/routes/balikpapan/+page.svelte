<script lang="ts">
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { getOutletsByCity } from '$lib/core/outlets';
	import PageHead from '$lib/components/PageHead.svelte';
	import OutletCard from '$lib/components/OutletCard.svelte';

	const outlets = getOutletsByCity('balikpapan');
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

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Zatiaras Balikpapan"
			intro="Satu outlet di Balikpapan Selatan. Pesan online, lalu ambil di sana."
			tint="choco"
			cups={['avocado-chocolate', 'mango']}
		/>
		<div class="mt-5 grid gap-4 sm:gap-5 md:grid-cols-2">
			{#each outlets as o (o.id)}
				<OutletCard outlet={o} source="city-balikpapan" />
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
