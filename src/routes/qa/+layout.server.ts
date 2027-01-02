import { error } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

// Halaman uji internal hanya untuk komputer pengembang.
export const load: LayoutServerLoad = ({ url }) => {
	if (!['localhost', '127.0.0.1'].includes(url.hostname)) error(404, 'Halaman tidak ditemukan');
};
