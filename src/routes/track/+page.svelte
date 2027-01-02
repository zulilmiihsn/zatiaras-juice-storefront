<script lang="ts">
	import '../styles/support.css';
	import SupportIntro from '$lib/components/SupportIntro.svelte';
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
	let refreshMissing = $state(false);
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
		refreshMissing = false;
		const res = await refreshActiveOrders(mine);
		if (res) {
			mine = res.orders;
			refreshIncomplete = res.incomplete;
			refreshMissing = res.missing;
		}
		refreshing = false;
	}

	async function handleSearch(): Promise<void> {
		if (searching) return;
		if (code && !complete) {
			searchError = 'Gunakan ZT- diikuti 6 huruf atau angka.';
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
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas support-page track-page">
	<div class="support-shell">
		<SupportIntro tracking />
		<div class="support-stack">
			<TrackHero
				bind:id
				bind:input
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
				{refreshMissing}
				onrefresh={refreshOrders}
			/>
			<div class="support-foot">
				Ada kendala? <a href="/feedback" class="support-link">Buka bantuan</a>
			</div>
		</div>
	</div>
</div>
