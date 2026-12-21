<script lang="ts">
	import zcup from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';

	interface Props {
		id: string;
		input?: HTMLInputElement;
		code: string;
		complete: boolean;
		searchError: string;
		searching: boolean;
		loadingHistory: boolean;
		onClearError: () => void;
		onSubmit: () => void;
	}

	let {
		id = $bindable(''),
		input = $bindable(),
		code,
		complete,
		searchError,
		searching,
		loadingHistory,
		onClearError,
		onSubmit
	}: Props = $props();
</script>

<div class="track-hero">
	<header class="track-copy">
		<h1 class="motion-heading font-editorial font-extrabold">
			<span>Lacak</span>
			<span class="title-mark">pesanan</span>
		</h1>
		<p class="track-intro motion-arrive">Masukkan kode dari halaman konfirmasi.</p>
	</header>

	<!-- Cari pakai kode -->
	<form
		class="track-form motion-arrive"
		onsubmit={(event) => {
			event.preventDefault();
			onSubmit();
		}}
	>
		<div class="ticket-head">
			<label for="kode">Kode pesanan</label>
			{#if complete}
				<span class="code-valid" role="status">
					<svg
						aria-hidden="true"
						viewBox="0 0 16 16"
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
			{:else}
				<span class="code-hint">Format ZT-XXXXXX</span>
			{/if}
		</div>
		<div class="track-field">
			<input
				id="kode"
				class="form-control"
				class:is-complete={complete}
				bind:this={input}
				bind:value={id}
				oninput={onClearError}
				type="text"
				autocomplete="off"
				autocapitalize="characters"
				spellcheck="false"
				aria-invalid={searchError ? true : undefined}
				aria-describedby={searchError ? 'track-error' : undefined}
				placeholder="ZT-XXXXXX"
			/>
			<button type="submit" class="track-button tap-scale" disabled={searching || loadingHistory}>
				{searching ? 'Membuka…' : 'Cek pesanan'}
				<svg
					aria-hidden="true"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					stroke-width="2.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M5 12h14m-6-6 6 6-6 6" />
				</svg>
			</button>
		</div>
		{#if searchError}
			<p id="track-error" role="alert" class="field-error">{searchError}</p>
		{/if}
	</form>

	<div class="receipt-art" class:complete aria-hidden="true">
		<div class="receipt-stack">
			<div class="receipt-back"></div>
			<div class="receipt-paper">
				<img src={zcup} alt="" width="61" height="78" />
				{#if complete}<span class="receipt-code">{code}</span>{:else}<div class="receipt-lines">
						<i></i><i></i><i></i>
					</div>
				{/if}
				<div class="receipt-barcode"></div>
			</div>
		</div>
	</div>
</div>
