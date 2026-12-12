<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import { FEEDBACK_CATS, saveFeedback } from '$lib/support';
	import { track } from '$lib/analytics/events';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import { KERN_MAP } from '$lib/kern';
	import type { SupportCategory } from '$lib/core/contracts';

	let orderId = $state('');
	let category = $state<SupportCategory>('TASTE');
	let note = $state('');
	let done = $state(false);
	let error = $state('');

	function submit(): void {
		if (!note.trim()) {
			error = 'Tulis catatan sebelum menyimpan.';
			return;
		}
		try {
			saveFeedback({
				orderId: orderId.trim(),
				category,
				note: note.trim(),
				at: new Date().toISOString()
			});
			track('feedback_submitted', { category });
			done = true;
			error = '';
		} catch {
			error = 'Catatan tidak dapat disimpan di browser. Coba lagi atau hubungi outlet langsung.';
		}
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Feedback', url: canonical('/feedback') }
		])
	);
</script>

{#snippet kerned(text: string)}
	{#each text.split(' ') as word, wi}
		{#if wi > 0}{' '}{/if}<span class="whitespace-nowrap" aria-hidden="true"
			>{#each [...word] as ch}<span
					class="inline-block"
					style:transform={`translateY(${KERN_MAP[ch] ?? 0}em)`}>{ch}</span
				>{/each}</span
		>
	{/each}
{/snippet}

<svelte:head>
	<title>Masukan & Evaluasi Kualitas | Zatiaras Juice</title>
	<link rel="canonical" href={canonical('/feedback')} />
	{@html ldCrumb}
</svelte:head>

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Cerita Dong"
			intro="Ada yang kamu suka, atau ada yang kurang? Catat di sini."
			tint="avocado"
			cups={['avocado']}
		/>
	</div>
	<div class="mx-auto mt-5 max-w-xl px-4 sm:mt-6 sm:px-6">
		<div
			class="rounded-[2rem] border border-black/[0.06] bg-white p-6 shadow-[0_18px_40px_-28px_rgb(36_26_32/0.45)] sm:p-8"
		>
			{#if done}
				<div class="py-6 text-center">
					<div
						class="mx-auto flex h-16 w-16 -rotate-6 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/30"
					>
						<svg
							class="h-8 w-8"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="3"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<polyline points="20 6 9 17 4 12" />
						</svg>
					</div>
					<h2 class="mt-5 font-display text-3xl font-extrabold text-ink" aria-label="Terima kasih">
						{@render kerned('Terima Kasih!')}
					</h2>
					<p class="mx-auto mt-2 max-w-sm text-base leading-relaxed text-neutral-700">
						Catatanmu tersimpan di HP ini. Untuk kendala pesanan, langsung hubungi outlet ya.
					</p>
					<div class="mt-6 flex flex-wrap justify-center gap-3">
						<a
							href="/menu"
							class="tap-scale inline-flex min-h-12 items-center rounded-full bg-brand px-7 text-base font-bold text-white shadow-lg shadow-brand/25 hover:bg-brand-dark"
						>
							Lihat menu
						</a>
						<a
							href="/locations"
							class="tap-scale inline-flex min-h-12 items-center rounded-full bg-brand-soft px-6 text-base font-bold text-brand-dark"
						>
							Lihat outlet
						</a>
					</div>
				</div>
			{:else}
				<form
					onsubmit={(e) => {
						e.preventDefault();
						submit();
					}}
					class="space-y-6"
				>
					<fieldset>
						<legend class="text-base font-bold text-ink">Tentang apa?</legend>
						<div class="mt-3 flex flex-wrap gap-2">
							{#each FEEDBACK_CATS as c (c.id)}
								<label
									class="tap-scale inline-flex min-h-11 cursor-pointer items-center rounded-full border-2 px-4 text-base font-semibold transition {category ===
									c.id
										? 'border-brand bg-brand text-white'
										: 'border-black/10 bg-white text-ink hover:border-brand/40'}"
								>
									<input
										type="radio"
										name="kategori"
										value={c.id}
										bind:group={category}
										class="sr-only"
									/>
									{c.label}
								</label>
							{/each}
						</div>
					</fieldset>

					<div>
						<label for="fb-note" class="text-base font-bold text-ink">Ceritakan</label>
						<textarea
							id="fb-note"
							bind:value={note}
							rows="4"
							required
							placeholder="Misalnya rasa, porsi, waktu tunggu, atau pelayanan."
							class="form-control mt-2"></textarea>
					</div>

					<div>
						<label for="fb-order-id" class="text-base font-bold text-ink"
							>Kode pesanan <span class="font-normal text-neutral-600">(boleh kosong)</span></label
						>
						<input
							id="fb-order-id"
							bind:value={orderId}
							type="text"
							placeholder="Contoh: ZT-AB12CD"
							class="form-control mt-2"
						/>
					</div>

					{#if error}
						<p role="alert" class="text-base font-semibold text-rose-700">{error}</p>
					{/if}
					<button
						type="submit"
						class="tap-scale flex min-h-14 w-full items-center justify-center rounded-full bg-brand text-base font-extrabold text-white shadow-lg shadow-brand/25 transition hover:bg-brand-dark"
					>
						Simpan catatan
					</button>
					<p class="text-center text-sm leading-relaxed text-neutral-600">
						Catatan disimpan di HP ini saja. Butuh bantuan?
						<a href="/locations" class="font-bold text-brand-dark underline underline-offset-2"
							>Hubungi outlet</a
						>.
					</p>
				</form>
			{/if}
		</div>
	</div>
</div>
