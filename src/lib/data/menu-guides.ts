import type { OutletId } from '$lib/core/contracts';

interface MenuGuide {
	slug: string;
	name: string;
	title: string;
	description: string;
	fruit: 'mango' | 'strawberry' | 'citrus';
	selections: Partial<Record<OutletId, string[]>>;
}

const juices = ['Jus Alpukat', 'Jus Mangga', 'Jus Jeruk', 'Jus Melon', 'Alpukat Kocok'];
const bowls = ['Smoothies Bowl Avocado', 'Smoothies Bowl Mango', 'Smoothies Bowl Mixberry'];

// Pilihan editorial dari katalog outlet. Harga dan status selalu dibaca dari POS.
export const MENU_GUIDES: MenuGuide[] = [
	{
		slug: 'jus-buah',
		name: 'Jus buah',
		title: 'Jus buah & alpukat kocok di Kalimantan Timur',
		description:
			'Bandingkan harga jus di Samarinda, Berau, dan Balikpapan. Coba alpukat kocok untuk tekstur lembut, atau pilih jus jeruk dan melon yang lebih ringan.',
		fruit: 'citrus',
		selections: { juanda: juices, 'merah-delima': juices, kutilang: juices }
	},
	{
		slug: 'camilan',
		name: 'Camilan & jajanan',
		title: 'Camilan dan jajanan di Samarinda, Berau & Balikpapan',
		description:
			'Cari snack gurih untuk teman minum jus? Coba amplang di Juanda atau jelangkote di Merah Delima dan Kutilang. Untuk pencuci mulut, ada salad buah dan puding.',
		fruit: 'mango',
		selections: {
			juanda: ['Amplang', 'Basreng Stik', 'Keripik Tempe', 'Salad Buah 400ml', 'Puding Buah Kecil'],
			'merah-delima': ['Jelangkote', 'Basreng', 'Salad Buah', 'Silky Puding', 'Pisang Ijo'],
			kutilang: ['Jelangkote', 'Basreng', 'Salad Buah', 'Puding Regal', 'Rujak Bangkok']
		}
	},
	{
		slug: 'smoothies-bowl',
		name: 'Smoothies bowl',
		title: 'Smoothies bowl di Berau & Balikpapan',
		description:
			'Pilih smoothie bowl alpukat, mangga, atau mixberry di Merah Delima, Tanjung Redeb, dan Kutilang, Balikpapan. Cek harga dan pilih rasa di outlet tujuan.',
		fruit: 'strawberry',
		selections: { 'merah-delima': bowls, kutilang: bowls }
	}
];

export function guidePath(guide: MenuGuide) {
	return `/menu/pilihan/${guide.slug}`;
}
