import type { OrderState } from '$lib/core/contracts';

/**
 * Umumkan perubahan status. Pembacaan pertama diabaikan, perubahan beruntun digabung (POS bisa
 * langsung mengirim CONFIRMED lalu PREPARING), dan tab tersembunyi menunggu sampai dilihat lagi.
 */
export function createOrderAnnouncer(announce: (state: OrderState) => void) {
	let previous: OrderState | undefined;
	let pending: OrderState | undefined;
	let delay: ReturnType<typeof setTimeout> | undefined;

	function flush() {
		if (!pending || document.hidden) return;
		clearTimeout(delay);
		const next = pending;
		pending = undefined;
		announce(next);
	}

	return {
		flush,
		update(state: OrderState | undefined) {
			if (!state || state === previous) return;
			if (previous) {
				pending = state;
				clearTimeout(delay);
				delay = setTimeout(flush, 350);
			}
			previous = state;
		},
		stop: () => clearTimeout(delay)
	};
}

export function ringOrderBell(audio: AudioContext, ready: boolean) {
	const notes = ready ? [784, 988, 1175, 1568] : [988, 1319];
	const start = audio.currentTime;
	for (const [i, frequency] of notes.entries()) {
		const at = start + i * 0.16;
		// Nada dasar dan harmonik pendek memberi warna lonceng tanpa berkas audio.
		for (const ratio of [1, 2.01, 3.03]) {
			const tone = audio.createOscillator();
			const volume = audio.createGain();
			tone.frequency.value = frequency * ratio;
			volume.gain.setValueAtTime(0, at);
			volume.gain.linearRampToValueAtTime(0.16 / ratio ** 2, at + 0.008);
			volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.95 / ratio);
			tone.connect(volume).connect(audio.destination);
			tone.start(at);
			tone.stop(at + 1);
		}
	}
}
