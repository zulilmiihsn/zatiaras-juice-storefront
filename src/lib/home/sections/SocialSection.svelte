<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
</script>

<section class="soc" id="sosial" aria-labelledby="sosial-judul">
	<div
		class="slot"
		data-slot
		data-hide
		data-tilt="0"
		style="left:50%;top:0;width:10vh;height:20vh"
	></div>
	<div class="soc-in wrap">
		<div class="soc-copy">
			<h2 id="sosial-judul" data-rise>Lihat jusnya dibuat</h2>
			<p data-rise style="--d:100ms">
				Intip buahnya dipotong, diblender, dan dituang. Menu baru dan kabar outlet juga ada di sana
			</p>
			<div data-rise style="--d:140ms">
				<a
					class="btn btn-magenta"
					href="https://instagram.com/zatiaras_juice"
					target="_blank"
					rel="noopener"
					><span>Ikuti @zatiaras_juice</span><span class="arr" aria-hidden="true"
						><ArrowIcon class="arr-svg" /></span
					></a
				>
			</div>
		</div>
		<ul class="reels" role="list">
			<li data-rise style="--d:80ms">
				<a
					class="reel r1"
					href="https://instagram.com/zatiaras_juice/reels/"
					target="_blank"
					rel="noopener"
					aria-label="Tonton Reels: Dari etalase ke blender"
				>
					<img
						src="/home/img/etalase-foto-reel.webp"
						alt=""
						loading="lazy"
						decoding="async"
						width="540"
						height="585"
					/><span class="play" aria-hidden="true"></span><span class="cap"
						>Dari etalase ke blender</span
					></a
				>
			</li>
			<li data-rise style="--d:160ms">
				<a
					class="reel r2"
					href="https://instagram.com/zatiaras_juice/reels/"
					target="_blank"
					rel="noopener"
					aria-label="Tonton Reels: Potongan alpukat, diblender saat dipesan"
				>
					<img
						src="/home/img/frozen-reel.webp"
						alt=""
						loading="lazy"
						decoding="async"
						width="540"
						height="720"
					/><span class="play" aria-hidden="true"></span><span class="cap"
						>Potongan alpukat, diblender saat dipesan</span
					></a
				>
			</li>
			<li data-rise style="--d:240ms">
				<a
					class="reel r3"
					href="https://instagram.com/zatiaras_juice/reels/"
					target="_blank"
					rel="noopener"
					aria-label="Tonton Reels: Kentalnya beneran"
				>
					<img
						class="cupimg"
						src="/home/img/cup-alpukat.webp"
						alt=""
						loading="lazy"
						decoding="async"
						width="543"
						height="900"
					/><span class="play" aria-hidden="true"></span><span class="cap">Kentalnya beneran</span
					></a
				>
			</li>
		</ul>
	</div>
</section>
