<script lang="ts">
	import PageHead from '$lib/components/PageHead.svelte';
	import { goto } from '$app/navigation';
	import { onMount } from 'svelte';
	import { CATEGORIES, MENU, type CategorySlug } from '$lib/data/menu';
	import { track } from '$lib/analytics/events';
	import {
		listGroups,
		submitGroup,
		totalCups,
		type GroupLine,
		type GroupRequest
	} from '$lib/group/logic';
	import { CITIES, OUTLETS, getOutlet } from '$lib/core/outlets';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import ProductThumb from '$lib/components/ProductThumb.svelte';

	let outletId = $state<string>('juanda');
	let name = $state('');
	let whatsapp = $state('');
	let schedule = $state('');
	let activeCategory = $state<CategorySlug | ''>('');
	let qty = $state<Record<string, number>>({});
	let error = $state('');
	let savedDrafts = $state<GroupRequest[]>([]);

	const visibleMenu = $derived(
		activeCategory ? MENU.filter((m) => m.category === activeCategory) : MENU
	);

	const lines = $derived(
		Object.entries(qty)
			.filter(([, q]) => q > 0)
			.map(([menuItemId, q]) => ({ menuItemId, qty: q }) as GroupLine)
	);
	const cups = $derived(lines.reduce((s, l) => s + l.qty, 0));

	function isValidWhatsapp(raw: string): boolean {
		const digits = raw.replace(/[\s\-()]/g, '');
		return /^(\+?62|0)?8\d{7,13}$/.test(digits);
	}

	onMount(() => {
		savedDrafts = listGroups().slice().reverse();
		track('group_order_started', { outlet: outletId });
	});

	function submit(): void {
		if (!name.trim() || !whatsapp.trim() || !schedule.trim() || lines.length === 0) {
			error = 'Lengkapi nama, WhatsApp, jadwal ambil, dan pilih minimal satu menu.';
			return;
		}
		if (!isValidWhatsapp(whatsapp.trim())) {
			error = 'Nomor WhatsApp belum valid. Contoh: 08123456789.';
			return;
		}
		error = '';
		try {
			const g = submitGroup({
				outletId,
				name: name.trim().slice(0, 80),
				whatsapp: whatsapp.trim().slice(0, 24),
				schedule: schedule.trim().slice(0, 100),
				lines
			});
			void goto(`/group/${g.id}`);
		} catch {
			error = 'Draf tidak dapat disimpan di browser. Coba lagi atau hubungi outlet langsung.';
		}
	}

	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Group Order', url: canonical('/group') }
		])
	);
</script>

<svelte:head>
	<title>Group Order & Pesanan Jumlah Banyak | Zatiaras Juice</title>
	<meta
		name="description"
		content="Pesan jus Zatiaras untuk rapat, syukuran, atau acara kantor di Samarinda, Berau, Balikpapan. Slot waktu penyiapan khusus."
	/>
	<link rel="canonical" href={canonical('/group')} />
	{@html ldCrumb}
</svelte:head>

