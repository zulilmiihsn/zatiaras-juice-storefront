<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';

	const title = 'Kebijakan Privasi | Zatiaras Juice';
	const description =
		'Data apa yang dipakai saat kamu memesan di website Zatiaras Juice, untuk apa, siapa yang melihatnya, dan berapa lama disimpan.';
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Kebijakan Privasi', url: canonical('/privacy') }
		])
	);
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical('/privacy')} />
	{@html ldCrumb}
</svelte:head>

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<article class="mx-auto max-w-3xl px-4 sm:px-6">
		<PageHead
			title="Kebijakan Privasi"
			intro="Data apa yang dipakai saat kamu memesan, untuk apa, siapa yang melihat, dan berapa lama disimpan."
			tint="berry"
		/>

		<div class="legal-list mt-5 space-y-4">
			<section
				class="rounded-[1.75rem] border-2 border-brand/20 bg-brand-soft p-6 text-sm leading-relaxed text-ink sm:p-6"
				aria-labelledby="ringkas"
			>
				<h2 id="ringkas" class="font-bold">Singkatnya</h2>
				<ul class="mt-3 list-disc space-y-2 pl-5 marker:text-brand">
					<li>Untuk memesan, kami hanya meminta nama atau panggilan.</li>
					<li>
						Kami tidak meminta nomor WhatsApp, email, alamat rumah, atau data rekening dan kartu.
					</li>
					<li>Data pesanan di server website dihapus otomatis setelah lewat 60 hari.</li>
					<li>Data pesanan tidak dijual dan tidak dipakai untuk iklan.</li>
				</ul>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Data yang tercatat saat kamu memesan
				</h2>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Saat kamu menekan tombol pesan, server pesanan mencatat:
				</p>
				<ul class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-neutral-700">
					<li>Nama atau panggilan yang kamu isi.</li>
					<li>Outlet tujuan, menu, jumlah, dan pilihan ukuran, gula, serta es.</li>
					<li>Total harga, kode unik, dan nominal QRIS yang harus dibayar.</li>
					<li>Perkiraan waktu ambil, dan catatan pesanan jika kamu mengisinya.</li>
					<li>Kode pesanan, status pesanan, dan waktu setiap perubahan status.</li>
				</ul>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Jangan menulis data pribadi lain, seperti nomor telepon atau alamat, di kolom catatan.
				</p>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Untuk apa data dipakai
				</h2>
				<ul class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-neutral-700">
					<li>Menampilkan pesananmu kepada kasir outlet yang kamu pilih.</li>
					<li>Mencocokkan uang QRIS yang masuk dengan pesananmu lewat nominal dan kode unik.</li>
					<li>Menampilkan status pesanan di halaman pesanan.</li>
					<li>
						Menangani kendala, pembatalan, dan pengembalian dana yang berkaitan dengan pesanan.
					</li>
				</ul>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Siapa yang melihat atau memproses
				</h2>
				<ul class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-neutral-700">
					<li>
						<strong>Kru dan kasir outlet tujuan</strong> melihat pesananmu di sistem kasir Zatiaras. Setelah
						kasir menerima pesanan, pesanan dicatat sebagai transaksi penjualan outlet: nama, kode pesanan,
						menu, dan harga.
					</li>
					<li>
						<strong>Cloudflare</strong> menjalankan website dan menyimpan database pesanan atas nama kami.
					</li>
					<li>
						<strong>Bank atau aplikasi e-wallet yang kamu pakai</strong> memproses pembayaran QRIS sesuai
						kebijakan mereka. Kami tidak menerima nomor rekening, nomor kartu, atau PIN-mu. Notifikasi
						uang masuk yang dilihat kasir dapat memuat nama pembayar, sesuai yang ditampilkan penyedia
						QRIS.
					</li>
				</ul>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Halaman status pesanan bisa dibuka oleh siapa pun yang mengetahui kode pesananmu. Halaman
					itu menampilkan outlet, status, nominal, dan waktu ambil, tetapi tidak menampilkan nama
					dan catatan. Jangan membagikan kode pesanan kepada orang yang tidak perlu tahu.
				</p>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Berapa lama disimpan
				</h2>
				<ul class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-neutral-700">
					<li>
						Pesanan yang belum dibayar kedaluwarsa setelah 30 menit dan tidak lagi diproses outlet.
					</li>
					<li>
						Semua data pesanan di server website, termasuk riwayat statusnya, dihapus otomatis
						setelah lewat 60 hari.
					</li>
					<li>
						Catatan transaksi penjualan di sistem kasir outlet disimpan sebagai pembukuan usaha,
						selama diperlukan untuk keperluan itu dan kewajiban hukum.
					</li>
				</ul>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Data yang tersimpan di browsermu
				</h2>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Sebagian data hanya disimpan di penyimpanan lokal browser pada perangkat yang kamu pakai
					dan tidak dikirim ke server:
				</p>
				<ul class="mt-3 list-disc space-y-2 pl-5 text-base leading-relaxed text-neutral-700">
					<li>Isi keranjang dan outlet yang terakhir kamu pilih.</li>
					<li>Salinan pesananmu, agar bisa dibuka lagi dari halaman Lacak.</li>
					<li>
						Draf group order: nama, nomor WhatsApp, jadwal, dan menu. Draf ini belum dikirim ke
						outlet.
					</li>
					<li>Isian formulir feedback.</li>
					<li>
						Catatan interaksi website, seperti halaman dan menu yang dilihat, tanpa nama dan kontak.
					</li>
				</ul>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Data ini bertahan sampai kamu menghapus data situs dari pengaturan browser. Jangan memakai
					perangkat bersama untuk memasukkan data pribadi.
				</p>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">
					Peta, lokasi, dan WhatsApp
				</h2>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Saat peta dimuat, browser menghubungi OpenFreeMap untuk mengambil data peta area yang
					ditampilkan. Permintaan ini menyertakan informasi jaringan dan browser yang diperlukan
					untuk menampilkan peta. Baca <a
						class="underline underline-offset-4"
						href="https://openfreemap.org/privacy/"
						target="_blank"
						rel="noopener noreferrer">kebijakan privasi OpenFreeMap</a
					>. Jika kamu membuka petunjuk arah, lokasi outlet diteruskan ke Google Maps.
				</p>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Tombol “Gunakan Lokasi Saya” meminta izin browser setelah kamu menekannya. Koordinat
					dipakai sementara di perangkatmu untuk menyarankan kota, tidak disimpan, dan tidak dikirim
					ke server kami atau ke penyedia peta. Jika izin ditolak, pilihan kota dan outlet manual
					tetap tersedia.
				</p>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Jika kamu membuka WhatsApp dari website, website hanya menyiapkan draf pesan, misalnya
					kode dan status pesanan. Pesan baru terkirim setelah kamu menekan tombol kirim. Data yang
					kamu kirim lewat WhatsApp ditangani WhatsApp sesuai kebijakan mereka.
				</p>
			</section>

			<section class="rounded-[1.75rem] bg-white p-6 shadow-xs sm:p-8">
				<h2 class="legal-title font-display text-2xl font-extrabold text-ink">Hak kamu</h2>
				<p class="mt-3 text-base leading-relaxed text-neutral-700">
					Kamu bisa meminta salinan, perbaikan, atau penghapusan data pesananmu sebelum masa simpan
					60 hari berakhir. Hubungi <a class="underline underline-offset-4" href="/locations"
						>outlet tempat kamu memesan</a
					> dan sebutkan kode pesanan. Data yang wajib disimpan untuk pembukuan usaha dapat tetap disimpan
					sesuai ketentuan hukum. Permintaan diproses sesuai Undang-Undang Nomor 27 Tahun 2022 tentang
					Pelindungan Data Pribadi.
				</p>
			</section>

			<p class="px-1 text-xs leading-relaxed text-neutral-500">
				Terakhir diperbarui 28 November 2026. Jika cara kami memakai data berubah, halaman ini
				diperbarui lebih dulu sebelum perubahan itu berlaku.
			</p>
		</div>

		<nav
			class="mt-8 flex flex-wrap gap-x-5 gap-y-3 text-sm font-semibold"
			aria-label="Tautan terkait"
		>
			<a class="text-brand underline underline-offset-4 hover:text-brand-dark" href="/terms">
				Syarat & Ketentuan
			</a>
			<a class="text-brand underline underline-offset-4 hover:text-brand-dark" href="/feedback">
				Feedback
			</a>
			<a class="text-brand underline underline-offset-4 hover:text-brand-dark" href="/">
				Kembali ke Beranda
			</a>
		</nav>
	</article>
</div>
