// Samakan dengan tampilan POS dan pertahankan nomor penuh jika cabang mencapai 1000.
export function formatQueueNumber(number: number | null | undefined): string | null {
	return typeof number === 'number' && Number.isSafeInteger(number) && number > 0
		? String(number).padStart(3, '0')
		: null;
}
