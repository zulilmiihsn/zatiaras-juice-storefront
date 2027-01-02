<script lang="ts">
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	interface Props {
		id: string;
		input?: HTMLInputElement;
		complete: boolean;
		searchError: string;
		searching: boolean;
		loadingHistory: boolean;
		onclearerror: () => void;
		onsubmit: () => void;
	}
	let {
		id = $bindable(''),
		input = $bindable(),
		complete,
		searchError,
		searching,
		loadingHistory,
		onclearerror,
		onsubmit
	}: Props = $props();
</script>

<!-- Cari pakai kode -->
<form
	class="track-form support-panel motion-arrive"
	onsubmit={(event) => {
		event.preventDefault();
		onsubmit();
	}}
>
	<div class="ticket-head">
		<label for="kode">Kode pesanan</label>
		{#if complete}
			<span class="code-valid" role="status">
				<svg
					aria-hidden="true"
					viewBox="0 0 16 16"
					width="16"
					height="16"
					fill="none"
					stroke="currentColor"
					stroke-width="2.4"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="m3.5 8.2 3 3 6-6.2" />
				</svg>
				Siap dicek
			</span>
		{/if}
	</div>
	<p class="track-hint" id="track-hint">Gunakan kode dari halaman konfirmasi.</p>
	<div class="track-field">
		<svg
			class="field-icon"
			width="22"
			height="22"
			viewBox="0 0 24 24"
			aria-hidden="true"
			fill="none"
			stroke="currentColor"
			stroke-width="1.8"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path
				d="M4 5h16a1 1 0 0 1 1 1v4a2 2 0 0 0 0 4v4a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-4a2 2 0 0 0 0-4V6a1 1 0 0 1 1-1Z"
			/><path d="M15 5v2m0 4v2m0 4v2" />
		</svg>
		<input
			id="kode"
			class="form-control"
			bind:this={input}
			bind:value={id}
			oninput={onclearerror}
			type="text"
			autocomplete="off"
			autocapitalize="characters"
			spellcheck="false"
			aria-invalid={searchError ? true : undefined}
			aria-describedby={searchError ? 'track-error track-hint' : 'track-hint'}
			placeholder="ZT-XXXXXX"
			enterkeyhint="search"
		/>
		{#if id}
			<button
				type="button"
				class="clear-code tap-scale"
				aria-label="Hapus kode"
				onclick={() => {
					id = '';
					onclearerror();
					input?.focus();
				}}
			>
				<svg
					width="18"
					height="18"
					viewBox="0 0 24 24"
					aria-hidden="true"
					fill="none"
					stroke="currentColor"
					stroke-linecap="round"
					stroke-width="2"
				>
					<path d="m6 6 12 12M18 6 6 18" />
				</svg>
			</button>
		{/if}
	</div>
	{#if searchError}<p id="track-error" role="alert" class="field-error">{searchError}</p>{/if}
	<button type="submit" class="primary-action tap-scale" disabled={searching || loadingHistory}>
		{searching ? 'Membuka…' : 'Cek pesanan'}
		<ArrowIcon class="size-5" />
	</button>
</form>
