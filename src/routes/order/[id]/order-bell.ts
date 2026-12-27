import type { OrderState } from '$lib/core/contracts';

export const orderMessage: Record<OrderState, string> = {
	DRAFT: 'Pesanan disimpan',
	PENDING_APPROVAL: 'Menunggu persetujuan kasir',
	PENDING_PAYMENT: 'Silakan bayar pesanan',
	AWAITING_CASHIER: 'Pesanan siap dibayar',
	PAID: 'Pembayaran diterima',
	CONFIRMED: 'Pesanan dikonfirmasi',
	PREPARING: 'Pesanan sedang dibuat',
	READY: 'Pesanan siap diambil',
	COMPLETED: 'Pesanan selesai',
	REJECTED: 'Pesanan ditolak',
	CANCELLED: 'Pesanan dibatalkan',
	EXPIRED: 'Waktu pesanan habis',
	FULFILLMENT_FAILED: 'Ada kendala pesanan',
	REFUND_PENDING: 'Pengembalian dana diproses',
	REFUNDED: 'Dana dikembalikan'
};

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
