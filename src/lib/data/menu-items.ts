import type { OutletAvailabilityMap, PublicMenuItem } from './menu';

const OPEN: OutletAvailabilityMap = {
	juanda: 'AVAILABLE',
	'wahid-hasyim': 'AVAILABLE',
	'merah-delima': 'AVAILABLE',
	kutilang: 'AVAILABLE'
};

export const MENU: PublicMenuItem[] = [
	{
		slug: 'jus-alpukat',
		name: 'Jus Alpukat',
		category: 'buah-sayur',
		description: 'Alpukat segar diblender creamy, favorit pelanggan.',
		price: 22000,
		availability: { ...OPEN, juanda: 'AVAILABLE', 'wahid-hasyim': 'LIMITED' }
	},
	{
		slug: 'jus-mangga',
		name: 'Jus Mangga',
		category: 'buah-sayur',
		description: 'Mangga manis segar, tropis dan menyegarkan.',
		price: 20000,
		availability: { ...OPEN, juanda: 'LIMITED', 'wahid-hasyim': 'AVAILABLE' }
	},
	{
		slug: 'jus-naga',
		name: 'Jus Naga',
		category: 'buah-sayur',
		description: 'Buah naga segar, warnanya cerah dan rasanya ringan.',
		price: 20000,
		availability: { ...OPEN, juanda: 'SOLD_OUT', 'wahid-hasyim': 'AVAILABLE' }
	},
	{
		slug: 'jus-stroberi',
		name: 'Jus Stroberi',
		category: 'buah-sayur',
		description: 'Stroberi segar yang diblender saat dipesan, manis dengan sedikit asam.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'jus-durian',
		name: 'Jus Durian',
		category: 'buah-sayur',
		description: 'Daging durian diblender kental, wangi duriannya terasa.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'jus-apel',
		name: 'Jus Apel',
		category: 'buah-sayur',
		description: 'Apel segar yang diblender saat dipesan, manisnya ringan.',
		price: 18000,
		availability: OPEN
	},
	{
		slug: 'jus-jeruk',
		name: 'Jus Jeruk',
		category: 'buah-sayur',
		description: 'Jeruk segar yang manis asam, pas diminum dingin.',
		price: 15000,
		availability: OPEN
	},
	{
		slug: 'jus-melon',
		name: 'Jus Melon',
		category: 'buah-sayur',
		description: 'Melon segar yang diblender saat dipesan, manis dan ringan.',
		price: 15000,
		availability: OPEN
	},
	{
		slug: '3-diva',
		name: '3 Diva',
		category: 'mix-jus',
		description: 'Tiga buah dalam satu cup.',
		price: 18000,
		availability: OPEN
	},
	{
		slug: 'alpukat-mix-durian',
		name: 'Alpukat Mix Durian',
		category: 'mix-jus',
		description: 'Alpukat yang lembut dan durian yang wangi dalam satu cup.',
		price: 30000,
		availability: OPEN
	},
	{
		slug: 'stroberi-mix-mangga',
		name: 'Stroberi Mix Mangga',
		category: 'mix-jus',
		description: 'Stroberi yang sedikit asam dan mangga manis dalam satu cup.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'mangga-mix-buah-naga',
		name: 'Mangga Mix Buah Naga',
		category: 'mix-jus',
		description: 'Mangga manis dan buah naga yang ringan dalam satu cup.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'stroberi-mix-pisang',
		name: 'Stroberi Mix Pisang',
		category: 'mix-jus',
		description: 'Stroberi yang sedikit asam dan pisang yang lembut dalam satu cup.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'pisang-mix-milo',
		name: 'Pisang Mix Milo',
		category: 'mix-jus',
		description: 'Pisang yang lembut dan Milo yang cokelat dalam satu cup.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'apel-mix-nanas',
		name: 'Apel Mix Nanas',
		category: 'mix-jus',
		description: 'Apel yang manis dan nanas yang segar dalam satu cup.',
		price: 18000,
		availability: OPEN
	},
	{
		slug: 'hero-signature',
		name: 'Alpukat Kocok',
		category: 'kocok',
		description: 'Hero andalan. Alpukat kental dikocok, manisnya pas.',
		price: 22000,
		hero: true,
		availability: { ...OPEN, juanda: 'AVAILABLE', 'wahid-hasyim': 'AVAILABLE' }
	},
	{
		slug: 'durian-kocok',
		name: 'Durian Kocok',
		category: 'kocok',
		description: 'Durian dikocok kental, wangi duriannya terasa.',
		price: 30000,
		availability: OPEN
	},
	{
		slug: 'mangga-kocok',
		name: 'Mangga Kocok',
		category: 'kocok',
		description: 'Mangga dikocok kental, manis dan terasa buahnya.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'naga-kocok',
		name: 'Naga Kocok',
		category: 'kocok',
		description: 'Buah naga dikocok kental, warnanya cerah dan rasanya ringan.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'pisang-kocok',
		name: 'Pisang Kocok',
		category: 'kocok',
		description: 'Pisang dikocok kental, lembut dan manis.',
		price: 18000,
		availability: OPEN
	},
	{
		slug: 'alpukat-mix-durian-kocok',
		name: 'Alpukat Mix Durian Kocok',
		category: 'kocok',
		description: 'Alpukat dan durian dikocok kental dalam satu cup.',
		price: 30000,
		availability: OPEN
	},
	{
		slug: 'baby-avocado',
		name: 'Baby Avocado',
		category: 'baby',
		description: 'Smoothies alpukat dengan whipped cream dan topping potongan buah.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'baby-mango',
		name: 'Baby Mango',
		category: 'baby',
		description: 'Smoothies mangga dengan whipped cream dan topping potongan buah.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'baby-dragon',
		name: 'Baby Dragon',
		category: 'baby',
		description: 'Smoothies buah naga dengan whipped cream dan topping potongan buah.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'baby-stroberi',
		name: 'Baby Stroberi',
		category: 'baby',
		description: 'Smoothies stroberi dengan whipped cream dan topping potongan buah.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'baby-milo',
		name: 'Baby Milo',
		category: 'baby',
		description: 'Smoothies Milo dengan whipped cream di atasnya.',
		price: 22000,
		availability: OPEN
	},
	{
		slug: 'avocado-milky',
		name: 'Avocado Milky',
		category: 'non-jus',
		description: 'Alpukat yang lembut dicampur susu, disajikan dingin.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'mango-milky',
		name: 'Mango Milky',
		category: 'non-jus',
		description: 'Mangga manis dicampur susu, disajikan dingin.',
		price: 25000,
		availability: OPEN
	},
	{
		slug: 'honey-lemon',
		name: 'Honey Lemon',
		category: 'non-jus',
		description: 'Lemon yang segar dengan manisnya madu, disajikan dingin.',
		price: 20000,
		availability: OPEN
	},
	{
		slug: 'es-milo-malaysia',
		name: 'Es Milo Malaysia',
		category: 'non-jus',
		description: 'Es Milo dingin untuk yang suka rasa cokelat.',
		price: 15000,
		availability: OPEN
	},
	{
		slug: 'es-buah-jadul',
		name: 'Es Buah Jadul',
		category: 'non-jus',
		description: 'Es buah gaya lama dengan potongan buah, disajikan dingin.',
		price: 15000,
		availability: OPEN
	},
	{
		slug: 'sop-buah',
		name: 'Sop Buah',
		category: 'non-jus',
		description: 'Potongan buah segar dalam satu cup, disajikan dingin.',
		price: 15000,
		availability: OPEN
	}
];
