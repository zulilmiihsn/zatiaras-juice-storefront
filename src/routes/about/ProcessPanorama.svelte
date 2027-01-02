<script lang="ts">
	let { interactive }: { interactive: boolean } = $props();

	const stages = [
		{
			label: 'Buah segar',
			message: 'Pilih buah favoritmu, dari alpukat yang lembut sampai jeruk yang segar.',
			position: 0
		},
		{
			label: 'Diblender saat dipesan',
			message: 'Kami blender setelah kamu pesan. Manis dan es bisa diatur sesuai pilihan menu.',
			position: 52
		},
		{
			label: 'Siap diambil',
			message: 'Jus dituang ke cup, disegel, lalu diserahkan langsung di outlet.',
			position: 100
		}
	];
	let stage = $state(0);
	let drag: { id: number; x: number; width: number; start: number } | undefined;
	let preview = $state<number>();
	const position = $derived(preview ?? stages[stage].position);

	function begin(event: PointerEvent & { currentTarget: HTMLImageElement }) {
		if (!event.isPrimary || event.button !== 0 || drag) return;
		const image = event.currentTarget;
		image.setPointerCapture(event.pointerId);
		const start = parseFloat(getComputedStyle(image).objectPosition);
		drag = { id: event.pointerId, x: event.clientX, width: image.clientWidth, start };
		preview = start;
	}

	function pan(event: PointerEvent) {
		if (!drag || drag.id !== event.pointerId) return;
		preview = Math.max(
			0,
			Math.min(100, drag.start + ((drag.x - event.clientX) * 100) / drag.width)
		);
	}

	function end(event: PointerEvent) {
		if (!drag || drag.id !== event.pointerId) return;
		const distance = drag.x - event.clientX;
		if (event.type === 'pointerup' && Math.abs(distance) > Math.min(55, drag.width * 0.12)) {
			const steps = Math.max(
				1,
				Math.round((Math.abs(distance) / drag.width) * (stages.length - 1))
			);
			stage = Math.max(0, Math.min(stages.length - 1, stage + steps * Math.sign(distance)));
		}
		drag = undefined;
		preview = undefined;
	}
</script>

<section class="process" aria-label="Cara kami membuat jus">
	<div class="panorama">
		<img
			class={{ dragging: preview !== undefined }}
			src="/home/img/bar-proses-edited.webp"
			alt="Meja bar Zatiaras dengan buah segar, blender, dan jus yang dituang ke cup"
			width="3840"
			height="652"
			style:object-position={position + '% center'}
			draggable="false"
			onpointerdown={begin}
			onpointermove={pan}
			onpointerup={end}
			onpointercancel={end}
			onlostpointercapture={end}
			fetchpriority="high"
		/>
	</div>
	<div class="stages" style:--stage={stage} role="group" aria-label="Tahap pembuatan jus">
		{#each stages as step, i (step.label)}
			<button
				type="button"
				disabled={!interactive}
				aria-pressed={stage === i}
				aria-controls="step-copy"
				class="tap-scale"
				onclick={() => (stage = i)}
			>
				<span aria-hidden="true">{i + 1}</span>
				{step.label}
			</button>
		{/each}
	</div>
	<p id="step-copy" aria-live="polite">
		{#key stage}<span>{stages[stage].message}</span>{/key}
	</p>
</section>
