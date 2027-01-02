<script lang="ts">
	import type { PageProps } from './$types';
	import logo from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>QR pesan di outlet | Zatiaras Juice</title>
	<meta name="robots" content="noindex,nofollow" />
</svelte:head>

<div class="mx-auto max-w-6xl px-4 pt-4 pb-10 sm:px-6">
	<div class="tools mb-8 flex flex-wrap items-center justify-between gap-4">
		<h1 class="font-editorial text-4xl font-extrabold">
			Pesan di <span class="text-brand">outlet</span>
		</h1>
		{#if data.enabled && !data.local}
			<button
				type="button"
				class="tap-scale rounded-full bg-brand px-6 py-3 font-bold text-white"
				onclick={() => window.print()}
			>
				Cetak QR
			</button>
		{/if}
	</div>
	{#if !data.enabled}
		<p role="status">Pemesanan mandiri belum aktif di situs ini.</p>
	{:else}
		{#if data.local}
			<p class="mb-5 text-sm text-muted">
				Pratinjau lokal. Buka tautan di perangkat ini. QR untuk HP pelanggan memerlukan alamat situs
				yang dapat diakses dari HP.
			</p>
		{/if}
		<div class="posters">
			{#each data.outlets as outlet (outlet.id)}
				<section>
					<img class="mx-auto h-9" src={logo} alt="Zatiaras Juice" />
					<h2 class="font-editorial">Pindai untuk <span class="text-brand">pesan</span></h2>
					<p>{outlet.name}, {outlet.city}</p>
					<img class="qr" src={outlet.qr} alt={`QR pemesanan ${outlet.name}`} />
					<strong>Bayar di kasir</strong>
					<div class="tools mt-6 grid gap-3">
						<a class="phone tap-scale" data-sveltekit-reload href={outlet.link}>
							Buka menu pelanggan
						</a>
						<a class="tablet tap-scale" data-sveltekit-reload href={outlet.link + '?tablet=1'}>
							Mode tablet kasir
						</a>
					</div>
				</section>
			{/each}
		</div>
	{/if}
</div>

<style>
	.posters {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr));
		gap: 1.25rem;
	}
	section {
		border-radius: 1.7rem;
		text-align: center;
		padding: 2rem 1.25rem 1.25rem;
		background: linear-gradient(160deg, var(--color-brand-wash), white 54%);
		border: 1px solid var(--color-line);
	}
	h2 {
		font-size: clamp(1.9rem, 3vw, 2.25rem);
		line-height: 1.04;
		margin: 1.5rem auto 0.7rem;
		max-width: 12ch;
	}
	.qr {
		width: min(100%, 16rem);
		margin: 1rem auto;
	}
	.tools a {
		font-weight: 750;
		display: block;
		padding: 0.75rem;
		border-radius: 4rem;
	}
	.phone {
		background: var(--color-brand);
		color: white;
	}
	.tablet {
		color: var(--color-brand-dark);
		background: var(--color-brand-wash);
	}
	@media print {
		.tools {
			display: none;
		}
		.posters {
			display: block;
		}
		section {
			break-inside: avoid;
			break-after: page;
			border: none;
			padding: 10mm;
		}
		section:last-child {
			break-after: auto;
		}
		.qr {
			width: 100mm;
		}
	}
</style>
