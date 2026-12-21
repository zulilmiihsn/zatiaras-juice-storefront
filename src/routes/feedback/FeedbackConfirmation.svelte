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
	<h2
		id="feedback-saved"
		bind:this={savedHeading}
		tabindex="-1"
		class="card-title font-editorial font-extrabold text-ink"
	>
		Catatan tersimpan
	</h2>
	<p class="max-w-sm text-base leading-relaxed text-neutral-700">
		Catatan ini hanya tersimpan di browser. Salin untuk dibagikan atau tunjukkan ke kasir.
	</p>
	<p class="rounded-2xl bg-brand-wash p-4 text-sm leading-relaxed wrap-anywhere select-text">
		{summary}
	</p>
	<div class="flex flex-wrap items-center gap-3">
		<button
			type="button"
			class="primary-action tap-scale rounded-full bg-brand text-white hover:bg-brand-hover"
			aria-live="polite"
			onclick={copyNote}>{copyStatus === 'copied' ? 'Tersalin' : 'Salin catatan'}</button
		>
		<a href="/menu" class="outlet-action tap-scale rounded-full bg-brand-soft text-brand-dark"
			>Lihat menu</a
		>
	</div>
	{#if copyStatus === 'manual'}<p role="status" class="text-sm">
			Pilih teks catatan di atas, lalu salin.
		</p>{/if}
	<a class="font-bold text-brand-dark underline underline-offset-4" href="/locations">Cari outlet</a
	>
</div>
