import { expect, it } from 'vitest';
import { MENU } from './menu-items';

it('satu produk POS hanya dipetakan ke satu menu web di tiap outlet', () => {
	const ids = MENU.flatMap((menu) =>
		Object.entries(menu.posProductIds ?? {}).map(([outlet, id]) => `${outlet}:${id}`)
	);
	expect(ids.length).toBeGreaterThan(0);
	expect(new Set(ids).size).toBe(ids.length);
});
