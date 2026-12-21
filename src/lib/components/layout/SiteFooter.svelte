<script lang="ts">
	import FooterWave from '$lib/components/FooterWave.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import FooterLinks from './FooterLinks.svelte';
	import lockupFooter from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_TRANSPARENT_v01_2026-09-04.svg';
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';

	let { browsing }: { browsing: boolean } = $props();

	const WA_ICON_PATH =
		'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
</script>

<!-- PUBLIC FOOTER: magenta brand footer with wave divider -->
<footer
	id="footer-public"
	class="relative z-20 text-white [--footer-wave-width:max(100vw,760px)]"
	style:--footer-wave-scale={browsing ? 0.42 : 1}
	style="background: linear-gradient(to bottom, var(--color-cream) calc(var(--footer-wave-width) * var(--footer-wave-scale) * 0.24), #d90359 calc(var(--footer-wave-width) * var(--footer-wave-scale) * 0.255), #d90359 calc(var(--footer-wave-width) * var(--footer-wave-scale) * 1229 / 3840 + 120px), #b30053 100%)"
>
	<!-- Live Liquid 1 surface; the supplied 8K divider artwork is its still image. -->
	<FooterWave />

	<div
		class="relative z-10 mx-auto -mt-[calc(clamp(40px,var(--footer-wave-width)*0.06,144px)*var(--footer-wave-scale))] max-w-6xl px-4 pt-2 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] sm:px-6"
	>
		<!-- Top Centerpiece: Brand Lockup, Hotline WhatsApp, Socials -->
		<div
			class="motion-scroll flex flex-col items-center justify-center border-b border-white/18 pb-8 text-center sm:pb-12"
		>
			<h2
				class="text-[2.1rem] leading-[1.06] font-extrabold tracking-tight normal-case sm:text-5xl lg:text-6xl"
				style="font-family: 'ZJ Display', var(--font-sans);"
			>
				Pesan dari HP,<br />ambil di outlet
			</h2>
			<p class="mt-3 max-w-md text-[0.95rem] leading-relaxed text-white/95 sm:mt-4 sm:text-lg">
				Pilih menu, bayar lewat QRIS, lalu ambil saat pesanan siap.
			</p>
			<div
				class="mt-6 flex w-full max-w-[270px] flex-col items-stretch gap-2.5 sm:mt-8 sm:w-auto sm:max-w-none sm:flex-row sm:items-center sm:justify-center sm:gap-3"
			>
				<a
					href="/menu"
					class="group tap-scale inline-flex min-h-12 items-center justify-center gap-2.5 rounded-full bg-white py-2 pr-3 pl-6 text-base font-extrabold text-brand-dark transition-colors hover:bg-cream focus-visible:outline-white"
				>
					<span>Pesan sekarang</span>
					<span
						class="flex h-7 w-7 items-center justify-center rounded-full bg-brand/12 text-brand transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-x-0.5 group-hover:bg-brand group-hover:text-white"
						aria-hidden="true"
					>
						<ArrowIcon class="h-4 w-4" />
					</span>
				</a>
				<a
					href="https://wa.me/6281349882015"
					target="_blank"
					rel="noopener noreferrer"
					class="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-white/80 px-6 py-3 text-base font-bold text-white transition-colors hover:bg-white hover:text-brand-dark focus-visible:outline-white"
				>
					<svg class="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
						<path d={WA_ICON_PATH} />
					</svg>
					Tanya lewat WhatsApp
				</a>
			</div>
		</div>

		<!-- Compact footer: brand, outlet, bantuan -->
		<div
			class="grid grid-cols-2 gap-x-5 gap-y-7 pt-7 sm:grid-cols-[1.3fr_1fr_1fr] sm:gap-6 sm:pt-10 lg:grid-cols-[1.3fr_1fr_1fr_auto]"
		>
			<div class="col-span-2 flex items-start justify-between gap-4 sm:col-span-1 sm:block">
				<div class="min-w-0">
					<img
						src={lockupFooter}
						alt="Zatiaras Juice"
						class="h-10 w-auto brightness-0 invert sm:h-12"
					/>
					<p class="mt-2.5 text-base font-bold text-white">Buahnya Berasa!</p>
					<p class="mt-1.5 max-w-xs text-sm leading-relaxed text-white/90">
						Kedai jus dan minuman buah lokal yang membuat buah terasa nyata dalam setiap gelas.
					</p>
					<div class="mt-4 flex items-center gap-3">
						<a
							href="https://instagram.com/zatiaras_juice"
							target="_blank"
							rel="noopener noreferrer"
							aria-label="Instagram Zatiaras Juice"
							class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white hover:text-brand-dark focus-visible:outline-white"
						>
							<svg
								class="h-5 w-5"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								aria-hidden="true"
							>
								<rect width="18" height="18" x="3" y="3" rx="5" />
								<circle cx="12" cy="12" r="4" />
								<circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
							</svg>
						</a>
						<a
							href="https://wa.me/6281349882015"
							target="_blank"
							rel="noopener noreferrer"
							aria-label="WhatsApp Zatiaras Juice"
							class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white hover:text-brand-dark focus-visible:outline-white"
						>
							<svg class="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
								<path d={WA_ICON_PATH} />
							</svg>
						</a>
						<a
							href="/locations"
							aria-label="Lihat outlet Zatiaras"
							class="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 transition-colors hover:bg-white hover:text-brand-dark focus-visible:outline-white"
						>
							<svg
								class="h-5 w-5"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
								<circle cx="12" cy="10" r="3" />
							</svg>
						</a>
					</div>
				</div>
				<img
					src={zcup}
					alt=""
					aria-hidden="true"
					class="mt-1 h-16 w-auto shrink-0 opacity-90 brightness-0 invert sm:hidden"
				/>
			</div>

			<FooterLinks />

			<div class="hidden items-center justify-end pl-8 lg:flex">
				<img
					src={zcup}
					alt="Simbol Z resmi Zatiaras Juice"
					class="h-32 w-auto brightness-0 invert"
				/>
			</div>
		</div>

		<div class="mt-7 border-t border-white/18 pt-5 sm:mt-8">
			<div
				class="flex flex-col gap-2.5 text-xs text-white/90 sm:flex-row sm:items-center sm:justify-between"
			>
				<p>© {new Date().getFullYear()} Zatiaras Juice. Semua hak dilindungi.</p>
				<nav class="flex flex-wrap gap-x-4 gap-y-2" aria-label="Kebijakan website">
					<a href="/privacy" class="underline underline-offset-4 hover:text-white">Privasi</a>
					<a href="/terms" class="underline underline-offset-4 hover:text-white"
						>Syarat & Ketentuan</a
					>
				</nav>
				<p>Pickup-first · Tanpa Wajib Akun · Samarinda · Berau · Balikpapan</p>
			</div>
		</div>
	</div>
</footer>
