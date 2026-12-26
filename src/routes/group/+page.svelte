<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import OutletSelector from '$lib/components/OutletSelector.svelte';
	import DeleteGroupDraft from '$lib/components/DeleteGroupDraft.svelte';
	import { MENU_VERIFIED, getMenuItem } from '$lib/data/menu';
	import { track } from '$lib/analytics/events';
	import { isGroupDraft, listGroups, totalCups, type GroupRequest } from '$lib/group/logic';
	import { MIN_GROUP_ORDER_TOTAL } from '$lib/group/limits';
	import { MAX_PICKUP_DELAY_MS, witaDate } from '$lib/group/schedule';
	import { canAcceptWebOrders, getOutlet, isValidOutletId } from '$lib/core/outlets';
	import { hasQrisOrSim } from '$lib/core/checkout-gate';
	import { rupiah } from '$lib/core/whatsapp-order';
	import type { OutletId } from '$lib/core/contracts';
	import { liveMenu } from '$lib/stores/live-menu.svelte';
	import { canonical, breadcrumbJsonLd, jsonLdTag } from '$lib/seo';
	import GroupBanner from '$lib/components/group/GroupBanner.svelte';
	import GroupCatalog from '$lib/components/group/GroupCatalog.svelte';
	import GroupOrderTicket from '$lib/components/group/GroupOrderTicket.svelte';
	import GroupDraftsDialog from '$lib/components/group/GroupDraftsDialog.svelte';
	import {
		clearPendingGroupStorage,
		computeGroupAmount,
		deriveGroupLines,
		emptyGroupForm,
		hydrateGroupPageState,
		type GroupFormFields,
		type PendingGroup
	} from '$lib/components/group/group-types';
	import {
		buildGroupSections,
		createPendingSubmission,
		persistGroupDraft,
		postPendingGroupOrder
	} from '$lib/components/group/group-submit';

	let outletId = $state<OutletId | ''>('');
	let pickingOutlet = $state(false);
	let search = $state('');
	let form = $state<GroupFormFields>(emptyGroupForm());
	let earliestDate = $state('');
	let latestDate = $state('');
	let activeCategory = $state('');
	let qty = $state<Record<string, number>>({});
	let selectedNames = $state<Record<string, string>>({});
	let error = $state('');
	let notice = $state('');
	let mounted = $state(false);
	let sending = $state(false);
	let pending = $state<PendingGroup | null>(null);
	let summaryExpanded = $state(false);
	let draftsDialog: GroupDraftsDialog;
	let deleteDialog: DeleteGroupDraft;
	let savedDrafts = $state<GroupRequest[]>([]);
	let draftStatus = $state('');

	const outlet = $derived(getOutlet(outletId));
	const checkoutIssue = $derived(
		outlet && !canAcceptWebOrders(outlet)
			? 'Outlet sedang menutup pesanan online.'
			: outlet && !page.data.qrisGateway && !hasQrisOrSim(outlet, page.data.qrisSim)
				? 'QRIS outlet ini belum tersedia.'
				: ''
	);
	$effect(() => liveMenu.watch(outletId));

	const menuReady = $derived(
		mounted && Boolean(outletId) && MENU_VERIFIED && liveMenu.verified(outletId)
	);
	const menuLoading = $derived(!mounted || liveMenu.isLoading(outletId));
	const sections = $derived(menuReady && outletId ? buildGroupSections(outletId) : []);
	const menuItems = $derived(sections.flatMap((section) => section.items));
	const byId = $derived(new Map(menuItems.map((item) => [item.id, item])));
	const query = $derived(search.trim().toLowerCase());
	const visibleMenu = $derived(
		sections
			.filter((section) => !activeCategory || section.slug === activeCategory)
			.flatMap((section) => section.items)
			.filter((item) => item.name.toLowerCase().includes(query))
	);
	const lines = $derived(deriveGroupLines(qty, byId, selectedNames, (id) => getMenuItem(id)?.name));
	const cups = $derived(totalCups(lines));
	$effect(() => {
		if (!cups) summaryExpanded = false;
	});
	const needsReview = $derived(lines.some((line) => !line.item));
	const amount = $derived(computeGroupAmount(pending, lines, cups, menuReady, needsReview));
	const minimumLabel = `Minimum pesanan ${rupiah(MIN_GROUP_ORDER_TOTAL)}.`;
	const remaining = $derived(amount === null ? 0 : Math.max(0, MIN_GROUP_ORDER_TOTAL - amount));
	const ldCrumb = jsonLdTag(
		breadcrumbJsonLd([
			{ name: 'Home', url: canonical('/') },
			{ name: 'Pesan Rame-Rame', url: canonical('/group') }
		])
	);

	function refreshDrafts() {
		savedDrafts = listGroups().filter(isGroupDraft).reverse();
	}

	function draftDeleted(id: string) {
		refreshDrafts();
		draftStatus = 'Draf dihapus.';
		if (page.url.searchParams.get('draft') === id && !pending) {
			notice = 'Draf dihapus. Isian saat ini tetap bisa digunakan.';
		}
		draftsDialog.focusClose();
	}

	onMount(() => {
		mounted = true;
		const now = Date.now();
		earliestDate = witaDate(now);
		latestDate = witaDate(now + MAX_PICKUP_DELAY_MS);
		refreshDrafts();
		const hydrated = hydrateGroupPageState(savedDrafts, page.url.searchParams, now);
		({ outletId, pending, form, qty, selectedNames, error, notice } = hydrated);
		if (location.hash === '#saved-groups' && savedDrafts.length) draftsDialog.showModal();
		track('group_order_started', outletId ? { outlet: outletId } : {});
		window.addEventListener('storage', refreshDrafts);
		return () => window.removeEventListener('storage', refreshDrafts);
	});

	function updateQty(id: string, value: number, itemName?: string) {
		if (pending || sending || !Number.isSafeInteger(value)) return;
		qty[id] = value;
		if (itemName) selectedNames[id] = itemName;
		error = '';
	}

	function saveDraft(): void {
		if (!outletId || pending || sending) return;
		error = '';
		const outcome = persistGroupDraft({ outletId, ...form, lines });
		if ('error' in outcome) error = outcome.error;
		else void goto(`/group/${outcome.id}`);
	}

	function clearPending() {
		clearPendingGroupStorage();
		pending = null;
	}

	async function submit(): Promise<void> {
		if (sending || (!pending && checkoutIssue)) return;
		error = '';
		notice = '';
		if (!pending) {
			const created = createPendingSubmission({
				outletId,
				menuReady,
				needsReview,
				remaining,
				minimumLabel,
				...form,
				lines
			});
			if ('error' in created) {
				error = created.error;
				return;
			}
			pending = created.submission;
		}
		sending = true;
		try {
			const result = await postPendingGroupOrder(pending, minimumLabel);
			if (!result.ok) {
				error = result.error;
				if (result.clearPending) clearPending();
				if (result.refreshMenu) await liveMenu.ensure(outletId, true);
				return;
			}
			await goto(`/order/${result.orderId}`);
			clearPending();
		} finally {
			sending = false;
		}
	}
