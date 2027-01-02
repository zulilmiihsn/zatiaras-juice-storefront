<script lang="ts">
	import EraseDeviceData from '$lib/components/legal/EraseDeviceData.svelte';
	import LegalLayout from '$lib/components/LegalLayout.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';

	const title = 'Kebijakan Privasi | Zatiaras Juice';
	const description =
		'Data apa yang dipakai saat kamu memesan di website Zatiaras Juice, untuk apa, siapa yang melihatnya, dan berapa lama disimpan.';
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Kebijakan Privasi', url: canonical('/privacy') }
		])
	);
	const sections = [
		['ringkas', 'Ringkasan'],
		['data-pesanan', 'Data pesanan'],
		['penggunaan', 'Penggunaan data'],
		['akses', 'Akses data'],
		['masa-simpan', 'Masa penyimpanan'],
		['browser', 'Data di browser'],
		['lokasi', 'Peta, lokasi, dan WhatsApp'],
		['hak', 'Hak kamu']
	] as const;
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={description} />
	<link rel="canonical" href={canonical('/privacy')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<LegalLayout
	heading="Kebijakan"
	accent="Privasi"
	kind="privacy"
	intro="Data yang kami catat saat kamu memesan, cara kami menggunakannya, dan hak kamu."
	{sections}
>
	<section aria-labelledby="ringkas">
		<h2 class="font-editorial" tabindex="-1" id="ringkas">Singkatnya</h2>
		<ul>
			<li>Untuk pesanan biasa, isi nama atau panggilan. Nomor WhatsApp bersifat opsional.</li>
			<li>
				Untuk Pesan Rame-Rame, outlet menerima nomor WhatsApp dan jadwal ambil untuk mengonfirmasi
				pesanan. Kami tidak meminta email, alamat rumah, atau data rekening dan kartu.
			</li>
			<li>Data pesanan di server website dihapus otomatis setelah lewat 60 hari.</li>
			<li>Data pesanan tidak dijual dan tidak dipakai untuk iklan.</li>
		</ul>
	</section>
	<section aria-labelledby="data-pesanan">
		<h2 class="font-editorial" tabindex="-1" id="data-pesanan">
			Data yang tercatat saat kamu memesan
		</h2>
		<p>Saat kamu menekan tombol pesan, server pesanan mencatat:</p>
		<ul>
			<li>Nama atau panggilan yang kamu isi.</li>
			<li>
				Nomor WhatsApp jika kamu mengisinya. Pesan Rame-Rame memerlukan nomor dan jadwal ambil.
			</li>
			<li>Outlet tujuan, menu, jumlah, dan pilihan ukuran, gula, serta es.</li>
			<li>Total harga, kode unik, dan nominal QRIS yang harus dibayar.</li>
			<li>Perkiraan waktu ambil, dan catatan pesanan jika kamu mengisinya.</li>
			<li>Kode pesanan, status pesanan, dan waktu setiap perubahan status.</li>
		</ul>
		<p>Jangan menulis data pribadi lain, seperti nomor telepon atau alamat, di kolom catatan.</p>
		<p>
			Saat kamu mengirim masukan, kami mencatat outlet, topik, isi masukan, serta kode pesanan dan
			nomor WhatsApp jika kamu mengisinya. Nomor itu hanya dipakai untuk membalas masukanmu.
		</p>
	</section>
	<section aria-labelledby="penggunaan">
		<h2 class="font-editorial" tabindex="-1" id="penggunaan">Untuk apa data dipakai</h2>
		<ul>
			<li>Menampilkan pesananmu kepada kasir outlet yang kamu pilih.</li>
			<li>Menghubungimu lewat WhatsApp jika ada yang perlu dikonfirmasi terkait pesananmu.</li>
			<li>Mencocokkan uang QRIS yang masuk dengan pesananmu lewat nominal dan kode unik.</li>
			<li>Menampilkan status pesanan di halaman pesanan.</li>
			<li>Menangani kendala, pembatalan, dan pengembalian dana yang berkaitan dengan pesanan.</li>
		</ul>
	</section>
	<section aria-labelledby="akses">
		<h2 class="font-editorial" tabindex="-1" id="akses">Siapa yang melihat atau memproses</h2>
		<ul>
			<li>
				<strong>Kru dan kasir outlet tujuan</strong> melihat pesananmu di sistem kasir Zatiaras. Setelah
				kasir menerima pesanan, pesanan dicatat sebagai transaksi penjualan outlet: nama, kode pesanan,
				menu, dan harga.
			</li>
			<li><strong>Pemilik outlet</strong> membaca masukan yang kamu kirim.</li>
			<li>
				<strong>Cloudflare</strong> menjalankan website dan menyimpan database pesanan dan masukan atas
				nama kami.
			</li>
			<li>
				<strong>Bank atau aplikasi e-wallet yang kamu pakai</strong> memproses pembayaran QRIS sesuai
				kebijakan mereka. Kami tidak menerima nomor rekening, nomor kartu, atau PIN-mu. Notifikasi uang
				masuk yang dilihat kasir dapat memuat nama pembayar, sesuai yang ditampilkan penyedia QRIS.
			</li>
		</ul>
		<p>
			Halaman status pesanan bisa dibuka oleh siapa pun yang mengetahui kode pesananmu. Halaman itu
			menampilkan outlet, status, nominal, dan waktu ambil. Nama, nomor WhatsApp, dan catatan tidak
			tampil untuk umum. Jangan membagikan kode pesanan kepada orang yang tidak perlu tahu.
		</p>
	</section>
	<section aria-labelledby="masa-simpan">
		<h2 class="font-editorial" tabindex="-1" id="masa-simpan">Berapa lama disimpan</h2>
		<ul>
			<li>
				Pesanan yang belum dibayar kedaluwarsa setelah 30 menit dan tidak lagi diproses outlet.
			</li>
			<li>
				Semua data pesanan di server website, termasuk riwayat statusnya, dihapus otomatis setelah
				lewat 60 hari.
			</li>
			<li>Masukan dihapus otomatis setelah lewat 90 hari.</li>
			<li>
				Untuk mencegah pesanan palsu, server mencatat kode acak dari alamat internetmu saat memesan.
				Kode ini dipakai selama 30 menit dan dihapus paling lambat keesokan harinya.
			</li>
			<li>
				Catatan transaksi penjualan di sistem kasir outlet disimpan sebagai pembukuan usaha, selama
				diperlukan untuk keperluan itu dan kewajiban hukum.
			</li>
		</ul>
	</section>
	<section aria-labelledby="browser">
		<h2 class="font-editorial" tabindex="-1" id="browser">Data yang tersimpan di browsermu</h2>
		<p>Browser menyimpan data berikut di perangkat yang kamu pakai.</p>
		<ul>
			<li>Isi keranjang dan outlet yang terakhir kamu pilih.</li>
			<li>Salinan pesananmu, agar bisa dibuka lagi dari halaman Lacak.</li>
			<li>
				Draf Pesan Rame-Rame berisi nama, nomor WhatsApp, jadwal, dan menu. Draf belum terkirim ke
				outlet.
			</li>
		</ul>
		<p>
			Saat pesanan dikirim, tab ini juga menyimpan salinan sementara, termasuk nomor WhatsApp jika
			diisi, supaya pesanan bisa dicek kembali kalau koneksi terputus. Salinan sementara dihapus
			setelah halaman pesanan terbuka. Data lainnya bertahan sampai kamu menghapusnya dengan tombol
			di bawah atau dari pengaturan browser. Di perangkat bersama, hapus datamu setelah selesai.
		</p>
		<EraseDeviceData />
	</section>
	<section aria-labelledby="lokasi">
		<h2 class="font-editorial" tabindex="-1" id="lokasi">Peta, lokasi, dan WhatsApp</h2>
		<p>
			Saat peta dimuat, browser menghubungi OpenFreeMap untuk mengambil data peta area yang
			ditampilkan. Permintaan ini menyertakan informasi jaringan dan browser yang diperlukan untuk
			menampilkan peta. Baca <a
				href="https://openfreemap.org/privacy/"
				target="_blank"
				rel="noopener noreferrer"
			>
				kebijakan privasi OpenFreeMap
			</a>. Jika kamu membuka petunjuk arah, lokasi outlet diteruskan ke Google Maps.
		</p>
		<p>
			Jika kamu belum pernah memilih outlet, website memakai perkiraan kota dari alamat IP untuk
			menampilkan outlet awal. Perkiraan ini bisa keliru, tidak disimpan, dan bisa kamu ganti kapan
			saja.
		</p>
		<p>
			Tombol “Gunakan Lokasi Saya” meminta izin browser setelah kamu menekannya. Jika izin sudah
			pernah kamu berikan dan kamu belum memilih outlet, lokasi dipakai langsung. Koordinat dipakai
			sementara di perangkatmu untuk menyarankan kota, tidak disimpan, dan tidak dikirim ke server
			kami atau ke penyedia peta. Jika izin ditolak, pilihan kota dan outlet manual tetap tersedia.
		</p>
		<p>
			Jika kamu membuka WhatsApp dari website, website hanya menyiapkan draf pesan, misalnya kode
			dan status pesanan. Pesan baru terkirim setelah kamu menekan tombol kirim. Data yang kamu
			kirim lewat WhatsApp ditangani WhatsApp sesuai kebijakan mereka.
		</p>
	</section>
	<section aria-labelledby="hak">
		<h2 class="font-editorial" tabindex="-1" id="hak">Hak kamu</h2>
		<p>
			Kamu bisa meminta salinan, perbaikan, atau penghapusan data pesananmu sebelum masa simpan 60
			hari berakhir. Hubungi <a href="/locations">outlet tempat kamu memesan</a> dan sebutkan kode pesanan.
			Data yang wajib disimpan untuk pembukuan usaha dapat tetap disimpan sesuai ketentuan hukum. Permintaan
			diproses sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi.
		</p>
	</section>

	<p class="updated">
		Terakhir diperbarui 27 Desember 2026. Jika cara kami memakai data berubah, halaman ini
		diperbarui lebih dulu sebelum perubahan itu berlaku.
	</p>

	<nav class="related" aria-label="Tautan terkait">
		<a href="/terms"> Syarat & Ketentuan </a>
		<a href="/feedback"> Feedback </a>
		<a href="/"> Kembali ke Beranda </a>
	</nav>
</LegalLayout>
