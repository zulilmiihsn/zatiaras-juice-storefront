<script lang="ts">
	import { rupiah } from '$lib/core/format';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import OrderSummaryTicket from '$lib/components/OrderSummaryTicket.svelte';
	import type { GroupLine } from './group-types';
	import './group-ticket.css';
	import './group-ticket-responsive.css';

	interface Props {
		lines: GroupLine[];
		cups: number;
		summaryExpanded: boolean;
		menuReady: boolean;
		checkoutIssue: string;
		menuLoading: boolean;
		needsReview: boolean;
		pending: boolean;
		sending: boolean;
		earliestDate: string;
		latestDate: string;
		pickupDate: string;
		pickupTime: string;
		name: string;
		whatsapp: string;
		error: string;
		amount: number | null;
		remaining: number;
		minimumLabel: string;
		onremoveitem: (id: string) => void;
		onclearerror: () => void;
		onsubmit: () => void;
		onsavedraft: () => void;
	}

	let {
		lines,
		cups,
		summaryExpanded = $bindable(),
		menuReady,
		checkoutIssue,
		menuLoading,
		needsReview,
		pending,
		sending,
		earliestDate,
		latestDate,
		pickupDate = $bindable(),
		pickupTime = $bindable(),
		name = $bindable(),
		whatsapp = $bindable(),
		error,
		amount,
		remaining,
		minimumLabel,
		onremoveitem,
		onclearerror,
		onsubmit,
		onsavedraft
	}: Props = $props();

	const expanded = $derived(summaryExpanded && cups > 0);
</script>

<aside id="data-pemesan" class="group-ticket-aside" aria-labelledby="grp-data">
	<form
		onsubmit={(e) => {
			e.preventDefault();
			onsubmit();
		}}
		oninput={() => {
			if (!pending) onclearerror();
		}}
		novalidate
		aria-busy={sending}
	>
		<OrderSummaryTicket variant="checkout">
			<div class="form-heading">
				<h2 id="grp-data" class="font-editorial font-bold">Pesananmu</h2>
				<span class="cup-count" aria-live="polite">
					{#key cups}<span class="motion-pop">{cups} item</span>{/key}
				</span>
			</div>
			{#if cups}
				<!-- svelte-ignore a11y_no_noninteractive_tabindex (Keyboard users can scroll long orders here.) -->
				<ul
					id="group-summary"
					class={['summary', { expanded }]}
					aria-label="Menu pilihan"
					tabindex="0"
				>
					{#each lines as line (line.menuItemId)}
						<li class="summary-line">
							<ProductThumb
								compact
								slug={line.menuItemId}
								name={line.name}
								imageSrc={line.item?.imageSrc}
								class="size-10 shrink-0 rounded-xl"
							/>
							<span>{line.name}</span>
							{#if menuReady && !line.item && !pending}
								<button
									type="button"
									aria-label={`Hapus ${line.name}`}
									onclick={() => onremoveitem(line.menuItemId)}
								>
									Hapus
								</button>
							{:else}
								<b>{line.qty} item</b>
							{/if}
						</li>
					{/each}
				</ul>
				<button
					type="button"
					class="summary-toggle tap-scale"
					aria-expanded={summaryExpanded}
					aria-controls="group-summary"
					onclick={() => (summaryExpanded = !summaryExpanded)}
				>
					{summaryExpanded ? 'Ringkas' : 'Perluas'}
					<svg
						class={{ turned: summaryExpanded }}
						width="16"
						height="16"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<path d="m6 9 6 6 6-6" />
					</svg>
				</button>
			{:else}
				<p class="ticket-empty">Menu pilihanmu akan muncul di sini.</p>
			{/if}
			<div class="ticket-fold" inert={expanded}>
				<div class="customer">
					{#if menuReady && needsReview && !pending}
						<p class="error" role="status">
							Hapus menu yang sudah tidak tersedia untuk mengirim pesanan.
						</p>
					{/if}
					<fieldset class="schedule" disabled={pending}>
						<legend class="sr-only">Jadwal ambil</legend>
						<div>
							<label for="grp-date">Tanggal ambil</label>
							<input
								id="grp-date"
								type="date"
								min={earliestDate}
								max={latestDate}
								bind:value={pickupDate}
								required
							/>
						</div>
						<div>
							<label for="grp-time">Jam (WITA)</label>
							<input id="grp-time" type="time" bind:value={pickupTime} required />
						</div>
					</fieldset>
					<label for="grp-name">Nama atau instansi</label>
					<input
						id="grp-name"
						type="text"
						autocomplete="name"
						bind:value={name}
						required
						disabled={pending}
						maxlength="40"
					/>
					<label for="grp-wa">Nomor WhatsApp</label>
					<input
						id="grp-wa"
						type="tel"
						autocomplete="tel"
						inputmode="tel"
						bind:value={whatsapp}
						required
						disabled={pending}
						maxlength="24"
						placeholder="08…"
					/>
					{#if error}<p class="error" role="alert">{error}</p>{/if}
				</div>
			</div>
			{#snippet footer()}
				<div class="total">
					<span>Total</span>
					{#key amount}<strong class="motion-pop font-editorial">
							{amount === null ? '—' : rupiah(amount)}
						</strong>{/key}
				</div>
				{#if !pending && checkoutIssue}
					<p id="group-checkout-issue" class="minimum-note" role="status">{checkoutIssue}</p>
				{:else if !pending && remaining > 0}
					<p id="group-minimum" class="minimum-note" aria-live="polite">
						{minimumLabel}
						{#if cups}Tambah {rupiah(remaining)} lagi.{/if}
					</p>
				{/if}
				{#if expanded}
					<button type="button" class="save tap-scale" onclick={() => (summaryExpanded = false)}>
						Lanjut isi data <ArrowIcon class="size-4" />
					</button>
				{:else}
					<button
						type="submit"
						class="save tap-scale"
						disabled={sending ||
							(!pending &&
								(Boolean(checkoutIssue) ||
									!cups ||
									!menuReady ||
									menuLoading ||
									needsReview ||
									remaining > 0))}
						aria-describedby={!pending && checkoutIssue
							? 'group-checkout-issue'
							: !pending && remaining > 0
								? 'group-minimum'
								: undefined}
					>
						{sending ? 'Mengirim pesanan…' : pending ? 'Cek kiriman' : 'Kirim pesanan'}
						{#if !sending}<ArrowIcon class="size-4" />{/if}
					</button>
				{/if}
				{#if !pending}
					<div class="ticket-fold" inert={expanded}>
						<button
							type="button"
							class="draft tap-scale"
							disabled={!cups || sending}
							onclick={onsavedraft}
						>
							Simpan draf
						</button>
					</div>
				{/if}
			{/snippet}
		</OrderSummaryTicket>
	</form>
</aside>
