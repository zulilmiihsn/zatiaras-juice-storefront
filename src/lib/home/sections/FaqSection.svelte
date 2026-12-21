<script lang="ts">
	import { FAQ } from '$lib/data/faq';
</script>

<section class="faq" id="tanya" aria-labelledby="faq-judul">
	<div class="faq-in wrap">
		<div class="faq-side">
			<h2 id="faq-judul">Yang sering ditanya</h2>
			<p>Jawaban singkat untuk yang paling sering ditanyakan di kasir</p>
		</div>
		<ol class="qa">
			{#each FAQ as item, i (item.q)}
				<li>
					<button type="button" aria-expanded="false" aria-controls={`qa${i}`}
						><span>{item.q}?</span><span class="pm" aria-hidden="true"></span></button
					>
					<div class="ans" id={`qa${i}`}><div><p>{item.a}</p></div></div>
				</li>
			{/each}
		</ol>
	</div>
</section>
