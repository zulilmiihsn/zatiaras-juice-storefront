<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { MENU, CATEGORIES } from '$lib/data/menu';
</script>

<section class="teaser" id="menu" aria-labelledby="menu-judul">
	<div class="teaser-in wrap">
		<div class="teaser-copy">
			<p class="count" data-rise><span>{MENU.length}</span> menu</p>
			<h2 id="menu-judul" data-rise style="--d:60ms">Menu jus, mix, kocok, dan Baby</h2>
			<p data-rise style="--d:100ms">
				Pilih outlet dulu, harga mengikuti outlet. Manis dan es bisa diatur
			</p>
			<ul class="cats" data-rise style="--d:140ms">
				{#each CATEGORIES as c (c.slug)}<li>{c.name}</li>{/each}
			</ul>
			<div data-rise style="--d:180ms">
				<a class="btn btn-ink" href="/menu">
					<span>Lihat semua menu</span><span class="arr" aria-hidden="true">
						<ArrowIcon class="arr-svg" />
					</span>
				</a>
			</div>
		</div>
		<div class="teaser-stage" aria-hidden="true">
			<div class="ring"></div>
			<div class="slot" data-slot data-tilt="-4" data-rx="0.03" data-fill="0.94"></div>
		</div>
	</div>
</section>
