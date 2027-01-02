<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';

	type FlavorInfo = {
		n: string;
		c: string;
		t: string;
		disc: string;
		tint: string;
		cup: string;
	};
	let { favs, F }: { favs: { k: string }[]; F: Record<string, FlavorInfo> } = $props();
</script>

<section class="pick" id="favorit" aria-labelledby="pilih-judul">
	<div class="pick-grid wrap">
		<div class="pick-list">
			<div class="pick-intro">
				<h2 id="pilih-judul" data-rise>Paling sering dipesan</h2>
				<p class="lede" data-rise style="--d:60ms">
					Kenali tiga favorit pelanggan sebelum memilih menu.
				</p>
			</div>
			<ol class="fruits" data-rise style="--d:120ms">
				{#each favs as f, i (f.k)}
					<li>
						<button
							class="fruit"
							type="button"
							data-f={f.k}
							aria-pressed={i === 0 ? 'true' : 'false'}
						>
							<span class="dot" aria-hidden="true"></span>{F[f.k].n}
						</button>
					</li>
				{/each}
			</ol>
		</div>
		<div class="stage" aria-hidden="true">
			<div class="disc" id="disc"></div>
			<div class="slot" data-slot data-tilt="4" data-rx="0.07" data-fill="0.94">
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
		<div class="fact" id="fact" aria-live="polite" data-rise style="--d:180ms">
			<p class="claim swap" id="f-claim"></p>
			<p class="fact-note swap" id="f-note">{F.alpukat.t}</p>
			<div class="fact-acts">
				<a class="btn btn-magenta" href="/menu/jus-alpukat" id="f-cta">
					<span>Lihat detail menu</span><span class="arr" aria-hidden="true">
						<ArrowIcon class="arr-svg" />
					</span>
				</a>
			</div>
		</div>
	</div>
</section>
