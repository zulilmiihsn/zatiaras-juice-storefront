<script lang="ts">
	import { goto } from '$app/navigation';
	import { dev } from '$app/environment';
	import DeleteGroupDraft from '$lib/components/DeleteGroupDraft.svelte';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import { getGroup, isGroupDraft, type GroupRequest } from '$lib/group/logic';
	import { getOutlet } from '$lib/core/outlets';
	import { outletRouteUrl } from '$lib/location/map';
	import { buildGroupSummaryText } from './group-detail';
	import GroupDetailOverview from './GroupDetailOverview.svelte';
	import GroupDetailTicket from './GroupDetailTicket.svelte';

	const { data } = $props();
	let g = $state<GroupRequest | undefined>(undefined);
	let loaded = $state(false);
	let deleteDialog: DeleteGroupDraft;
	let copyState = $state<'idle' | 'copied' | 'manual'>('idle');
	let copyTimer: ReturnType<typeof setTimeout> | undefined;

	const targetOutlet = $derived(g ? getOutlet(g.outletId) : undefined);
	const routeUrl = $derived(outletRouteUrl(targetOutlet));
	const summaryText = $derived(buildGroupSummaryText(g, targetOutlet));

	$effect(() => {
		g = getGroup(data.id);
		loaded = true;
		copyState = 'idle';

		return () => clearTimeout(copyTimer);
	});

	async function copySummary(): Promise<void> {
		if (!summaryText) return;
		const id = data.id;
		clearTimeout(copyTimer);
		try {
			await navigator.clipboard.writeText(summaryText);
			if (id !== data.id) return;
			copyState = 'copied';
			copyTimer = setTimeout(() => (copyState = 'idle'), 2500);
		} catch {
			if (id === data.id) copyState = 'manual';
		}
	}
</script>

<svelte:head>
	<title>Pesan Rame-Rame {data.id} | Zatiaras Juice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<DeleteGroupDraft
	bind:this={deleteDialog}
	ondeleted={() => {
		g = undefined;
		void goto('/group#saved-groups', { replaceState: true });
	}}
/>
<div class="group-detail page-wash group-wash mx-auto max-w-6xl px-4 sm:px-6">
	<a href="/group" class="back tap-scale">
		<ArrowIcon class="size-4 rotate-180" /> Pesan rame-rame
	</a>

	{#if !loaded}
		<div class="layout motion-safe:animate-pulse" role="status" aria-label="Memuat pesanan">
			<div class="skeleton"></div>
			<div class="skeleton"></div>
		</div>
	{:else if !g}
		<section class="missing">
			<h1 class="motion-title font-editorial">Draf tidak ditemukan</h1>
			<p>Buka di browser tempat kamu menyimpan draf.</p>
			<a class="primary tap-scale" href="/group">Buat daftar baru <ArrowIcon class="size-5" /></a>
		</section>
	{:else}
		{const draft = $derived(isGroupDraft(g))}
		{const outletName = $derived(targetOutlet?.name ?? g.outletId)}
		<div class="layout">
			<GroupDetailOverview group={g} {draft} {outletName} {targetOutlet} {routeUrl} />
			<GroupDetailTicket
				group={g}
				{draft}
				{copyState}
				{summaryText}
				oncopy={copySummary}
				ondelete={() => g && deleteDialog.open(g)}
			/>
		</div>
		{#if dev && g.note}
			<p class="mt-5 text-sm"><strong>Catatan outlet</strong> {g.note}</p>
		{/if}
	{/if}
</div>

<style>
	.group-detail {
		--ease: cubic-bezier(0.2, 0.85, 0.24, 1);
		padding-block: clamp(0.65rem, 2dvh, 1.5rem) clamp(1rem, 2.5dvh, 2rem);
		color: var(--color-ink);
	}
	.back,
	.primary {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 44px;
		border-radius: 2rem;
		font-size: 0.9rem;
		font-weight: 750;
	}
	.layout {
		display: grid;
		grid-template-columns: minmax(0, 1.16fr) minmax(22rem, 1fr);
		gap: clamp(2rem, 6vw, 5.5rem);
		align-items: start;
		margin-top: clamp(0.75rem, 2.5dvh, 1.75rem);
	}
	.skeleton {
		height: 20rem;
		background: var(--color-line);
		border-radius: 1.75rem;
	}
	.missing {
		margin: clamp(2rem, 10dvh, 7rem) auto;
		max-width: 34rem;
		text-align: center;
	}
	.missing h1 {
		font-weight: 800;
		line-height: 1.02;
		text-wrap: balance;
		letter-spacing: -0.04em;
		overflow-wrap: anywhere;
		font-size: clamp(2rem, 5vw, 3.5rem);
	}
	.missing p {
		font-size: 0.95rem;
		line-height: 1.5;
		color: var(--color-muted);
		margin-top: 0.85rem;
		text-wrap: pretty;
	}
	.primary {
		background: var(--color-brand);
		color: white;
		min-height: 52px;
		font-size: 1.1875rem;
		font-weight: 800;
		line-height: 1.2;
		padding: 0.75rem 1rem;
		margin-top: 1rem;
	}
	.primary :global(svg) {
		flex: none;
	}
	@media (max-width: 820px) {
		.group-detail {
			max-width: 36rem;
		}
		.layout {
			grid-template-columns: minmax(0, 1fr);
			gap: 0.85rem;
			margin-top: 0.5rem;
		}
	}
	@media (max-width: 365px) {
		.primary {
			padding-inline: 0.55rem;
		}
	}
	@media (hover: hover) {
		.back:hover {
			color: var(--color-brand-dark);
			text-decoration: underline;
			text-underline-offset: 0.25rem;
		}
		.primary:hover {
			background: var(--color-brand-hover);
		}
	}
</style>
