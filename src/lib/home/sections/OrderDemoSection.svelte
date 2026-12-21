<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import OrderPhoneScreens from './OrderPhoneScreens.svelte';
</script>

<section class="order" id="pesan" aria-labelledby="pesan-judul">
	<div
		class="slot"
		data-slot
		data-hide
		data-tilt="0"
		style="left:50%;top:0;width:10vh;height:20vh"
	></div>
	<div class="order-pin">
		<div class="order-grid wrap">
			<div class="order-copy">
				<h2 id="pesan-judul" data-rise>Pesan dari HP, ambil di outlet</h2>
				<p class="lede" data-rise style="--d:60ms">
					Pilih dulu di web, bayar lewat QRIS, tinggal ambil saat pesanan siap
				</p>
				<ol class="how" id="how">
					<li class="on" data-step="1" data-rise>
						<button type="button" class="how-btn" aria-current="step">
							<span class="ic" aria-hidden="true"
								><svg
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fff"
									stroke-width="2.2"
									stroke-linecap="round"
									stroke-linejoin="round"><path d="M4 7h16M4 12h10M4 17h7" /></svg
								></span
							>
							<span class="how-text">
								<span class="how-short" aria-hidden="true">Pilih</span>
								<strong>Pilih menu, atur manis dan esnya</strong>
								<span>Pilih outlet, ukuran, manis, es, dan jumlahnya</span>
							</span>
						</button>
					</li>
					<li data-step="2" data-rise style="--d:80ms">
						<button type="button" class="how-btn">
							<span class="ic" aria-hidden="true"
								><svg
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fff"
									stroke-width="2.2"
									stroke-linecap="round"
									stroke-linejoin="round"
									><rect x="4" y="4" width="6.5" height="6.5" rx="1" /><rect
										x="13.5"
										y="4"
										width="6.5"
										height="6.5"
										rx="1"
									/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1" /><path
										d="M14 14h2.5v2.5M20 14v.01M14 20h.01M17 20h3v-3.5"
									/></svg
								></span
							>
							<span class="how-text">
								<span class="how-short" aria-hidden="true">QRIS</span>
								<strong>Bayar lewat QRIS</strong>
								<span>Bayar sesuai total yang tertera, sudah termasuk kode unik</span>
							</span>
						</button>
					</li>
					<li data-step="3" data-rise style="--d:160ms">
						<button type="button" class="how-btn">
							<span class="ic" aria-hidden="true"
								><svg
									viewBox="0 0 24 24"
									fill="none"
									stroke="#fff"
									stroke-width="2.2"
									stroke-linecap="round"
									stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg
								></span
							>
							<span class="how-text">
								<span class="how-short" aria-hidden="true">Ambil</span>
								<strong>Ambil di outlet</strong>
								<span>Kasir menerima pesanan, nomor antrean terbit, lalu jusnya dibuat</span>
							</span>
						</button>
					</li>
				</ol>
				<p class="order-cap" id="order-cap" aria-hidden="true">
					Pilih outlet, ukuran, manis, es, dan jumlahnya
				</p>
				<div class="order-foot" data-rise>
					<a class="btn btn-magenta" href="/menu"
						><span>Mulai pesan</span><span class="arr" aria-hidden="true"
							><ArrowIcon class="arr-svg" /></span
						></a
					>
				</div>
			</div>
			<div
				class="phone"
				id="phone"
				data-s="1"
				data-ui
				data-rise
				style="--d:120ms"
				role="img"
				aria-label="Simulasi layar pesan dari HP: pilih menu dan level manis/es, bayar lewat QRIS, lalu pantau nomor antrean ambil di outlet"
			>
				<OrderPhoneScreens />
			</div>
		</div>
	</div>
</section>
