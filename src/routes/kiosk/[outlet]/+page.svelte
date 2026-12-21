<script lang="ts">
	import { onMount } from 'svelte';
	import type { PageProps } from './$types';
	import { rupiah } from '$lib/core/whatsapp-order';
	import { formatOutletHours } from '$lib/core/outlets';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import KioskMenu from './KioskMenu.svelte';
	import { watchOrder } from '$lib/stores/order-updates';

	let { data }: PageProps = $props();
	const idleUrl = $derived('/kiosk/' + data.outlet.id + '?tablet=1');

	onMount(() => {
		// A tablet returns to a blank start screen. Reopening a cached page must recheck its session.
		const restore = (event: PageTransitionEvent) => {
			if (event.persisted) location.reload();
		};
		window.addEventListener('pageshow', restore);
		let reset: ReturnType<typeof setTimeout> | undefined;
		let watcher: ReturnType<typeof watchOrder> | undefined;
		if (data.view === 'receipt') {
			const { id, expiresAt } = data.order;
			reset = setTimeout(() => location.replace(idleUrl), Math.min(60_000, expiresAt - data.now));
			if (!data.order.queueLabel)
				watcher = watchOrder(id, async (signal) => {
					const response = await fetch('/api/orders/' + id, { signal, cache: 'no-store' });
					if (!response.ok) return false;
					const current = (await response.json()) as { state: string };
					if (signal.aborted || current.state === 'AWAITING_CASHIER') return false;
					location.reload();
					return true;
				});
		} else if (data.tablet && data.view === 'expired') {
			reset = setTimeout(() => location.replace(idleUrl), 5_000);
		}
		return () => {
			watcher?.close();
			clearTimeout(reset);
			window.removeEventListener('pageshow', restore);
		};
	});
</script>

