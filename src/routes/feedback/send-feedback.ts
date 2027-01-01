const MESSAGES: Record<string, string> = {
	outlet_invalid: 'Pilih outlet dulu.',
	note_invalid: 'Masukan terlalu panjang atau masih kosong.',
	order_invalid: 'Kode pesanan belum benar. Contoh: ZT-ABC234.',
	whatsapp_invalid: 'Nomor WhatsApp belum benar.',
	rate_limited: 'Kamu sudah beberapa kali mengirim. Coba lagi 30 menit lagi.'
};

/** Pengirim masukan. Mengembalikan pesan galat, atau '' bila sudah diterima. */
export function sendFeedback() {
	let lastBody = '';
	let id = '';
	return async (fields: Record<string, string>): Promise<string> => {
		const body = JSON.stringify(fields);
		// Isi yang sama memakai id yang sama, jadi mencoba ulang tidak mengirim dua kali.
		if (body !== lastBody) id = crypto.randomUUID();
		lastBody = body;
		try {
			const response = await fetch('/api/feedback', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...fields, id }),
				signal: AbortSignal.timeout(15000)
			});
			if (response.ok) return '';
			const { error } = (await response.json()) as { error?: string };
			return MESSAGES[error ?? ''] ?? 'Masukan belum terkirim. Coba lagi.';
		} catch {
			return 'Masukan belum terkirim. Periksa internetmu, lalu coba lagi.';
		}
	};
}
