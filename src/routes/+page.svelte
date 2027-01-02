<script lang="ts">
	import { onMount } from 'svelte';
	import '$lib/home/home.css';
	import { MENU } from '$lib/data/menu';
	import { FAQ } from '$lib/data/faq';
	import OutletFinder from '$lib/components/OutletFinder.svelte';
	import { canonical, orgJsonLd, websiteJsonLd, faqJsonLd, jsonLdTag } from '$lib/seo';
	import { makeShim } from '$lib/home/shim';
	import { startHeroRenderer } from '$lib/home/hero-renderer';
	import { startChoreo } from '$lib/home/choreo';
	import BrandSymbols from '$lib/home/sections/BrandSymbols.svelte';
	import HeroSection from '$lib/home/sections/HeroSection.svelte';
	import ProofSection from '$lib/home/sections/ProofSection.svelte';
	import ThickSection from '$lib/home/sections/ThickSection.svelte';
	import FavoritesSection from '$lib/home/sections/FavoritesSection.svelte';
	import MenuTeaserSection from '$lib/home/sections/MenuTeaserSection.svelte';
	import OrderDemoSection from '$lib/home/sections/OrderDemoSection.svelte';
	import FaqSection from '$lib/home/sections/FaqSection.svelte';
	import SocialSection from '$lib/home/sections/SocialSection.svelte';

	const title = 'Zatiaras Juice | Jus Buah Segar & Alpukat Kocok';
	const desc =
		'Zatiaras Juice punya jus buah, alpukat kocok, smoothies bowl, dan camilan. Lihat pilihan menu dan outlet di Samarinda, Berau, dan Balikpapan.';
	const ldOrg = jsonLdTag(orgJsonLd());
	const ldWebsite = jsonLdTag(websiteJsonLd());
	const ldFaq = jsonLdTag(faqJsonLd(FAQ));

	// Kunci gerak -> menu resmi. Urutan "Paling sering dipesan" dari pemilik: Jus Alpukat, Alpukat Kocok, Jus Mangga.
	const SLUG: Record<string, string> = {
		alpukat: 'jus-alpukat',
		kocok: 'hero-signature',
		mangga: 'jus-mangga',
		stroberi: 'jus-stroberi'
	};
	const hero = [
		{ n: 'Jus Alpukat', k: 'alpukat' },
		{ n: 'Jus Mangga', k: 'mangga' },
		{ n: 'Jus Stroberi', k: 'stroberi' }
	];
	const favs = [{ k: 'alpukat' }, { k: 'kocok' }, { k: 'mangga' }];

	function item(k: string) {
		return MENU.find((m) => m.slug === SLUG[k]);
	}
	const F: Record<
		string,
		{ n: string; c: string; t: string; disc: string; tint: string; cup: string }
	> = {
		alpukat: {
			n: 'Jus Alpukat',
			c: '',
			t: item('alpukat')?.description ?? '',
			disc: '#FF1081',
			tint: '#9AC43C',
			cup: 'alpukat'
		},
		kocok: {
			n: 'Alpukat Kocok',
			c: '',
			t: item('kocok')?.description ?? '',
			disc: '#173C35',
			tint: '#9AC43C',
			cup: 'alpukat'
		},
		mangga: {
			n: 'Jus Mangga',
			c: '',
			t: item('mangga')?.description ?? '',
			disc: '#FF1081',
			tint: '#F4A629',
			cup: 'mangga'
		},
		stroberi: {
			n: 'Jus Stroberi',
			c: '',
			t: item('stroberi')?.description ?? '',
			disc: '#173C35',
			tint: '#F45B45',
			cup: 'stroberi'
		}
	};

	let root: HTMLElement;
	onMount(() => {
		const sh = makeShim(root);
		startChoreo(root, { F, hero, slugs: SLUG }, sh);
		// 3D dimuat setelah halaman tampil; perangkat lemah tetap memakai foto cup.
		startHeroRenderer(sh);
		return () => sh.destroy();
	});
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/')} />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={desc} />
	<meta property="og:url" content={canonical('/')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldOrg}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldWebsite}
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldFaq}
</svelte:head>

<div class="zh" bind:this={root}>
	<a class="skip" href="#favorit">Langsung ke menu favorit</a>
	<canvas id="cup3d" aria-hidden="true"></canvas>
	<div id="cupclip" aria-hidden="true">
		<div id="cupfx">
			<img
				id="cupA"
				src="/home/img/cup-alpukat.webp"
				alt=""
				width="543"
				height="900"
				fetchpriority="high"
			/><img id="cupB" src="/home/img/cup-alpukat.webp" alt="" width="543" height="900" />
		</div>
	</div>
	<BrandSymbols />

	<div class="zh-main">
		<HeroSection {hero} />
		<ProofSection />
		<ThickSection />
		<FavoritesSection {favs} {F} />
		<MenuTeaserSection />
		<section class="out" id="outlet" aria-labelledby="outlet-judul">
			<div
				class="slot"
				data-slot
				data-hide
				data-tilt="0"
				style="left:50%;top:0;width:10vh;height:20vh"
			></div>
			<OutletFinder />
		</section>
		<OrderDemoSection />
		<FaqSection />
		<SocialSection />
	</div>
</div>

<style>
	/* Mockup tetap memesan ukuran penuh meski isi layarnya di luar jangkauan camera. */
	.zh :global(.phone .screen) {
		content-visibility: auto;
	}

	@media (prefers-reduced-motion: no-preference) {
		.zh :global(.acts .btn:active) {
			scale: 0.98;
		}
		.zh :global(.acts .btn .arr),
		.zh :global(.order-foot .btn .arr),
		.zh :global(.teaser .btn .arr),
		.zh :global(.fact-acts .btn .arr) {
			overflow: hidden;
		}
		@media (hover: hover) and (pointer: fine) {
			.zh :global(.btn:is(:hover, :focus-visible) .arr .arr-svg) {
				animation: pass-through 0.46s cubic-bezier(0.2, 0.82, 0.24, 1);
			}
		}
	}
	@keyframes pass-through {
		0% {
			translate: 0;
		}
		44% {
			translate: 155%;
		}
		45% {
			translate: -155%;
		}
		100% {
			translate: 0;
		}
	}
</style>
