<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	let { hero }: { hero: { n: string; k: string }[] } = $props();
</script>

<section class="hero" id="atas" aria-labelledby="judul" data-s="0">
	<div class="hero-light" aria-hidden="true">
		<div class="light-base"></div>
	</div>
	<svg class="zcrop" viewBox="0 0 240 277.351" aria-hidden="true"><use href="#zcup" /></svg>
	<div class="hero-copy">
		<h1 id="judul">
			<span class="vh">Zatiaras Juice: </span><span class="ln a"><span>Buahnya</span></span><span
				class="ln b"
			>
				<span>Berasa</span>
			</span>
		</h1>
		<p class="sub">Diblender saat dipesan, jadi segarnya masih terasa. Manisnya sesuai selera.</p>
		<div class="acts">
			<a class="btn btn-ink" id="hero-order" href="/menu">
				<span>Pesan Sekarang</span><span class="arr" aria-hidden="true">
					<ArrowIcon class="arr-svg" />
				</span>
			</a><a class="btn btn-cream" href="/locations">Pilih Outlet</a>
		</div>
		<p class="tag"><b id="hero-tagline">{hero[0].n}</b></p>
	</div>
	<div class="stagebox">
		<div class="slot" data-slot data-tilt="-7" data-rx="0.05" data-fill="0.94">
			<img
				class="still"
				data-follow
				src="/home/img/cup-alpukat.webp"
				alt=""
				width="543"
				height="900"
			/>
		</div>
	</div>
	<div class="dots" role="group" aria-label="Pilih buah di hero">
		{#each hero as h, i (h.k)}<button
				type="button"
				aria-label={h.n}
				aria-current={i === 0 ? 'true' : 'false'}
			></button>{/each}
	</div>
	<svg class="flow back" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
		<path d="M0,96 C210,20 430,150 720,84 C1000,20 1210,128 1440,44 L1440,141 L0,141Z" />
	</svg>
	<svg class="flow" viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true">
		<path d="M0,96 C210,20 430,150 720,84 C1000,20 1210,128 1440,44 L1440,141 L0,141Z" />
	</svg>
</section>
