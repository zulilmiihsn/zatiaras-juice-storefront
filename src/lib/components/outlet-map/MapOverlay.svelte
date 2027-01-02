<script lang="ts">
	let {
		status,
		errorKind,
		cityName,
		hasOverview,
		tilted,
		sheenEl = $bindable(),
		onretry,
		onoverview,
		ontoggledimension
	}: {
		status: 'idle' | 'loading' | 'ready' | 'error';
		errorKind: 'generic' | 'webgl';
		cityName: string;
		hasOverview: boolean;
		tilted: boolean;
		sheenEl?: HTMLDivElement;
		onretry: () => void;
		onoverview: () => void;
		ontoggledimension: () => void;
	} = $props();
</script>

<div class="map-tiltshift" aria-hidden="true"></div>
<div class="map-atmosphere" aria-hidden="true">
	<div bind:this={sheenEl} class="map-sheen"></div>
</div>
{#if status === 'idle' || status === 'loading'}
	<div class="map-loading" role="status">
		<span class="map-skeleton"></span><span>Memuat peta {cityName}…</span>
	</div>
{:else if status === 'error'}
	<div class="map-error" role="status">
		<svg
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="1.5"
			aria-hidden="true"
		>
			<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6ZM9 3v15m6-12v15" />
		</svg>
		<strong>Peta belum bisa dimuat</strong>
		<p>
			{errorKind === 'webgl'
				? 'Browser ini tidak mengaktifkan WebGL. Kamu tetap bisa memilih outlet dari daftar.'
				: 'Kamu tetap bisa memilih outlet dari daftar.'}
		</p>
		<button type="button" onclick={onretry}>Coba lagi</button>
	</div>
{:else}
	<div class="map-actions">
		<button
			class="map-overview"
			type="button"
			aria-label={hasOverview ? 'Tampilkan semua outlet di peta' : 'Lihat area kota'}
			title={hasOverview ? 'Tampilkan semua outlet di peta' : 'Lihat area kota'}
			onclick={onoverview}
		>
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.6"
				aria-hidden="true"
			>
				<path d="M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5" /><circle cx="12" cy="12" r="3" />
			</svg>
		</button>
		<button
			class="map-dim"
			type="button"
			aria-pressed={tilted}
			aria-label={tilted ? 'Ubah sudut peta ke 2D datar' : 'Ubah sudut peta ke 3D diorama'}
			title={tilted ? 'Sudut 3D aktif' : 'Aktifkan 3D'}
			onclick={ontoggledimension}
		>
			{tilted ? '3D' : '2D'}
		</button>
	</div>
{/if}
