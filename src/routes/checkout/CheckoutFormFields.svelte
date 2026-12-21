<script lang="ts">
	import { witaTime } from '$lib/group/schedule';
	import { getCheckoutErrorMessage } from './checkout-helpers';

	interface Props {
		name: string;
		nameInput?: HTMLInputElement;
		pickupTimeInput?: HTMLInputElement;
		note: string;
		nameError: boolean;
		onClearNameError: () => void;
		pickupWindow: { earliest: number; latest: number } | null;
		pickupAt: number;
		pickupRange: string;
		pickupError: string;
		pickupClosed: string;
		customPickup: boolean;
		onPickupInput: (value: string) => void;
		noteLimit: number;
		noteTooLong: boolean;
	}

	let {
		name = $bindable(''),
		nameInput = $bindable(),
		pickupTimeInput = $bindable(),
		note = $bindable(''),
		nameError,
		onClearNameError,
		pickupWindow,
		pickupAt,
		pickupRange,
		pickupError,
		pickupClosed,
		customPickup,
		onPickupInput,
		noteLimit,
		noteTooLong
	}: Props = $props();
</script>

<!-- STEP 1: CONTACT INFO -->
<div class="field motion-arrive">
	<label for="cust-name">Nama pemesan</label>
	<input
		id="cust-name"
		bind:this={nameInput}
		bind:value={name}
		oninput={onClearNameError}
		type="text"
		autocomplete="given-name"
		enterkeyhint="done"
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

<!-- STEP 2: PICKUP SLOT -->
<div class="field pickup-field motion-arrive">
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
					// Browsers without a time picker still allow editing the field.
				}
			}}
			oninput={(event) => onPickupInput(event.currentTarget.value)}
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
<div class="field motion-arrive">
	<label for="cust-note">Catatan pesanan <span class="label-pill">opsional</span></label>
	<input
		id="cust-note"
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