<svelte:head>
	<title>Pesan di {data.outlet.name} | Zatiaras Juice</title>
	<meta name="robots" content="noindex,nofollow" />
	<meta name="referrer" content="no-referrer" />
	{#if data.tablet}
		<link rel="manifest" href={`/kiosk/${data.outlet.id}/app.webmanifest`} />
		<link rel="apple-touch-icon" href="/icons/kiosk-180.png" />
		<meta name="apple-mobile-web-app-capable" content="yes" />
		<meta name="apple-mobile-web-app-title" content="Zatiaras Kios" />
	{/if}
</svelte:head>

<div class="kiosk page-wash">
	{#if data.view === 'menu'}
		{#key data.sessionId}
			<KioskMenu
				outlet={data.outlet}
				sessionId={data.sessionId}
				tablet={data.tablet}
				menuProof={data.menuProof}
			/>
		{/key}
	{:else}
		<section class="welcome scene-host">
			<div class="art"><JuiceStillLife lead="mangga" /></div>
			<div class="copy">
				<p class="place">{data.outlet.name}, {data.outlet.city}</p>
				{#if data.view === 'idle'}
					<h1 class="font-editorial">Pesan <span>di sini.</span></h1>
					<p>Pilih minuman, lalu bayar lewat QRIS di kasir.</p>
					<button
						type="button"
						class="tap-scale"
						onclick={() => location.replace(idleUrl + '&start=1')}
						>Mulai pesan <ArrowIcon class="size-5" /></button
					>
				{:else if data.view === 'receipt'}
					{#if data.order.queueLabel}
						<h1 class="font-editorial">Nomor <span>antrean</span></h1>
						<div class="pass">
							<strong class="queue-number font-editorial">{data.order.queueLabel}</strong>
							<p>Kode pesanan {data.order.id}</p>
						</div>
						<p>Sebut nomor antrean ini saat mengambil pesanan.</p>
					{:else}
						<h1 class="font-editorial">Bayar di <span>kasir</span></h1>
						<div class="pass">
							<p>Kode pesanan</p>
							<strong class="font-editorial">{data.order.id}</strong>
							<b>{rupiah(data.order.total)}</b>
						</div>
						<p>
							Foto kode ini dan tunjukkan bersama bukti bayar. Kasir akan memberi nomor antrean.
						</p>
					{/if}
					<button type="button" class="tap-scale" onclick={() => location.replace(idleUrl)}
						>Selesai</button
					>
					<small>Layar kembali ke awal dalam maksimal satu menit.</small>
				{:else if data.view === 'expired'}
					<h1 class="font-editorial">Sesi <span>berakhir</span></h1>
					{#if data.tablet}
						<button type="button" class="tap-scale" onclick={() => location.replace(idleUrl)}
							>Kembali ke awal</button
						>
					{:else}
						<p>Pindai lagi QR pemesanan di outlet untuk memulai sesi baru.</p>
					{/if}
				{:else if data.view === 'closed'}
					<h1 class="font-editorial">Outlet <span>tutup</span></h1>
					<p>{formatOutletHours(data.outlet.hours)}</p>
					<button type="button" class="tap-scale" onclick={() => location.reload()}>Cek lagi</button
					>
				{:else}
					<h1 class="font-editorial">Pesan di <span>kasir</span></h1>
					<p>Pemesanan mandiri belum tersedia di outlet ini.</p>
				{/if}
			</div>
		</section>
	{/if}
</div>

<style>
	.kiosk {
		--wash-color: var(--color-brand-soft);
		max-width: 72rem;
		margin: auto;
		padding: 0 1.25rem 2rem;
	}
	.welcome {
		min-height: calc(100dvh - 6rem);
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: center;
		gap: 2rem;
	}
	.art {
		height: clamp(16rem, 39vw, 32rem);
		width: 90%;
		justify-self: center;
		order: 1;
	}
	h1 {
		font-weight: 800;
		line-height: 0.96;
		font-size: clamp(3rem, 6vw, 5.75rem);
		letter-spacing: -0.04em;
		margin: 0.6rem 0 1rem;
	}
	h1 span {
		color: var(--color-brand);
	}
	.place {
		font-weight: 750;
	}
	.copy > p:not(.place) {
		max-width: 32ch;
		line-height: 1.55;
		color: var(--color-muted);
	}
	button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.8rem;
		min-height: 3.5rem;
		margin-top: 1.5rem;
		border-radius: 99px;
		padding-inline: 2rem;
		font-weight: 800;
		font-size: 1.125rem;
		background: var(--color-brand);
		color: white;
	}
	.pass {
		color: var(--color-cream);
		background: var(--color-order-summary);
		display: grid;
		gap: 0.45rem;
		border-top: 3px solid var(--color-brand);
		border-radius: 1.5rem;
		padding: 1.35rem;
		margin: 1rem 0;
		max-width: 26rem;
	}
	.pass strong {
		font-size: clamp(1.9rem, 7vw, 3rem);
		line-height: 1.05;
	}
	.pass .queue-number {
		font-size: clamp(3rem, 10vw, 6rem);
		font-variant-numeric: tabular-nums;
	}
	.pass b {
		font-size: 1.25rem;
		border-top: 1px dashed #fff6;
		padding-top: 0.7rem;
		margin-top: 0.35rem;
	}
	small {
		display: block;
		color: var(--color-muted);
		margin-top: 0.8rem;
	}
	@media (min-width: 741px) and (orientation: portrait) {
		.welcome {
			grid-template-columns: minmax(0, 1fr);
			align-content: center;
			gap: clamp(1.5rem, 3dvh, 3rem);
		}
		.art {
			order: 0;
			width: min(80%, 42rem);
			height: clamp(18rem, 34dvh, 33rem);
		}
		.copy {
			width: min(100%, 35rem);
			justify-self: center;
			text-align: center;
		}
		.place {
			font-size: 1.05rem;
		}
		h1 {
			font-size: clamp(3.25rem, 7.2vw, 5.25rem);
		}
		.copy > p:not(.place),
		.pass {
			margin-inline: auto;
		}
		.copy > p:not(.place) {
			font-size: 1.125rem;
		}
		button {
			min-width: min(100%, 18rem);
			min-height: 4rem;
		}
	}
	@media (max-width: 740px) {
		.welcome {
			grid-template-columns: 1fr;
			align-content: center;
			gap: 1rem;
		}
		.art {
			order: 0;
			height: min(29svh, 15rem);
		}
		button {
			width: 100%;
		}
		.copy > p:not(.place) {
			max-width: none;
		}
	}
</style>
