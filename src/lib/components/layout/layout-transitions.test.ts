import { expect, it } from 'vitest';
import { getLayoutRouteFlags } from './layout-transitions';

it.each([
	['/menu', '/menu'],
	['/menu/alpukat', '/menu/[slug]'],
	['/cart', '/cart'],
	['/checkout', '/checkout'],
	['/group', '/group'],
	['/kiosk/juanda', '/kiosk/[outlet]']
])('leaves menu requests for %s to the page', (pathname, routeId) => {
	expect(getLayoutRouteFlags(pathname, routeId).warmCartMenu).toBe(false);
});

it.each([
	['/', '/'],
	['/menu/pilihan/mangga', '/menu/pilihan/[kategori]']
])('keeps layout warmup available for %s', (pathname, routeId) => {
	expect(getLayoutRouteFlags(pathname, routeId).warmCartMenu).toBe(true);
});
