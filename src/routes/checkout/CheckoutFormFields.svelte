<script lang="ts">
	import { tick } from 'svelte';
	import { witaTime } from '$lib/group/schedule';
	import { getCheckoutErrorMessage } from './checkout-helpers';

	interface Props {
		name: string;
		nameInput?: HTMLInputElement;
		whatsapp: string;
		whatsappInput?: HTMLInputElement;
		whatsappError: boolean;
		onclearwhatsapperror: () => void;
		pickupTimeInput?: HTMLInputElement;
		note: string;
		nameError: boolean;
		onclearnameerror: () => void;
		pickupWindow: { earliest: number; latest: number } | null;
		pickupAt: number;
		pickupRange: string;
		pickupError: string;
		pickupClosed: string;
		customPickup: boolean;
		onpickupinput: (value: string) => void;
		noteLimit: number;
		noteTooLong: boolean;
	}

	let {
		name = $bindable(''),
		nameInput = $bindable(),
		whatsapp = $bindable(''),
		whatsappInput = $bindable(),
		whatsappError,
		onclearwhatsapperror,
		pickupTimeInput = $bindable(),
		note = $bindable(''),
		nameError,
		onclearnameerror,
		pickupWindow,
		pickupAt,
		pickupRange,
		pickupError,
		pickupClosed,
		customPickup,
		onpickupinput,
		noteLimit,
		noteTooLong
	}: Props = $props();

	let editingNote = $state(false);
	let noteInput = $state<HTMLInputElement>();

	async function openNote() {
		editingNote = true;
		await tick();
		noteInput?.focus();
	}
</script>

<!-- STEP 1: CONTACT INFO -->
<div class="contact-fields">
	<div class="field">
		<label for="cust-name">Nama pemesan</label>
		<input
			id="cust-name"
			bind:this={nameInput}
			bind:value={name}
			oninput={onclearnameerror}
			type="text"
			autocomplete="given-name"
			maxlength="40"
			enterkeyhint="next"
			placeholder="Nama panggilan"
			aria-required="true"
			aria-invalid={nameError}
			aria-describedby={nameError ? 'name-error' : undefined}
			class="form-control"
		/>
		{#if nameError}
			<p class="field-error" id="name-error" role="alert">
				{getCheckoutErrorMessage('name_required')}
			</p>
		{/if}
	</div>
	<div class="field">
		<label for="cust-whatsapp">Nomor WhatsApp <span class="label-pill">opsional</span></label>
		<input
			id="cust-whatsapp"
			bind:this={whatsappInput}
			bind:value={whatsapp}
			oninput={onclearwhatsapperror}
			type="tel"
			inputmode="tel"
			autocomplete="tel"
			enterkeyhint="next"
			maxlength="32"
			placeholder="08xx xxxx xxxx"
			aria-invalid={whatsappError}
			aria-describedby={whatsappError ? 'whatsapp-error' : 'whatsapp-hint'}
			class="form-control"
		/>
		{#if whatsappError}
			<p class="field-error" id="whatsapp-error" role="alert">
				{getCheckoutErrorMessage('whatsapp_invalid')}
			</p>
		{:else}
			<p class="field-hint" id="whatsapp-hint">Untuk konfirmasi pesanan oleh kasir.</p>
		{/if}
	</div>
</div>

<!-- STEP 2: PICKUP SLOT -->
<div class="field pickup-field">
	<label for="pickup-time">Jam ambil <span>WITA</span></label>
	<div class="pickup-control">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<circle cx="12" cy="12" r="8.5" />
			<path d="M12 7.5V12l3 2" />
		</svg>
		<input
			id="pickup-time"
			type="time"
			min={pickupWindow ? witaTime(pickupWindow.earliest) : undefined}
			max={pickupWindow ? witaTime(pickupWindow.latest) : undefined}
			disabled={!pickupWindow && !Number.isFinite(pickupAt)}
			class="form-control"
			bind:this={pickupTimeInput}
			value={witaTime(pickupAt)}
			onclick={(event) => {
				try {
					const input = event.currentTarget;
					if (!input.showPicker) return;
					input.showPicker();
					event.preventDefault();
				} catch {
					// Browser tanpa time picker tetap bisa mengedit field ini.
				}
			}}
			oninput={(event) => onpickupinput(event.currentTarget.value)}
			required={customPickup}
			aria-invalid={!!pickupError}
			aria-describedby={pickupError || !pickupWindow ? 'pickup-error' : undefined}
		/>
	</div>
	{#if pickupError || !pickupWindow}
		<p class="field-error" id="pickup-error" role="status">
			{pickupError || pickupClosed}
		</p>
	{:else if pickupRange}
		<p class="field-hint">Tersedia {pickupRange} WITA</p>
	{/if}
</div>

<!-- CATATAN -->
{#if !editingNote && !note}
	<button type="button" class="add-note tap-scale" onclick={openNote}>
		<svg
			width="18"
			height="18"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			aria-hidden="true"
		>
			<path d="M5 12h14M12 5v14" />
		</svg>
		Tambah catatan
	</button>
{:else}
	<div class="field">
		<label for="cust-note">Catatan pesanan <span class="label-pill">opsional</span></label>
		<input
			id="cust-note"
			bind:this={noteInput}
			onfocus={() => (editingNote = true)}
			bind:value={note}
			type="text"
			maxlength="120"
			aria-invalid={noteTooLong}
			aria-describedby={noteTooLong ? 'note-limit' : undefined}
			placeholder="Misalnya, pisahkan kantong"
			class="form-control"
		/>
		{#if noteTooLong}
			<p class="field-error" id="note-limit" role="alert">
				Persingkat catatan pesanan hingga {noteLimit} karakter.
			</p>
		{:else if note.length >= Math.max(0, noteLimit - 20)}
			<p class="field-hint">{note.trim().length}/{noteLimit} karakter</p>
		{/if}
	</div>
{/if}
