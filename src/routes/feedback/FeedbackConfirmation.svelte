<script lang="ts">
	import { onMount } from 'svelte';

	let { replyExpected }: { replyExpected: boolean } = $props();

	let heading = $state<HTMLHeadingElement>();

	onMount(() => {
		heading?.focus();
	});
</script>

<div class="confirmation">
	<div class="saved-mark" aria-hidden="true">
		<svg
			width="26"
			height="26"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path pathLength="1" d="m5 12 4 4L19 6" />
		</svg>
	</div>
	<h2 id="feedback-saved" bind:this={heading} tabindex="-1" class="rounded-lg text-ink">
		Terima kasih!
	</h2>
	<p class="max-w-sm">
		Masukanmu sudah kami terima.{replyExpected ? ' Kami akan membalas lewat WhatsApp.' : ''}
	</p>
	<a href="/menu" class="primary-action tap-scale">Lihat menu</a>
</div>