</script>

<svelte:head>
	<title>Pesan Rame-Rame | Zatiaras Juice</title>
	<meta
		name="description"
		content="Pesan jus Zatiaras untuk rapat, syukuran, atau acara kantor di Samarinda, Berau, Balikpapan. Susun daftar minuman dan konfirmasi ke outlet."
	/>
	<link rel="canonical" href={canonical('/group')} />
	{@html ldCrumb}
</svelte:head>

<div class="group-page page-wash group-wash mx-auto max-w-6xl px-4 sm:px-6">
	<GroupBanner
		savedDraftsCount={savedDrafts.length}
		onopendrafts={() => {
			draftStatus = '';
			draftsDialog.showModal();
		}}
	/>
	{#if notice}<p class="notice" role="status">{notice}</p>{/if}

	<div class="workspace">
		<GroupCatalog
			{outlet}
			{outletId}
			locked={Boolean(pending || sending)}
			pending={Boolean(pending)}
			bind:search
			{sections}
			bind:activeCategory
			{menuReady}
			{menuLoading}
			{visibleMenu}
			totalMenuCount={menuItems.length}
			{qty}
			selectedLineCount={lines.length}
			{cups}
			onpickoutlet={() => (pickingOutlet = true)}
			onretry={() => liveMenu.ensure(outletId, true)}
			onupdateqty={updateQty}
			onresetsearch={() => {
				search = '';
				activeCategory = '';
			}}
		/>
		<GroupOrderTicket
			{checkoutIssue}
			{lines}
			{cups}
			bind:summaryExpanded
			{menuReady}
			{menuLoading}
			{needsReview}
			pending={Boolean(pending)}
			{sending}
			{earliestDate}
			{latestDate}
			bind:pickupDate={form.pickupDate}
			bind:pickupTime={form.pickupTime}
			bind:name={form.name}
			bind:whatsapp={form.whatsapp}
			{error}
			{amount}
			{remaining}
			{minimumLabel}
			onremoveitem={(id) => updateQty(id, 0)}
			onclearerror={() => (error = '')}
			onsubmit={() => void submit()}
			onsavedraft={saveDraft}
		/>
	</div>

	<GroupDraftsDialog
		bind:this={draftsDialog}
		{savedDrafts}
		{draftStatus}
		ondelete={(draft) => deleteDialog.open(draft)}
	/>
</div>

<DeleteGroupDraft bind:this={deleteDialog} ondeleted={draftDeleted} />
<OutletSelector
	open={pickingOutlet}
	selectedId={outletId}
	onselect={(id) => {
		if (isValidOutletId(id) && id !== outletId && !pending) {
			outletId = id;
			activeCategory = '';
			error = '';
			notice = cups ? 'Outlet diganti. Periksa kembali pilihan dan harga pesananmu.' : '';
		}
		pickingOutlet = false;
	}}
	onclose={() => (pickingOutlet = false)}
/>

<style>
	.group-page {
		color: var(--color-ink);
		padding-block: clamp(1rem, 2.4vw, 2rem) clamp(1.25rem, 2.5vw, 2.25rem);
		--ease: cubic-bezier(0.2, 0.85, 0.24, 1);
	}
	.notice {
		margin-top: 0.6rem;
		font-size: 0.875rem;
		color: var(--color-muted);
	}
	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 1fr) clamp(21rem, 30vw, 24rem);
		gap: clamp(2rem, 4vw, 3.75rem);
		margin-top: clamp(1.25rem, 2.8vw, 2rem);
	}
	@media (max-width: 820px) {
		.workspace {
			display: block;
		}
	}
</style>
