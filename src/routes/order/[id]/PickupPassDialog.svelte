<script lang="ts">
	import PinIcon from '$lib/components/PinIcon.svelte';
	import brandLockup from '$lib/assets/brand/ZJ_LOGO_PRIMARY_LOCKUP_MAGENTA_FILLED_v01.svg';
	import brandCupMark from '$lib/assets/brand/ZJ_CUP_STANDALONE.svg';

	interface Props {
		dialog?: HTMLDialogElement;
		outletName: string;
		outletCity: string | undefined;
		queueLabel: string | null;
		pickupName: string;
		orderId: string;
	}

	let {
		dialog = $bindable(),
		outletName,
		outletCity,
		queueLabel,
		pickupName,
		orderId
	}: Props = $props();
</script>

<dialog
	class="pass-dialog"
	bind:this={dialog}
	aria-labelledby="pass-outlet"
	onclick={(event) => {
		if (event.target === dialog) dialog.close();
	}}
>
	<div class="pass-content" style:--length={queueLabel?.length ?? 3}>
		<div class="pass-crown">
			<img class="pass-mark" src={brandCupMark} alt="" aria-hidden="true" />
			<div class="pass-brand-row">
				<img class="pass-lockup" src={brandLockup} alt="Zatiaras Juice" />
				<span class="pass-badge">Siap diambil</span>
			</div>
			<h2 id="pass-outlet">
				<PinIcon strokeWidth={2.1} />
				<span>{outletName}{outletCity ? `, ${outletCity}` : ''}</span>
			</h2>
		</div>

		<div class="pass-stage">
			{#if queueLabel}
				<p class="queue-caption">Nomor antrean</p>
				<p class="queue font-editorial">{queueLabel}</p>
			{:else if pickupName}
				<p class="queue-caption">Atas nama</p>
				<p class="pickup-name hero-name font-editorial">{pickupName}</p>
			{/if}
		</div>

		<div class="pass-stub">
			<div class={['pass-meta', { single: !queueLabel || !pickupName }]}>
				{#if queueLabel && pickupName}
					<div class="pass-field">
						<span>Atas nama</span>
						<p class="pickup-name font-editorial">{pickupName}</p>
					</div>
				{/if}
				<div class="pass-field code-field">
					<span>Kode pesanan</span>
					<p class="pass-id">{orderId}</p>
				</div>
			</div>
			<button type="button" class="pass-close tap-scale" onclick={() => dialog?.close()}>
				Kembali
			</button>
		</div>
	</div>
</dialog>
