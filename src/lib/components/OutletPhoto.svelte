<script lang="ts">
	import type { Outlet, OutletId } from '$lib/core/contracts';
	let { outlet }: { outlet: Outlet } = $props();
	const photosByOutlet: Partial<Record<OutletId, { file: string; alt: string }[]>> = {
		juanda: [{ file: 'juanda.jpg', alt: 'Tampak depan Zatiaras Juice Juanda pada malam hari' }],
		'merah-delima': [
			{ file: 'merah-delima-papan.jpg', alt: 'Papan nama Zatiaras Juice di Merah Delima' },
			{ file: 'merah-delima.jpg', alt: 'Minuman Zatiaras Juice di outlet Merah Delima' }
		],
		kutilang: [{ file: 'kutilang.jpg', alt: 'Meja kasir dan rak buah Zatiaras Juice Kutilang' }]
	};
	const photos = $derived(photosByOutlet[outlet.id]);
	const photoSource = $derived(
		'https://www.google.com/maps/search/?api=1&query=' +
			encodeURIComponent(`Zatiaras Juice ${outlet.address}`)
	);
</script>

{#if photos}
	<figure class="outlet-photos">
		<div class={['photo-grid', { pair: photos.length === 2 }]} data-outlet-photo={outlet.id}>
			{#each photos as photo (photo.file)}
				<img src={'/images/city-outlets/' + photo.file} alt={photo.alt} decoding="async" />
			{/each}
		</div>
		<figcaption>
			<a href={photoSource} target="_blank" rel="noopener noreferrer">Foto dari Google Maps</a>
		</figcaption>
	</figure>
{:else}
	<div class="outlet-illustration" data-outlet-photo={outlet.id} aria-hidden="true">
		<img src="/images/outlet-finder/kiosk-3d.webp" alt="" loading="lazy" />
	</div>
{/if}

<style>
	.outlet-photos {
		min-width: 0;
		margin: 0;
	}
	.photo-grid,
	.outlet-illustration {
		display: grid;
		aspect-ratio: var(--photo-ratio, 16 / 10);
		border-radius: clamp(1rem, 2.5vw, 1.65rem);
		overflow: hidden;
		background: var(--color-brand-soft);
	}
	.photo-grid {
		grid-template-rows: minmax(0, 1fr);
		grid-template-columns: minmax(0, 1fr);
	}
	.photo-grid.pair {
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 4px;
		background: var(--color-cream);
	}
	.photo-grid img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}
	.photo-grid img[src$='juanda.jpg'] {
		object-position: 50% 20%;
	}
	.photo-grid img[src$='kutilang.jpg'] {
		object-position: 50% 35%;
	}
	.photo-grid img[src$='merah-delima-papan.jpg'] {
		object-position: 70% center;
	}
	.outlet-illustration {
		position: relative;
		place-items: center;
		background: radial-gradient(ellipse at 50% 80%, #ffc2da, var(--color-brand-soft));
	}
	.outlet-illustration img {
		position: absolute;
		width: 94%;
		height: 94%;
		object-fit: contain;
	}
	@media (prefers-reduced-motion: no-preference) and (hover: hover) {
		.photo-grid:not(.pair) img {
			transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
		}
		.outlet-photos:hover .photo-grid:not(.pair) img {
			transform: scale(1.035);
		}
	}
	figcaption {
		margin-top: 0.375rem;
		color: var(--color-muted);
		font-size: 0.75rem;
	}
	figcaption a {
		display: inline-flex;
		align-items: center;
		min-height: 24px;
		text-decoration: underline;
		text-underline-offset: 0.15em;
	}
</style>
