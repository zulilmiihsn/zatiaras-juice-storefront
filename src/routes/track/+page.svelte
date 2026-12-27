<script lang="ts">
	import './track-hero.css';
	import './track-history.css';
	import './track-responsive.css';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { listOrders } from '$lib/stores/orders';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import type { Order } from '$lib/core/contracts';
	import { isOrderCode } from '$lib/core/order-code';
	import { hasActiveOrders, normalizeTrackCode, refreshActiveOrders } from './track-helpers';
	import TrackHero from './TrackHero.svelte';
	import TrackHistory from './TrackHistory.svelte';

	const title = 'Lacak Pesanan | Zatiaras Juice';
	const desc =
		'Cek status pesanan Zatiaras Juice dengan kode pesanan atau riwayat di perangkat ini.';

	let id = $state('');
	const code = $derived(normalizeTrackCode(id));
	const complete = $derived(isOrderCode(code));
	let input = $state<HTMLInputElement>();
	let searchError = $state('');
	let searching = $state(false);
	let loadingHistory = $state(true);
	let refreshing = $state(false);
	let refreshIncomplete = $state(false);
	let mine = $state<Order[]>([]);

	onMount(() => {
		mine = listOrders().slice().reverse();
		loadingHistory = false;
		void refreshOrders();
	});

	async function refreshOrders(): Promise<void> {
		if (!hasActiveOrders(mine) || refreshing) return;
		refreshing = true;
		refreshIncomplete = false;
		const res = await refreshActiveOrders(mine);
		if (res) {
			mine = res.orders;
			refreshIncomplete = res.incomplete;
		}
		refreshing = false;
	}

	async function handleSearch(): Promise<void> {
		if (searching) return;
		if (code && !complete) {
			searchError = 'Periksa kode pesanan. Kode diawali ZT- dan diikuti 6 huruf atau angka.';
			input?.focus();
			return;
		}
		if (!code) {
			searchError = 'Masukkan kode pesanan.';
			input?.focus();
			return;
		}
		searchError = '';
		searching = true;
		try {
			await goto('/order/' + encodeURIComponent(code));
		} catch {
			searchError = 'Pesanan belum bisa dibuka. Coba lagi.';
		} finally {
			searching = false;
		}
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Lacak', url: canonical('/track') }
		])
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/track')} />
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas track-page">
	<div class="track-shell">
		<TrackHero
			bind:id
			bind:input
			{code}
			{complete}
			{searchError}
			{searching}
			{loadingHistory}
			onclearerror={() => (searchError = '')}
			onsubmit={() => void handleSearch()}
		/>

		<TrackHistory
			orders={mine}
			{loadingHistory}
			{refreshing}
			{refreshIncomplete}
			onrefresh={refreshOrders}
		/>
	</div>
</div>
