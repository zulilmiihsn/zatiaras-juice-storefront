<script lang="ts">
	import { onMount } from 'svelte';

	let { summary }: { summary: string } = $props();

	let savedHeading = $state<HTMLHeadingElement>();
	let copyStatus = $state<'idle' | 'copied' | 'manual'>('idle');

	async function copyNote() {
		try {
			await navigator.clipboard.writeText(summary);
			copyStatus = 'copied';
		} catch {
			copyStatus = 'manual';
		}
	}

	onMount(() => {
		savedHeading?.focus();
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
	<h2 id="feedback-saved" bind:this={savedHeading} tabindex="-1" class="rounded-lg text-ink">
		Catatan tersimpan
	</h2>
	<p class="max-w-sm text-base leading-relaxed text-neutral-700">
		Belum dikirim ke outlet. Salin catatan ini atau tunjukkan ke kasir.
	</p>
	<p class="note-preview">{summary}</p>
	<div class="flex flex-wrap items-center gap-3">
		<button type="button" class="primary-action tap-scale" aria-live="polite" onclick={copyNote}
			>{copyStatus === 'copied' ? 'Tersalin' : 'Salin catatan'}</button
		>
		<a href="/menu" class="secondary-action tap-scale">Lihat menu</a>
	</div>
	{#if copyStatus === 'manual'}<p role="status" class="text-sm">
			Pilih teks catatan di atas, lalu salin.
		</p>{/if}
</div>
