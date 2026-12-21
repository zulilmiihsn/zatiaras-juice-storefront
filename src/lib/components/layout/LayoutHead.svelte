<script lang="ts">
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';
	import { canonical, SITE_NAME } from '$lib/seo';

	let { showSocialMeta }: { showSocialMeta: boolean } = $props();
</script>

<svelte:head>
	<link rel="icon" href={zcup} />
	{#if showSocialMeta}
		<meta property="og:type" content="website" />
		<meta property="og:site_name" content={SITE_NAME} />
		<meta property="og:image" content={canonical('/images/og-zatiaras.jpg')} />
		<meta property="og:image:width" content="1200" />
		<meta property="og:image:height" content="630" />
		<meta property="og:image:alt" content="Lima cup jus segar Zatiaras Juice" />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:image" content={canonical('/images/og-zatiaras.jpg')} />
	{/if}
	<link
		rel="preload"
		href="/home/fonts/ZatiarasDisplay-ExtraBold-V2.4.woff2"
		as="font"
		type="font/woff2"
		crossorigin="anonymous"
	/>
	<link
		rel="preload"
		href="/home/fonts/ZatiarasDisplay-Bold-V2.4.woff2"
		as="font"
		type="font/woff2"
		crossorigin="anonymous"
	/>
</svelte:head>
