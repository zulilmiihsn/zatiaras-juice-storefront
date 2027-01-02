<script lang="ts">
	import type { Outlet } from '$lib/core/contracts';
	import type { GroupRequest } from '$lib/group/logic';
	import ArrowIcon from '$lib/components/ArrowIcon.svelte';
	import ProductThumb from '$lib/components/ProductThumb.svelte';
	import { GROUP_STATUS_LABEL } from './group-detail';
	import './group-detail-overview.css';

	interface Props {
		group: GroupRequest;
		draft: boolean;
		outletName: string;
		targetOutlet: Outlet | undefined;
		routeUrl: string | undefined;
	}

	let { group, draft, outletName, targetOutlet, routeUrl }: Props = $props();
</script>

<section class={['overview', { progressed: !draft }]}>
	<header>
		<h1 class="motion-title font-editorial" aria-live="polite">
			{#if draft}
				Draf <span>tersimpan</span>
			{:else}
				{GROUP_STATUS_LABEL[group.state] ?? 'Draf tersimpan'}
			{/if}
		</h1>
		<div class="art" aria-hidden="true">
			{#each group.lines.slice(0, 3) as line, i (`${line.menuItemId}-${i}`)}
				<div class="cup">
					<ProductThumb compact slug={line.menuItemId} class="size-full" />
				</div>
			{/each}
		</div>
	</header>

	{#if draft}
		<p class="notice">Draf di browser ini belum dikirim ke outlet.</p>
	{/if}

	<dl>
		<div>
			<dt>
				<svg viewBox="0 0 24 24" aria-hidden="true"
					><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle
						cx="12"
						cy="10"
						r="2.5"
					/></svg
				>
				Ambil di
			</dt>
			<dd class="pickup">
				<strong>{outletName}{targetOutlet ? `, ${targetOutlet.city}` : ''}</strong>
				<a
					href={routeUrl ?? '/locations'}
					target={routeUrl ? '_blank' : undefined}
					rel={routeUrl ? 'noopener noreferrer' : undefined}
					class="tap-scale"
				>
					{routeUrl ? 'Rute' : 'Lihat outlet'}
					<ArrowIcon direction={routeUrl ? 'up-right' : 'right'} class="size-4" />
				</a>
			</dd>
		</div>
		<div>
			<dt>
				<svg viewBox="0 0 24 24" aria-hidden="true"
					><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg
				>
				Waktu pengambilan
			</dt>
			<dd>{group.schedule}</dd>
		</div>
		<div>
			<dt>
				<svg viewBox="0 0 24 24" aria-hidden="true"
					><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></svg
				>
				Pemesan
			</dt>
			<dd>{group.name} <span class="phone">{group.whatsapp}</span></dd>
		</div>
	</dl>
</section>
