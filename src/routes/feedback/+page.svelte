<script lang="ts">
	import { onMount } from 'svelte';
	import SupportIntro from '$lib/components/SupportIntro.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import PinIcon from '$lib/components/PinIcon.svelte';
	import '../styles/support.css';
	import { FEEDBACK_CATS, FEEDBACK_NOTE_MAX } from '$lib/support';
	import { OUTLETS } from '$lib/core/outlets';
	import { readRememberedOutlet } from '$lib/location/suggest';
	import { normalizeTrackCode } from '../track/track-helpers';
	import { sendFeedback } from './send-feedback';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import type { SupportCategory } from '$lib/core/contracts';
	import FeedbackConfirmation from './FeedbackConfirmation.svelte';
	import './feedback-base.css';
	import './feedback-motion.css';

	const desc =
		'Ceritakan pengalamanmu dengan Zatiaras Juice: rasa, manis, pelayanan, atau pesanan yang perlu kami perbaiki.';

	let noteInput = $state<HTMLTextAreaElement>();
	let orderId = $state('');
	let whatsapp = $state('');
	let outletId = $state('');
	let sending = $state(false);
	let category = $state<SupportCategory>('TASTE');
	let note = $state('');
	let done = $state(false);
	let error = $state('');

	const outlets = OUTLETS.filter((outlet) => outlet.acceptsWebOrders);
	const send = sendFeedback();

	async function submit(event: SubmitEvent): Promise<void> {
		event.preventDefault();
		if (sending) return;
		if (!note.trim()) {
			error = 'Tulis masukanmu dulu.';
			noteInput?.focus();
			return;
		}
		sending = true;
		error = '';
		error = await send({
			outletId,
			category,
			note: note.trim(),
			orderId: normalizeTrackCode(orderId),
			whatsapp: whatsapp.trim()
		});
		sending = false;
		done = !error;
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
		const remembered = readRememberedOutlet().outlet?.id;
		if (outlets.some((outlet) => outlet.id === remembered)) outletId = remembered ?? '';
	});
</script>

{#snippet chevron()}
	<svg
		viewBox="0 0 20 20"
		width="20"
		height="20"
		fill="none"
		stroke="currentColor"
		stroke-width="2"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path d="m5 8 5 5 5-5" />
	</svg>
{/snippet}

<svelte:head>
	<title>Bantuan & Masukan | Zatiaras Juice</title>
	<meta name="description" content={desc} />
	<link rel="canonical" href={canonical('/feedback')} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html ldCrumb}
</svelte:head>

<div class="commerce-canvas support-page feedback-page">
	<div class="support-shell">
		<div class="support-side">
			<SupportIntro />
			<nav aria-label="Bantuan cepat" class="help-links">
				<a href="/track" class="tap-scale">
					<svg
						viewBox="0 0 24 24"
						width="20"
						height="20"
						fill="none"
						stroke="currentColor"
						stroke-width="1.9"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="M4 4h12v8m-6 8H4V4m4 4h4m-4 4h2" /><circle cx="16" cy="16" r="4" /><path
							d="m19 19 3 3"
						/>
					</svg>
					<span>Lacak pesanan</span><ArrowIcon />
				</a>
				<a href="/locations" class="tap-scale">
					<PinIcon class="size-5" />
					<span>Cari outlet</span><ArrowIcon />
				</a>
			</nav>
		</div>
		<section
			class="support-panel motion-arrive"
			aria-labelledby={done ? 'feedback-saved' : 'feedback-form'}
		>
			{#if done}
				<FeedbackConfirmation replyExpected={Boolean(whatsapp.trim())} />
			{:else}
				<form onsubmit={submit} class="feedback-form">
					<h2 id="feedback-form" class="support-title">
						<svg
							width="23"
							height="23"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.9"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<path
								d="M8 19H6a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3h-5l-5 3v-3ZM7 9h10M7 13h6"
							/>
						</svg>
						Tulis masukan
					</h2>
					<label class="feedback-field">
						<span class="field-label">Outlet</span>
						<span class="topic-picker">
							<select name="outlet" class="form-control" required bind:value={outletId}>
								<option value="" disabled>Pilih outlet</option>
								{#each outlets as outlet (outlet.id)}
									<option value={outlet.id}>{outlet.name}, {outlet.city}</option>
								{/each}
							</select>
							{@render chevron()}
						</span>
					</label>
					<label class="feedback-field">
						<span class="field-label">Topik</span>
						<span class="topic-picker">
							<select name="kategori" class="form-control" bind:value={category}>
								{#each FEEDBACK_CATS as option (option.id)}
									<option value={option.id}>{option.label}</option>
								{/each}
							</select>
							{@render chevron()}
						</span>
					</label>
					<div class="feedback-field">
						<label for="fb-note" class="field-label">Ceritakan pengalamanmu</label>
						<textarea
							id="fb-note"
							bind:this={noteInput}
							aria-invalid={error && !note.trim() ? true : undefined}
							aria-describedby={error ? 'feedback-error' : undefined}
							bind:value={note}
							rows="4"
							required
							maxlength={FEEDBACK_NOTE_MAX}
							placeholder="Apa yang bisa kami perbaiki?"
							class="form-control"
							oninput={() => (error = '')}></textarea>
					</div>
					<div class="feedback-field">
						<label for="fb-order-id" class="field-label">
							Kode pesanan <span>(opsional)</span>
						</label>
						<input
							id="fb-order-id"
							bind:value={orderId}
							type="text"
							autocomplete="off"
							autocapitalize="characters"
							spellcheck="false"
							placeholder="ZT-XXXXXX"
							class="form-control"
						/>
					</div>
					<div class="feedback-field">
						<label for="fb-whatsapp" class="field-label">
							WhatsApp <span>(kalau ingin dibalas)</span>
						</label>
						<input
							id="fb-whatsapp"
							bind:value={whatsapp}
							type="tel"
							autocomplete="tel"
							maxlength="32"
							placeholder="0812 3456 7890"
							class="form-control"
						/>
					</div>
					<div class="feedback-actions">
						<p id="feedback-storage" class="storage-note">
							<svg
								width="16"
								height="16"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="1.9"
								stroke-linecap="round"
								stroke-linejoin="round"
								aria-hidden="true"
							>
								<rect x="5" y="10" width="14" height="11" rx="2" /><path
									d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"
								/>
							</svg>
							<span>Hanya dibaca pemilik outlet, bukan kasir.</span>
						</p>
						{#if error}<p id="feedback-error" role="alert" class="field-error">{error}</p>{/if}
						<button
							type="submit"
							disabled={!interactive || sending}
							aria-describedby="feedback-storage"
							class="primary-action tap-scale"
						>
							{sending ? 'Mengirim…' : 'Kirim masukan'}
							<ArrowIcon class="size-5" />
						</button>
					</div>
				</form>
			{/if}
		</section>
	</div>
</div>
