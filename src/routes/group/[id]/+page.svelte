<script lang="ts">
	import { onMount } from 'svelte';
	import PageHead from '$lib/components/PageHead.svelte';
	import { dev } from '$app/environment';
	import { getGroup, advanceGroup, totalCups, type GroupRequest } from '$lib/group/logic';
	import type { GroupOrderState } from '$lib/core/contracts';
	import { getOutlet } from '$lib/core/outlets';
	import { normalizeWaNumber, waOrderLink } from '$lib/core/whatsapp-order';
	import { getMenuItem } from '$lib/data/menu';

	const GROUP_STATUS_LABEL: Record<GroupOrderState, string> = {
		REQUESTED: 'Draf tersimpan',
		REVIEWING: 'Menunggu konfirmasi outlet',
		APPROVED: 'Disetujui outlet',
		REJECTED: 'Tidak dapat diproses',
		PENDING_PAYMENT: 'Menunggu pembayaran',
		CONFIRMED: 'Terkonfirmasi',
		SCHEDULED_PREPARATION: 'Dijadwalkan disiapkan',
		READY: 'Siap diambil',
		COMPLETED: 'Selesai'
	};

	const { data } = $props();
	let g = $state<GroupRequest | undefined>(undefined);
	let msg = $state('');
	let loaded = $state(false);
	let copied = $state(false);

	const targetOutlet = $derived(g ? getOutlet(g.outletId) : undefined);

	const summaryText = $derived.by(() => {
		if (!g) return '';
		const outletName = targetOutlet?.name ?? g.outletId;
		const city = targetOutlet?.city ? ` (${targetOutlet.city})` : '';
		const items = g.lines.map(
			(l, i) => `${i + 1}. ${getMenuItem(l.menuItemId)?.name ?? l.menuItemId} x${l.qty}`
		);
		return [
			`Halo Zatiaras Juice, saya mau pesan rame-rame (${g.id})`,
			'',
			`Outlet: ${outletName}${city}`,
			`Jadwal ambil: ${g.schedule}`,
			`Nama/Instansi: ${g.name}`,
			`WhatsApp: ${g.whatsapp}`,
			'',
			...items,
			'',
			`Total: ${totalCups(g.lines)} cup`,
			'Mohon konfirmasi stok, harga, dan jadwal ambilnya.'
		].join('\n');
	});

	const outletWaUrl = $derived.by(() => {
		if (!targetOutlet?.phone || targetOutlet.phone.startsWith('VERIFY') || !summaryText) {
			return null;
		}
		return waOrderLink(normalizeWaNumber(targetOutlet.phone), summaryText);
	});

	onMount(() => {
		g = getGroup(data.id);
		loaded = true;
	});

	function go(to: Parameters<typeof advanceGroup>[1]): void {
		try {
			g = advanceGroup(data.id, to);
		} catch {
			msg = 'Transisi alur tidak valid.';
		}
	}

	async function copySummary(): Promise<void> {
		if (!summaryText) return;
		try {
			await navigator.clipboard.writeText(summaryText);
			copied = true;
			setTimeout(() => (copied = false), 2500);
		} catch {
			copied = false;
		}
	}
</script>

