<script lang="ts">
	import { onMount } from 'svelte';
	import JuiceStillLife from '$lib/components/JuiceStillLife.svelte';
	import { FEEDBACK_CATS, saveFeedback } from '$lib/support';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import type { SupportCategory } from '$lib/core/contracts';
	import FeedbackConfirmation from './FeedbackConfirmation.svelte';
	import './feedback-base.css';
	import './feedback-motion.css';

	const desc =
		'Ceritakan pengalamanmu dengan Zatiaras Juice: rasa, manis, pelayanan, atau pesanan yang perlu kami perbaiki.';

	let orderId = $state('');
	let category = $state<SupportCategory>('TASTE');
	let note = $state('');
	let done = $state(false);
	let error = $state('');
	const summary = $derived(
		[FEEDBACK_CATS.find((c) => c.id === category)?.label, orderId.trim(), note.trim()]
			.filter(Boolean)
			.join(' · ')
	);

	function submit(event: SubmitEvent): void {
		event.preventDefault();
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
		} catch {
			error = 'Catatan gagal disimpan. Coba lagi atau hubungi outlet.';
			return;
		}

		done = true;
		error = '';
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Beranda', url: canonical('/') },
			{ name: 'Feedback', url: canonical('/feedback') }
		])
	);
	let interactive = $state(false);
	onMount(() => {
		interactive = true;
	});
</script>

<svelte:head>
	<title>Masukan & Evaluasi Kualitas | Zatiaras Juice</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/feedback')} />
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas feedback-page zj-feedback-page">
	<div class="feedback-layout mx-auto max-w-6xl px-4 sm:px-6">
		<header class="scene-host min-w-0">
			<h1 class="feedback-title motion-heading font-editorial font-extrabold text-ink">
				<span>Cerita</span>
				<span class="text-brand">dong</span>
			</h1>
			<p class="intro motion-arrive max-w-sm text-neutral-700">
				Apa yang kamu suka? Apa yang bisa kami perbaiki?
			</p>
			<div class="feedback-art">
				<JuiceStillLife lead="stroberi" />
			</div>
		</header>

		<section class="feedback-card" aria-labelledby={done ? 'feedback-saved' : 'feedback-form'}>
			{#if done}
				<FeedbackConfirmation {summary} />
			{:else}
				<h2 id="feedback-form" class="sr-only">Catatanmu</h2>
				<form onsubmit={submit} class="feedback-form">
					<fieldset class="min-w-0">
						<legend class="topic-legend font-editorial text-2xl font-extrabold text-ink">
							Tentang apa?
						</legend>
						<div class="topic-rail mt-2.5">
							<div class="topic-options flex flex-wrap gap-2">
								{#each FEEDBACK_CATS as option, i (option.id)}
									<label class="topic-option tap-scale" style:--index={i}>
										<input
											type="radio"
											name="kategori"
											value={option.id}
											bind:group={category}
											class="sr-only"
										/>
										{option.label}
									</label>
								{/each}
							</div>
						</div>
					</fieldset>

					<div>
						<label for="fb-note" class="field-label text-ink">Ceritakan</label>
						<textarea
							id="fb-note"
							bind:value={note}
							rows="4"
							required
							placeholder="Tulis pengalamanmu di sini"
							class="form-control feedback-input mt-2"></textarea>
					</div>

					<div>
						<label for="fb-order-id" class="field-label text-ink">
							Kode pesanan
							<span
								class="ml-1.5 inline-block rounded-full bg-surface-muted px-2 py-0.5 align-middle text-[11px] font-semibold text-muted"
								>Opsional</span
							>
						</label>
						<input
							id="fb-order-id"
							bind:value={orderId}
							type="text"
							autocomplete="off"
							autocapitalize="characters"
							spellcheck="false"
							placeholder="ZT-XXXXXX"
							class="form-control feedback-input feedback-code mt-2"
						/>
					</div>

					<div class="feedback-actions">
						<p id="feedback-storage" class="storage-note text-neutral-700">
							<svg
								width="18"
								height="18"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="1.75"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<rect x="5" y="10" width="14" height="11" rx="2" />
								<path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
							</svg>
							<span>Hanya tersimpan di browser ini. Belum dikirim ke outlet.</span>
						</p>
						{#if error}
							<p role="alert" class="text-sm font-semibold text-brand-dark">{error}</p>
						{/if}
						<button
							type="submit"
							disabled={!interactive}
							aria-describedby="feedback-storage"
							class="primary-action tap-scale w-full rounded-full bg-brand text-white hover:bg-brand-hover"
						>
							Simpan catatan
						</button>
						<p class="cashier-note text-center text-sm leading-relaxed text-neutral-700">
							Ingin bicara dengan kasir?
							<a href="/locations" class="font-bold text-brand-dark underline underline-offset-2">
								Cari outlet
							</a>.
						</p>
					</div>
				</form>
			{/if}
		</section>
	</div>
</div>
