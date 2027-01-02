<script lang="ts">
	import { onMount } from 'svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import { CITIES, OUTLETS, getOutletsByCity } from '$lib/core/outlets';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import ProcessPanorama from './ProcessPanorama.svelte';
	import './about-base.css';
	import './about-motion.css';

	const title = 'Tentang Zatiaras Juice | Buahnya Berasa';
	const desc =
		'Kenali Zatiaras Juice, dari buah di etalase sampai jus di tanganmu. Temukan outlet kami di Samarinda, Berau, dan Balikpapan.';
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Tentang Kami', url: canonical('/about') }
		])
	);

	let interactive = $state(false);
	onMount(() => {
		interactive = true;
	});
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/about')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<div class="story zj-about-story mx-auto max-w-6xl px-4 sm:px-6">
	<header>
		<h1 class="motion-heading font-editorial"><span>Buahnya</span> <span>Berasa!</span></h1>
		<p class="motion-arrive">
			Di Zatiaras Juice, kami meracik jus di Samarinda, Berau, dan Balikpapan. Setiap gelas dimulai
			dari buah yang kamu pilih.
		</p>
	</header>

	<!-- Nilai produk: kartu terbesar, foto cup mengintip di kanan -->
	<ProcessPanorama {interactive} />

	<!-- Empat outlet -->
	<section class="cities scene-host" aria-labelledby="cities-title">
		<div>
			<h2 id="cities-title" class="font-editorial">
				{OUTLETS.length} outlet, <span>{CITIES.length} kota.</span>
			</h2>
			<ul>
				{#each CITIES as city (city.id)}
					<li class="motion-scroll">
						<a href={'/' + city.id} class="tap-scale">
							<strong>{city.name}</strong><span>
								{getOutletsByCity(city.id)
									.map((o) => o.name)
									.join(' · ')}
							</span><ArrowIcon direction="up-right" class="size-5" />
						</a>
					</li>
				{/each}
			</ul>
			<a href="/locations" class="primary tap-scale">
				Lihat semua outlet <ArrowIcon class="size-5" />
			</a>
		</div>
		<div class="art"><JuiceStillLife lead="mangga" /></div>
	</section>
	<div class="questions motion-scroll">
		<!-- Cara pesan -->
		<details>
			<summary>Cara pesan online</summary>
			<p>
				Pilih outlet, minuman, dan waktu ambil. Bayar lewat QRIS, lalu sebutkan nomor antrean di
				kasir saat pesanan siap.
			</p>
		</details>
		<!-- Kendala -->
		<details>
			<summary>Kalau menu habis setelah bayar?</summary>
			<p>
				Kalau outlet tidak bisa menerima pesananmu, uangmu dikembalikan. Tunjukkan kode pesanan dan
				bukti bayar ke kasir. <a href="/terms">Cek ketentuan pengembalian dana</a>.
			</p>
		</details>
	</div>
	<!-- Ajakan -->
	<a href="/menu" class="end tap-scale">
		<span class="font-editorial">Lihat menu <ArrowIcon class="size-[.75em]" /></span>
		<img src="/home/img/cup-naga.webp" alt="" loading="lazy" />
		<img src="/home/img/cup-alpukat.webp" alt="" loading="lazy" />
	</a>
</div>
