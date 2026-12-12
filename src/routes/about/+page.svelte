<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { KERN_MAP } from '$lib/kern';

	const title = 'Tentang Zatiaras Juice | Buahnya Berasa';
	const desc =
		'Storefront pickup mandiri Zatiaras Juice di Samarinda, Berau, Balikpapan. Temukan menu, kota, dan outlet pilihanmu.';

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Tentang Kami', url: canonical('/about') }
		])
	);
</script>

{#snippet kerned(text: string)}
	{#each text.split(' ') as word, wi}
		{#if wi > 0}{' '}{/if}<span class="whitespace-nowrap" aria-hidden="true"
			>{#each [...word] as ch}<span
					class="inline-block"
					style:transform={`translateY(${KERN_MAP[ch] ?? 0}em)`}>{ch}</span
				>{/each}</span
		>
	{/each}
{/snippet}

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/about')} />
	{@html ldCrumb}
</svelte:head>

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Buahnya Berasa"
			intro="Zatiaras Juice adalah kedai jus buah segar harian di Samarinda, Berau, dan Balikpapan."
			tint="choco"
			cups={['avocado', 'avocado-chocolate']}
		/>
	</div>
	<div class="mx-auto mt-6 max-w-5xl px-4 sm:mt-8 sm:px-6">
		<div class="grid gap-4 sm:grid-cols-2 sm:gap-5">
			<!-- Nilai produk: kartu terbesar, foto cup mengintip di kanan -->
			<article
				class="relative isolate overflow-hidden rounded-[2rem] p-7 pb-44 sm:col-span-2 sm:p-10 sm:pr-80"
				style:background="#cde48d"
			>
				<h2
					class="font-display text-4xl leading-[0.95] font-extrabold text-ink sm:text-5xl"
					aria-label="Dibuat saat dipesan"
				>
					{@render kerned('Dibuat saat')}
					<span class="text-[#33570c]">{@render kerned('dipesan')}</span>
				</h2>
				<p class="mt-4 max-w-md text-base leading-relaxed text-ink sm:text-lg">
					Setiap jus Zatiaras dibuat dari buah segar saat kamu memesan, jadi rasa buahnya berasa.
					Tingkat manis bisa diatur untuk menu yang mendukung.
				</p>
				<img
					src="/images/assortment/avocado-480.webp"
					alt=""
					class="pointer-events-none absolute right-1/2 -bottom-4 h-44 w-auto translate-x-1/2 drop-shadow-xl sm:right-8 sm:h-[115%] sm:translate-x-0"
				/>
			</article>

			<!-- Empat outlet -->
			<article
				class="relative isolate overflow-hidden rounded-[2rem] p-7 sm:p-8"
				style:background="#ffd56b"
			>
				<span
					class="pointer-events-none absolute -right-2 -bottom-10 -z-10 font-display text-[11rem] leading-none font-extrabold text-[#f5b94d]"
					aria-hidden="true">4</span
				>
				<h2 class="font-display text-3xl leading-[0.95] font-extrabold text-ink">
					4 outlet, 3 kota
				</h2>
				<ul class="mt-4 space-y-1 text-base text-ink">
					<li><strong>Samarinda</strong> · Juanda, Wahid Hasyim 1 (M Yamin)</li>
					<li><strong>Berau</strong> · Merah Delima</li>
					<li><strong>Balikpapan</strong> · Kutilang</li>
				</ul>
				<a
					href="/locations"
					class="tap-scale mt-6 inline-flex min-h-12 items-center rounded-full bg-ink px-6 text-sm font-bold text-white hover:bg-brand"
				>
					Lihat outlet →
				</a>
			</article>

			<!-- Cara pesan -->
			<article class="relative isolate overflow-hidden rounded-[2rem] bg-brand-soft p-7 sm:p-8">
				<h2 class="font-display text-3xl leading-[0.95] font-extrabold text-ink">
					Pesan online, ambil di outlet
				</h2>
				<ol class="mt-5 space-y-3 text-base text-ink">
					{#each ['Pilih menu dan jam datang', 'Bayar pakai QRIS', 'Ambil di kasir, sebut nomor antrean'] as step, n (step)}
						<li class="flex items-center gap-3">
							<span
								class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-extrabold text-white"
								>{n + 1}</span
							>
							{step}
						</li>
					{/each}
				</ol>
			</article>

			<!-- Kendala -->
			<article
				class="relative isolate overflow-hidden rounded-[2rem] p-7 sm:col-span-2 sm:p-8"
				style:background="#efcbb0"
			>
				<div class="sm:flex sm:items-center sm:gap-8">
					<h2 class="shrink-0 font-display text-3xl leading-[0.95] font-extrabold text-ink sm:w-64">
						Kalau ada kendala
					</h2>
					<p class="mt-3 text-base leading-relaxed text-ink sm:mt-0">
						Kalau menu yang kamu pesan ternyata habis, kasir tidak menerima pesanan itu dan uangmu
						dikembalikan. Datang saja ke kasir dengan bukti bayar.
					</p>
				</div>
			</article>
		</div>

		<!-- Ajakan -->
		<a
			href="/menu"
			class="tap-scale relative mt-12 flex flex-col items-center gap-3 overflow-hidden rounded-[2.5rem] bg-brand px-6 pt-9 pb-44 text-center text-white sm:items-start sm:px-10 sm:py-12 sm:pr-80 sm:text-left"
		>
			<span class="font-display text-4xl leading-none font-extrabold sm:text-5xl">Haus?</span>
			<span class="max-w-sm text-base text-white/90 sm:text-lg"
				>Pilih jus favoritmu, bayar pakai QRIS, tinggal ambil di outlet.</span
			>
			<span
				class="mt-2 inline-flex min-h-12 items-center rounded-full bg-cream px-7 text-base font-extrabold text-brand-dark"
				>Lihat menu →</span
			>
			<img
				src="/images/assortment/avocado-chocolate-480.webp"
				alt=""
				class="pointer-events-none absolute -bottom-6 left-1/2 h-44 w-auto -translate-x-[95%] -rotate-6 drop-shadow-xl sm:right-40 sm:left-auto sm:h-60 sm:translate-x-0"
			/>
			<img
				src="/images/assortment/mango-480.webp"
				alt=""
				class="pointer-events-none absolute -bottom-6 left-1/2 h-44 w-auto -translate-x-[5%] rotate-6 drop-shadow-xl sm:right-6 sm:left-auto sm:h-60 sm:translate-x-0"
			/>
		</a>
	</div>
</div>