<div class="bg-cream pt-4 pb-12 sm:pt-6 sm:pb-16">
	<div class="mx-auto max-w-5xl px-4 sm:px-6">
		<PageHead
			title="Pesan Rame-Rame"
			intro="Buat acara atau kantor? Susun daftar pesanannya di sini, lalu outlet bantu cek stok dan jam ambilnya."
			tint="mango"
			cups={['avocado', 'mango']}
		/>
	</div>
	<div class="mx-auto mt-5 max-w-4xl px-4 sm:mt-6 sm:px-6">
		<form
			onsubmit={(e) => {
				e.preventDefault();
				submit();
			}}
			class="space-y-5"
		>
			<section
				class="rounded-[2rem] border border-black/[0.06] bg-white p-6 shadow-xs sm:p-8"
				aria-labelledby="grp-data"
			>
				<h2 class="flex items-center gap-3 text-xl font-extrabold text-ink" id="grp-data">
					<span
						class="flex h-9 w-9 shrink-0 -rotate-6 items-center justify-center rounded-xl bg-brand text-base font-extrabold text-white"
						>1</span
					>
					Data pemesan
				</h2>
				<div class="mt-5 grid gap-5 sm:grid-cols-2">
					<div>
						<label for="grp-outlet" class="text-base font-bold text-ink">Ambil di outlet</label>
						<select id="grp-outlet" bind:value={outletId} class="form-control mt-2">
							{#each CITIES as c (c.id)}
								<optgroup label={c.name}>
									{#each OUTLETS.filter((o) => o.cityId === c.id) as o (o.id)}
										<option value={o.id}>{o.name}, {o.city}</option>
									{/each}
								</optgroup>
							{/each}
						</select>
					</div>
					<div>
						<label for="grp-schedule" class="text-base font-bold text-ink">Kapan diambil?</label>
						<input
							id="grp-schedule"
							bind:value={schedule}
							oninput={() => {
								if (error) error = '';
							}}
							type="text"
							maxlength="100"
							required
							placeholder="Contoh: besok jam 14.00"
							class="form-control mt-2"
						/>
					</div>
					<div>
						<label for="grp-name" class="text-base font-bold text-ink">Nama atau instansi</label>
						<input
							id="grp-name"
							bind:value={name}
							oninput={() => {
								if (error) error = '';
							}}
							type="text"
							maxlength="80"
							required
							placeholder="Contoh: Budi, PT Maju"
							class="form-control mt-2"
						/>
					</div>
					<div>
						<label for="grp-wa" class="text-base font-bold text-ink">Nomor WhatsApp</label>
						<input
							id="grp-wa"
							bind:value={whatsapp}
							oninput={() => {
								if (error) error = '';
							}}
							type="tel"
							inputmode="tel"
							maxlength="24"
							required
							placeholder="08123456789"
							class="form-control mt-2"
						/>
					</div>
				</div>
			</section>

			<section
				class="rounded-[2rem] border border-black/[0.06] bg-white p-5 shadow-xs sm:p-8"
				aria-labelledby="grp-menu"
			>
				<h2 class="flex items-center gap-3 text-xl font-extrabold text-ink" id="grp-menu">
					<span
						class="flex h-9 w-9 shrink-0 -rotate-6 items-center justify-center rounded-xl bg-brand text-base font-extrabold text-white"
						>2</span
					>
					Pilih menu
				</h2>
				<p class="mt-2 text-base text-neutral-700">Harga dan stok dipastikan oleh outlet.</p>
				<div
					role="group"
					aria-label="Filter kategori"
					class="mt-4 flex [scrollbar-width:none] gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible [&::-webkit-scrollbar]:hidden"
				>
					{#each [{ slug: '' as const, name: 'Semua' }, ...CATEGORIES] as entry (entry.slug)}
						{@const on = activeCategory === entry.slug}
						<button
							type="button"
							aria-pressed={on}
							onclick={() => (activeCategory = entry.slug)}
							class="tap-scale inline-flex min-h-10 shrink-0 items-center rounded-full px-3.5 text-xs font-bold whitespace-nowrap transition-colors {on
								? 'bg-brand text-white'
								: 'bg-cream text-ink ring-1 ring-black/10 hover:text-brand hover:ring-brand/50'}"
						>
							{entry.name}
						</button>
					{/each}
				</div>
				<ul class="mt-4 grid gap-3 sm:grid-cols-2">
					{#each visibleMenu as m (m.slug)}
						{@const n = qty[m.slug] ?? 0}
						<li
							class="flex min-w-0 items-center gap-2.5 rounded-[1.5rem] border-2 p-2 pr-2 transition sm:gap-3 sm:p-2.5 sm:pr-3 {n >
							0
								? 'border-brand bg-brand-soft'
								: 'border-black/[0.06] bg-cream'}"
						>
							<ProductThumb
								slug={m.slug}
								class="h-10 w-10 shrink-0 rounded-[0.9rem] min-[360px]:h-12 min-[360px]:w-12 sm:h-14 sm:w-14"
							/>
							<p
								class="min-w-0 flex-1 text-[0.9375rem] leading-tight font-bold text-ink sm:text-base"
							>
								{m.name}
							</p>
							<div class="flex shrink-0 items-center rounded-full bg-white p-1 shadow-xs">
								<button
									type="button"
									onclick={() => (qty[m.slug] = Math.max(0, n - 1))}
									disabled={n === 0}
									class="tap-scale flex h-10 w-8 items-center justify-center rounded-full text-lg font-bold text-ink hover:bg-neutral-100 disabled:opacity-30 min-[360px]:w-9 sm:w-10"
									aria-label="Kurangi {m.name}">−</button
								>
								<input
									type="number"
									inputmode="numeric"
									aria-label="Jumlah {m.name}"
									min="0"
									max="500"
									value={n}
									oninput={(e) => {
										const raw = Math.floor(Number((e.target as HTMLInputElement).value) || 0);
										qty[m.slug] = Math.max(0, Math.min(500, raw));
									}}
									class="w-9 [appearance:textfield] bg-transparent text-center text-base font-extrabold text-ink outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
								/>
								<button
									type="button"
									onclick={() => (qty[m.slug] = Math.min(500, n + 1))}
									class="tap-scale flex h-10 w-10 items-center justify-center rounded-full bg-brand text-lg font-bold text-white hover:bg-brand-dark"
									aria-label="Tambah {m.name}">+</button
								>
							</div>
						</li>
					{/each}
				</ul>
			</section>

			<div class="rounded-[2rem] bg-brand p-6 text-center text-white sm:p-8">
				<p class="text-base font-bold">Total</p>
				<p class="mt-1 font-display text-5xl leading-none font-extrabold">{cups} cup</p>
				{#if error}
					<p role="alert" class="mt-4 rounded-2xl bg-white/15 p-3 text-base font-semibold">
						{error}
					</p>
				{/if}
				<button
					type="submit"
					disabled={cups === 0 || !name.trim() || !whatsapp.trim() || !schedule.trim()}
					class="tap-scale mt-5 flex min-h-14 w-full items-center justify-center rounded-full bg-cream text-lg font-extrabold text-brand-dark transition hover:bg-white disabled:opacity-50"
				>
					Simpan daftar pesanan
				</button>
				<p class="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/85">
					Daftar ini disimpan di HP ini dan belum terkirim ke outlet. Tunjukkan ke outlet untuk
					dicek stok, harga, dan jam ambilnya. Baca
					<a class="font-bold text-white underline" href="/privacy">Privasi</a> dan
					<a class="font-bold text-white underline" href="/terms">Syarat</a>.
				</p>
			</div>
		</form>

		{#if savedDrafts.length > 0}
			<section class="mt-10" aria-labelledby="saved-groups">
				<h2 id="saved-groups" class="text-lg font-extrabold text-ink">
					Daftar tersimpan di HP ini
				</h2>
				<ul class="mt-3 space-y-2.5">
					{#each savedDrafts as draft (draft.id)}
						<li>
							<a
								href={`/group/${draft.id}`}
								class="tap-scale flex items-center justify-between gap-3 rounded-2xl border border-black/[0.06] bg-white px-4 py-3.5 shadow-xs transition hover:border-brand/40"
							>
								<div class="min-w-0">
									<p class="truncate text-sm font-bold text-ink">
										{draft.id} · Outlet {getOutlet(draft.outletId)?.name ?? draft.outletId}
									</p>
									<p class="truncate text-xs text-neutral-600">
										{totalCups(draft.lines)} cup · {draft.schedule}
									</p>
								</div>
								<span class="shrink-0 text-xs font-bold text-brand">Buka →</span>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</div>
</div>
