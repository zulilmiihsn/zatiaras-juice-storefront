<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { rupiah } from '$lib/core/format';
	import { guidePath, MENU_GUIDES } from '$lib/data/menu-guides';
	import { breadcrumbJsonLd, canonical, jsonLdTag, SITE_NAME } from '$lib/seo';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const url = $derived(canonical(data.path));
	const title = $derived(`${data.title} | ${SITE_NAME}`);
	const crumbs = $derived(
		jsonLdTag(
			breadcrumbJsonLd([
				{ name: 'Beranda', url: canonical('/') },
				{ name: 'Menu', url: canonical('/menu') },
				{ name: data.name, url }
			])
		)
	);
	const menu = $derived(
		jsonLdTag(
			JSON.stringify({
				'@context': 'https://schema.org',
				'@type': 'Menu',
				name: data.title,
				description: data.description,
				url,
				inLanguage: 'id',
				hasMenuSection: data.branches
					.filter((branch) => branch.items.length)
					.map((branch) => ({
						'@type': 'MenuSection',
						name: `${branch.name}, ${branch.city}`,
						hasMenuItem: branch.items.map((item) => ({
							'@type': 'MenuItem',
							name: item.label,
							offers: {
								'@type': 'Offer',
								seller: { '@id': canonical(branch.path) + '#outlet' },
								priceCurrency: 'IDR',
								price: item.price,
								availability: item.available
									? 'https://schema.org/InStock'
									: 'https://schema.org/OutOfStock',
								url: canonical(item.href)
							}
						}))
					}))
			})
		)
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={data.description} />
	<link rel="canonical" href={url} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={data.description} />
	<meta property="og:url" content={url} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html crumbs}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html menu}
</svelte:head>

<article class="guide page-wash outlet-wash mx-auto max-w-5xl px-4 sm:px-6">
	<a class="tap-scale inline-flex min-h-11 items-center gap-2 text-sm font-bold" href="/menu">
		<ArrowIcon class="size-4 rotate-180" /> Semua menu
	</a>
	<header>
		<h1 class="motion-title font-editorial">{data.name}<span>.</span></h1>
		<p>{data.description}</p>
		<img src={`/images/fruit-story/${data.fruit}.webp`} alt="" />
	</header>
	{#each data.branches as branch (branch.id)}
		<section id={branch.id} aria-labelledby={`outlet-${branch.id}`}>
			<div>
				<h2 class="font-editorial" id={`outlet-${branch.id}`}>{branch.city}</h2>
				<a class="outlet tap-scale" href={branch.path}>
					{branch.name}
					<ArrowIcon direction="up-right" class="size-4" />
				</a>
			</div>
			{#if branch.items.length}
				<ul>
					{#each branch.items as item (item.label)}
						<li>
							<a href={item.href} class="item tap-scale">
								<span>{item.label}</span>
								{#if !item.available}<small>Habis</small>{/if}
								<strong class="tabular-nums">{rupiah(item.price)}</strong>
								<ArrowIcon class="size-4" />
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="self-center text-sm text-muted">
					Pilihan belum bisa ditampilkan.
					<a class="font-bold underline" href={branch.path}>Hubungi outlet {branch.name}</a>
				</p>
			{/if}
		</section>
	{/each}
	<nav aria-label="Pilihan menu lainnya">
		{#each MENU_GUIDES.filter((guide) => guidePath(guide) !== data.path) as guide (guide.slug)}
			<a href={guidePath(guide)} class="tap-scale">{guide.name} <ArrowIcon class="size-4" /></a>
		{/each}
	</nav>
</article>

<style>
	.guide {
		padding-block: 1rem 3rem;
		color: var(--color-ink);
	}
	header {
		position: relative;
		isolation: isolate;
		padding-block: clamp(1.25rem, 4vw, 3.5rem);
	}
	header img {
		position: absolute;
		z-index: -1;
		top: 0;
		right: 0;
		width: 23%;
		height: 100%;
		object-fit: contain;
		transform: rotate(10deg);
	}
	h1,
	h2 {
		font-weight: 800;
		line-height: 1.02;
		text-wrap: balance;
	}
	h1 {
		max-width: 77%;
		font-size: clamp(2.5rem, 7vw, 5.5rem);
	}
	h1 span {
		color: var(--color-brand);
	}
	header p {
		width: min(70%, 36rem);
		margin-top: 1rem;
		line-height: 1.6;
	}
	section {
		display: grid;
		grid-template-columns: 2fr 3fr;
		gap: 1rem;
		padding-block: clamp(1.25rem, 3vw, 2rem);
		border-top: 1px solid var(--color-line);
		scroll-margin-top: 7rem;
	}
	h2 {
		font-size: clamp(1.8rem, 4vw, 2.9rem);
	}
	.outlet,
	nav a,
	.item {
		display: flex;
		align-items: center;
		min-height: 44px;
		gap: 0.55rem;
		font-weight: 700;
	}
	.outlet {
		width: fit-content;
		color: var(--color-brand-dark);
	}
	li + li {
		border-top: 1px dashed var(--color-line);
	}
	.item {
		min-height: 52px;
		padding-block: 0.5rem;
	}
	.item span {
		flex: 1;
		overflow-wrap: anywhere;
	}
	.item small {
		color: var(--color-muted);
	}
	.item strong {
		white-space: nowrap;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1.5rem;
	}
	nav a {
		text-decoration: underline;
		text-underline-offset: 0.25em;
	}
	.item:hover,
	nav a:hover {
		color: var(--color-brand-dark);
	}
	@media (max-width: 650px) {
		section {
			grid-template-columns: 1fr;
			gap: 0.15rem;
		}
		header p {
			width: 100%;
			font-size: 0.95rem;
		}
		header img {
			top: 1rem;
			height: 4.75rem;
		}
		.item {
			font-size: 0.9rem;
		}
	}
</style>
