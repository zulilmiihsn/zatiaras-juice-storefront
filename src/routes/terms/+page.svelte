<script lang="ts">
	import LegalLayout from '$lib/components/LegalLayout.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';

	const title = 'Syarat & Ketentuan | Zatiaras Juice';
	const description =
		'Informasi tentang penggunaan website, pemesanan pickup, outlet, group order, dan pembayaran Zatiaras Juice.';
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Syarat & Ketentuan', url: canonical('/terms') }
		])
	);
	const sections = [
		['ringkas', 'Ringkasan'],
		['layanan', 'Cakupan layanan'],
		['outlet', 'Outlet dan harga'],
		['pembayaran', 'Pesanan dan pembayaran'],
		['rame-rame', 'Pesan Rame-Rame'],
		['pengembalian', 'Pembatalan dan refund'],
		['sengketa', 'Sengketa dan hukum']
	] as const;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical('/terms')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<LegalLayout
	heading="Syarat &amp;"
	accent="Ketentuan"
	kind="terms"
	intro="Aturan memesan di website Zatiaras Juice untuk diambil di outlet."
	{sections}
>
	<section aria-labelledby="ringkas">
		<h2 class="font-editorial" tabindex="-1" id="ringkas">Singkatnya</h2>
		<p>
			Pesananmu kami buat setelah kasir menerima pembayaran QRIS-nya. Statusnya bisa kamu lihat di
			halaman pesanan.
		</p>
		<p>
			Bayar hanya ke QRIS yang tampil di halaman pesanan. Jangan bayar ke nomor atau rekening lain.
		</p>
	</section>
	<section aria-labelledby="layanan">
		<h2 class="font-editorial" tabindex="-1" id="layanan">Cakupan layanan</h2>
		<p>
			Website membantu pelanggan menjelajahi menu dan outlet Zatiaras Juice. V1 berfokus pada
			<strong>pickup di outlet</strong>; website ini tidak menawarkan layanan delivery.
		</p>
	</section>
	<section aria-labelledby="outlet">
		<h2 class="font-editorial" tabindex="-1" id="outlet">Outlet, harga, dan ketersediaan</h2>
		<p>
			Satu pesanan pickup ditujukan ke satu outlet. Harga dan ketersediaan mengikuti outlet yang
			dipilih dan dapat berbeda antar-outlet. Pilihan outlet dari website tidak menggantikan
			konfirmasi operasional outlet.
		</p>
	</section>
	<section aria-labelledby="pembayaran">
		<h2 class="font-editorial" tabindex="-1" id="pembayaran">Pesanan dan pembayaran</h2>
		<p>
			Waktu pembayaran 30 menit. Khusus Pesan Rame-Rame, waktunya mulai setelah outlet menyetujui
			pesanan dan jadwal ambil. Bayar lewat QRIS sesuai nominal yang tampil, termasuk kode unik jika
			ada. Kasir memproses pesanan setelah pembayaran masuk. Tampilan status di browser bukan bukti
			pembayaran.
		</p>
		<p>
			Bayar dengan nominal yang sama persis. Jika nominal berbeda, pembayaran masuk setelah pesanan
			kedaluwarsa, atau pesanan ditolak outlet padahal uang sudah masuk, hubungi outlet lewat
			WhatsApp dengan menyebut kode pesanan. Uang yang tidak berujung pada pesanan dikembalikan ke
			pembayar paling lambat 3 hari kerja setelah dikonfirmasi outlet.
		</p>
		<p>
			Pesanan biasa dapat diambil di hari yang sama, mulai 30 menit setelah checkout hingga jam
			tutup cabang yang dipilih. Semua jam pengambilan memakai WITA.
		</p>
	</section>
	<section aria-labelledby="rame-rame">
		<h2 class="font-editorial" tabindex="-1" id="rame-rame">Pesan Rame-Rame</h2>
		<p>
			Permintaan group order harus ditinjau outlet terlebih dahulu. Mengirim permintaan bukan
			berarti pesanan sudah disetujui atau pembayaran sudah diminta. Setelah dikirim, pantau
			keputusan outlet di halaman status pesanan. Draf yang belum dikirim hanya tersimpan di
			browsermu.
		</p>
	</section>
	<section aria-labelledby="pengembalian">
		<h2 class="font-editorial" tabindex="-1" id="pengembalian">Pembatalan, kendala, dan refund</h2>
		<p>
			Pesanan dapat dibatalkan dengan menghubungi outlet lewat WhatsApp selama belum mulai dibuat.
			Minuman yang sudah dibuat tidak bisa dibatalkan atau dikembalikan, kecuali ada kesalahan dari
			outlet. Outlet yang memutuskan apakah pesanan sudah mulai dibuat. Jika terjadi kendala pada
			pesanan, hubungi outlet lewat WhatsApp dengan menyebut kode pesanan; jangan mengirim data
			pembayaran rahasia melalui formulir feedback.
		</p>
	</section>
	<section aria-labelledby="sengketa">
		<h2 class="font-editorial" tabindex="-1" id="sengketa">Sengketa dan hukum yang berlaku</h2>
		<p>
			Ketentuan ini tunduk pada hukum Republik Indonesia. Perselisihan diselesaikan lebih dulu
			dengan musyawarah lewat outlet terkait. Jika belum selesai, pelanggan dapat mengadu ke Badan
			Penyelesaian Sengketa Konsumen atau menempuh jalur pengadilan yang berwenang.
		</p>
	</section>
	<p class="updated">Terakhir diperbarui 16 Desember 2026</p>
	<nav class="related" aria-label="Tautan terkait">
		<a href="/privacy">Kebijakan Privasi</a><a href="/feedback">Feedback</a><a href="/">
			Kembali ke Beranda
		</a>
	</nav>
</LegalLayout>