<svelte:head>
	<title>Status Group Order #{data.id} | Zatiaras Juice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<div class="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-10">
	{#if !loaded}
		<div
			role="status"
			aria-label="Memuat permintaan"
			class="animate-pulse space-y-4 rounded-3xl border border-black/[0.08] bg-white p-6 sm:p-8"
		>
			<div class="mx-auto h-8 w-56 rounded-full bg-black/10"></div>
			<div class="grid gap-3 sm:grid-cols-2">
				<div class="h-20 rounded-2xl bg-black/6"></div>
				<div class="h-20 rounded-2xl bg-black/6"></div>
			</div>
			<div class="h-32 rounded-2xl bg-black/6"></div>
		</div>
	{:else if !g}
		<PageHead
			title="Permintaan Tidak Ditemukan"
			intro={`ID group order #${data.id} tidak tercatat di browser ini.`}
			tint="berry"
		>
			<a
				href="/group"
				class="tap-scale inline-block rounded-full bg-brand px-6 py-3 text-sm font-bold text-white"
			>
				Buat Permintaan Baru
			</a>
		</PageHead>
	{:else}
		<PageHead
			title={`Pesan Rame-Rame ${getOutlet(g.outletId)?.name ?? g.outletId}`}
			intro={`Draf #${g.id} · ${totalCups(g.lines)} cup`}
			tint="mango"
			cups={['avocado', 'mango']}
		/>

		<div class="mt-5 rounded-3xl border border-black/10 bg-white p-5 shadow-sm sm:p-7">
			<p
				role="status"
				class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm leading-relaxed text-amber-900"
			>
				Draf tersimpan di browser ini dan belum dikirim ke outlet. Hubungi outlet langsung untuk
				memastikan menu, jumlah, dan waktu pengambilan.
				<a href="/locations" class="font-semibold underline">Lihat lokasi outlet</a>.
			</p>

			<dl class="mt-5 grid gap-3 text-sm sm:grid-cols-2">
				<div class="rounded-2xl bg-cream p-4">
					<dt class="text-xs font-bold tracking-wider text-neutral-500 uppercase">
						Penanggung jawab
					</dt>
					<dd class="mt-1 font-bold text-ink">{g.name}</dd>
					<dd class="text-neutral-600">{g.whatsapp}</dd>
				</div>
				<div class="rounded-2xl bg-cream p-4">
					<dt class="text-xs font-bold tracking-wider text-neutral-500 uppercase">
						Jadwal pengambilan
					</dt>
					<dd class="mt-1 font-bold text-ink">{g.schedule}</dd>
					<dd class="text-neutral-600">
						Status: {GROUP_STATUS_LABEL[g.state] ?? 'Draf tersimpan'}
					</dd>
				</div>
			</dl>

			<h2 class="mt-7 text-xs font-bold tracking-wider text-neutral-500 uppercase">Daftar menu</h2>
			<ul class="mt-2 divide-y divide-black/5 text-sm">
				{#each g.lines as l (l.menuItemId)}
					<li class="flex items-center justify-between gap-3 py-3">
						<span class="font-semibold text-ink"
							>{getMenuItem(l.menuItemId)?.name ?? l.menuItemId}</span
						>
						<span class="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand"
							>{l.qty} cup</span
						>
					</li>
				{/each}
			</ul>

			<div class="mt-6 flex flex-col gap-2.5 sm:flex-row">
				{#if outletWaUrl}
					<a
						href={outletWaUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="tap-scale inline-flex min-h-12 flex-1 items-center justify-center rounded-full bg-brand px-6 text-sm font-bold text-white transition hover:bg-brand-dark"
					>
						Kirim ke WhatsApp Outlet →
					</a>
				{/if}
				<button
					type="button"
					onclick={copySummary}
					class="tap-scale inline-flex min-h-12 flex-1 items-center justify-center rounded-full border border-black/15 bg-cream px-6 text-sm font-bold text-ink transition hover:border-brand/50"
				>
					{copied ? 'Daftar tersalin' : 'Salin daftar pesanan'}
				</button>
			</div>

			{#if dev && g.note}
				<div
					class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"
				>
					<strong>Catatan Outlet:</strong>
					{g.note}
				</div>
			{/if}

			{#if msg}
				<div class="mt-4 rounded-2xl bg-rose-50 p-3 text-sm font-semibold text-rose-700">{msg}</div>
			{/if}

			{#if dev}
				<div class="mt-6 border-t border-black/10 pt-4">
					<p class="text-xs font-bold text-neutral-500 uppercase">
						Simulasi Group Order: {g.state}
					</p>
					<div class="mt-3 flex flex-wrap gap-2">
						{#if g.state === 'APPROVED'}
							<button
								onclick={() => go('PENDING_PAYMENT')}
								class="tap-scale rounded-full bg-brand px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand-dark"
							>
								Lanjut ke Pembayaran →
							</button>
						{/if}
						{#if g.state === 'PENDING_PAYMENT'}
							<button
								onclick={() => go('CONFIRMED')}
								class="tap-scale rounded-full bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
							>
								Simulasi Bayar Sah (Mock)
							</button>
						{/if}
						{#if g.state === 'CONFIRMED'}
							<button
								onclick={() => go('SCHEDULED_PREPARATION')}
								class="tap-scale rounded-full bg-blue-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-700"
							>
								Jadwalkan Penyiapan Kru Outlet
							</button>
						{/if}
						{#if g.state === 'SCHEDULED_PREPARATION'}
							<button
								onclick={() => go('READY')}
								class="tap-scale rounded-full bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-700"
							>
								Tandai Siap Diambil
							</button>
						{/if}
						{#if g.state === 'READY'}
							<button
								onclick={() => go('COMPLETED')}
								class="tap-scale rounded-full bg-ink px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-brand"
							>
								Selesaikan Order (Ambil Selesai)
							</button>
						{/if}
					</div>
				</div>
			{/if}
		</div>
	{/if}
</div>
