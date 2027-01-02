<script lang="ts">
	import { totalCups, type GroupRequest } from '$lib/group/logic';
	import { getMenuItem } from '$lib/data/menu';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import './group-detail-ticket.css';
	import { ticketNotch } from '$lib/components/ticket-notch';

	interface Props {
		group: GroupRequest;
		draft: boolean;
		copyState: 'idle' | 'copied' | 'manual';
		summaryText: string;
		oncopy: () => void;
		ondelete: () => void;
	}

	let { group, draft, copyState, summaryText, oncopy, ondelete }: Props = $props();
</script>

<section
	class="ticket notched"
	aria-labelledby="items-title"
	{@attach ticketNotch((ticket) => ticket.querySelector<HTMLElement>('.actions')!.offsetTop)}
>
	<header>
		<h2 id="items-title" class="font-editorial">Pesananmu</h2>
		<strong>{totalCups(group.lines)} item</strong>
	</header>
	<ul>
		{#each group.lines as line, index (index)}
			<li>
				<ProductThumb
					slug={line.menuItemId}
					name={getMenuItem(line.menuItemId)?.name ?? line.name}
					class="size-14 shrink-0 rounded-2xl"
				/>
				<span>{getMenuItem(line.menuItemId)?.name ?? line.name ?? line.menuItemId}</span>
				<b>{line.qty} item</b>
			</li>
		{/each}
	</ul>
	<div class="actions">
		<div class="draft-code">
			<span>{draft ? 'Kode draf' : 'Kode pesanan'}</span><strong>{group.id}</strong>
		</div>
		{#if draft}
			<a class="primary tap-scale" href={`/group?draft=${encodeURIComponent(group.id)}`}>
				Lanjutkan pesanan <ArrowIcon class="size-5" />
			</a>
		{/if}
		<button type="button" onclick={oncopy} class="secondary tap-scale">
			<svg
				width="18"
				height="18"
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="2"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				{#if copyState === 'copied'}
					<path class="copy-check" pathLength="1" d="m5 12 4 4L19 6" />
				{:else}
					<rect x="8" y="8" width="13" height="13" rx="3" /><path
						d="M15 8V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v6a3 3 0 0 0 3 3h2"
					/>
				{/if}
			</svg>
			<span aria-live="polite">
				{copyState === 'copied' ? 'Daftar tersalin' : 'Salin daftar pesanan'}
			</span>
		</button>
		{#if draft}
			<button
				type="button"
				class="tap-scale mx-auto block min-h-11 rounded-full px-4 text-sm font-bold text-muted hover:text-brand-dark"
				aria-haspopup="dialog"
				onclick={ondelete}
			>
				Hapus draf
			</button>
		{/if}
		{#if copyState === 'manual'}
			<label class="manual">
				Pilih teks untuk menyalin
				<textarea
					readonly
					rows="5"
					onfocus={(event) => event.currentTarget.select()}
					value={summaryText}></textarea>
			</label>
		{/if}
	</div>
</section>
