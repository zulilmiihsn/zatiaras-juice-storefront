<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
</script>

<div class="screen" aria-hidden="true">
	<div class="phone-status">
		<span class="st-time">9:41</span>
		<span class="st-island"><i class="st-cam"></i></span>
		<span class="st-icons">
			<svg viewBox="0 0 46 12" fill="currentColor">
				<rect x="0" y="7" width="2.5" height="4" rx=".8" />
				<rect x="4" y="5" width="2.5" height="6" rx=".8" />
				<rect x="8" y="3" width="2.5" height="8" rx=".8" />
				<rect x="12" y="1" width="2.5" height="10" rx=".8" />
				<path
					d="M21 9.8a1.2 1.2 0 1 1 2.4 0 1.2 1.2 0 0 1-2.4 0Zm-2.2-2.2a4.6 4.6 0 0 1 6.8 0l-1.1 1.1a3 3 0 0 0-4.6 0l-1.1-1.1Zm-2.2-2.2a7.7 7.7 0 0 1 11.2 0l-1.1 1.1a6.1 6.1 0 0 0-9 0l-1.1-1.1Z"
				/>
				<rect
					x="30.5"
					y="1.5"
					width="12.5"
					height="9"
					rx="2.2"
					fill="none"
					stroke="currentColor"
					stroke-width="1.2"
					opacity=".45"
				/>
				<rect x="32.2" y="3.2" width="9.1" height="5.6" rx="1.1" />
				<rect x="44" y="4.2" width="1.5" height="3.6" rx=".6" opacity=".45" />
			</svg>
		</span>
	</div>
	<div class="screen-stage">
		<!-- Layar 1: Pilih menu & kustomisasi (sesuai /menu/[slug], DrinkOptions & OutletChoice) -->
		<div class="screen-pane" data-pane="1">
			<div class="bar">
				<span class="bar-back">
					<svg
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.3"
						stroke-linecap="round"
						stroke-linejoin="round"><path d="M20 12H4m7-7-7 7 7 7" /></svg
					>
					Menu
				</span>
				<span class="bar-outlet">
					<svg
						class="bar-pin"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.1"
						><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
							cx="12"
							cy="10"
							r="2.5"
						/></svg
					>
					<b>Juanda, Samarinda</b>
					<svg
						class="bar-chev"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2.2"
						stroke-linecap="round"
						stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg
					>
				</span>
			</div>
			<div class="shot">
				<img src="/home/img/cup-alpukat.webp" alt="" width="543" height="900" decoding="async" />
			</div>
			<div class="bd">
				<h4>Jus Alpukat</h4>
				<div>
					<div class="lbl">Ukuran</div>
					<div class="segs cols-2">
						<span class="seg on">Reguler 16 oz</span><span class="seg">Jumbo 22 oz</span>
					</div>
				</div>
				<div>
					<div class="lbl">Tingkat manis</div>
					<div class="segs cols-3">
						<span class="seg">Normal</span><span class="seg on">Kurang manis</span><span class="seg"
							>Tanpa gula</span
						>
					</div>
				</div>
				<div>
					<div class="lbl">Es</div>
					<div class="segs cols-3">
						<span class="seg">Normal</span><span class="seg on">Sedikit es</span><span class="seg"
							>Tanpa es</span
						>
					</div>
				</div>
			</div>
			<div class="pay-row">
				<span class="qty-pill"><span>−</span><b>1</b><span>+</span></span>
				<span class="pay-btn"><span>Tambah ke keranjang</span><ArrowIcon class="pay-arr" /></span>
			</div>
		</div>

		<!-- Layar 2: Bayar lewat QRIS (sesuai /order/[id] activePayment) -->
		<div class="screen-pane" data-pane="2">
			<ol class="osteps">
				<li class="current">
					<span class="omark">
						<svg viewBox="0 0 24 24"
							><rect x="3" y="3" width="6" height="6" rx="1" /><rect
								x="15"
								y="3"
								width="6"
								height="6"
								rx="1"
							/><rect x="3" y="15" width="6" height="6" rx="1" /><path
								d="M15 15h2v2h-2zM21 14v4m-6 3h6"
							/></svg
						>
					</span>
					<span>Bayar</span>
				</li>
				<li>
					<span class="omark">
						<svg viewBox="0 0 24 24"
							><path
								d="M6 7h12l-1.7 14H7.7L6 7ZM4 7h16M6 7l1-3h10l1 3M12 4V2m-5 10c4-3 6 3 10 0"
							/></svg
						>
					</span>
					<span>Dibuat</span>
				</li>
				<li>
					<span class="omark">
						<svg viewBox="0 0 24 24"
							><path d="M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4m-6 5 2 2 4-4" /></svg
						>
					</span>
					<span>Siap diambil</span>
				</li>
			</ol>
			<div class="ohead">
				<strong>Bayar dengan <span>QRIS</span></strong>
			</div>
			<div class="oticket">
				<div class="oticket-loc">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
						><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
							cx="12"
							cy="10"
							r="2.5"
						/></svg
					>
					<strong>Juanda, Samarinda</strong>
					<span class="oticket-act">Segarkan</span>
				</div>
				<div class="oticket-body">
					<div class="oticket-amt-row">
						<span>Total bayar</span>
						<span class="oticket-copy">Salin nominal</span>
					</div>
					<strong class="oticket-amt">Sesuai keranjang</strong>
					<div class="qris-box">
						<svg viewBox="0 0 21 21" class="qris-svg" shape-rendering="crispEdges">
							<path
								fill="#241A20"
								d="M0 0h7v7H0zm1 1v5h5V1zm1 1h3v3H2zm12-2h7v7h-7zm1 1v5h5V1zm1 1h3v3h-3zM0 14h7v7H0zm1 1v5h5v-5zm1 1h3v3H2zM9 0h2v2H9zm3 1h1v2h-1zM8 3h2v2H8zm3 1h2v1h-2zM8 6h1v2H8zm2 0h3v1h-3zm-9 3h2v2H1zm3 0h2v1H4zm3-1h2v3H7zm3 0h2v2h-2zm3 0h3v2h-3zm4 1h3v1h-3zm-16 3h1v2H1zm2-1h2v2H3zm3 1h2v1H6zm3-1h3v3H9zm4 0h2v2h-2zm3 1h2v2h-2zm3-1h2v3h-2zM9 14h2v2H9zm3 1h2v2h-2zm3-1h2v1h-2zm3 1h3v2h-3zM8 17h2v2H8zm3 1h2v3h-2zm3-1h3v2h-3zm4 1h2v2h-2zm-10 2h2v1H8zm6 0h3v1h-3z"
							/>
						</svg>
						<span class="qris-scan"></span>
					</div>
					<div class="oticket-cta">Simpan gambar QRIS</div>
					<div class="oticket-due">
						<span>Batas bayar <b>15 mnt</b></span>
						<span class="oticket-timer">14:52</span>
					</div>
				</div>
				<div class="oticket-code">
					<div>
						<span>Kode pesanan</span>
						<strong>ZJ-8421</strong>
					</div>
					<span class="oticket-code-copy">Salin</span>
				</div>
			</div>
		</div>

		<!-- Layar 3: Ambil di outlet (sesuai /order/[id] READY) -->
		<div class="screen-pane" data-pane="3">
			<ol class="osteps">
				<li class="done">
					<span class="omark">
						<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
					</span>
					<span>Bayar</span>
				</li>
				<li class="done">
					<span class="omark">
						<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
					</span>
					<span>Dibuat</span>
				</li>
				<li class="current">
					<span class="omark">
						<svg viewBox="0 0 24 24"
							><path d="M5 8h14l1 13H4L5 8Zm4 2V6a3 3 0 0 1 6 0v4m-6 5 2 2 4-4" /></svg
						>
					</span>
					<span>Siap diambil</span>
				</li>
			</ol>
			<div class="ohead">
				<strong>Siap diambil <span>sekarang</span></strong>
			</div>
			<div class="oticket">
				<div class="oticket-loc">
					<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
						><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 1 1 16 0Z" /><circle
							cx="12"
							cy="10"
							r="2.5"
						/></svg
					>
					<strong>Juanda, Samarinda</strong>
				</div>
				<div class="oticket-body pickup">
					<span class="queue-cap">Nomor antrean</span>
					<strong class="queue-num">014</strong>
					<div class="oticket-cta">
						<svg
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2.25"
							stroke-linecap="round"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5" /></svg
						>
						<span>Tunjukkan ke kasir</span>
					</div>
					<span class="oticket-route">Buka rute ke outlet ↗</span>
				</div>
				<div class="oticket-items">
					<strong>1× Jus Alpukat</strong>
					<span>Reguler 16 oz · Kurang manis · Sedikit es</span>
				</div>
				<div class="oticket-code">
					<div>
						<span>Kode pesanan</span>
						<strong>ZJ-8421</strong>
					</div>
					<span class="oticket-code-copy">Salin</span>
				</div>
			</div>
		</div>
	</div>
</div>
