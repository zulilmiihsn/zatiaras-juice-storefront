import { describe, expect, it } from 'vitest';
import { OUTLETS, outletPath } from '$lib/core/outlets';
import { MENU } from '$lib/data/menu';
import { canonical, SITE_URL } from '$lib/seo';
import { GET as llms } from './llms.txt/+server';
import { GET as robots } from './robots.txt/+server';
import { GET as sitemap } from './sitemap.xml/+server';

describe('SEO endpoints', () => {
	it('lists every product and outlet once in the sitemap and no private page', async () => {
		const urls = [...(await sitemap().text()).matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url);
		expect(new Set(urls).size).toBe(urls.length);
		for (const item of MENU) expect(urls).toContain(canonical(`/menu/${item.slug}`));
		for (const outlet of OUTLETS) expect(urls).toContain(canonical(outletPath(outlet)));
		const blocked = [...(await robots().text()).matchAll(/^Disallow: (.*)$/gm)].map(([, p]) => p);
		expect(blocked).toContain('/checkout');
		expect(blocked).toContain('/kiosk');
		for (const url of urls) {
			expect(url.startsWith(SITE_URL)).toBe(true);
			expect(blocked.some((path) => new URL(url).pathname.startsWith(path))).toBe(false);
		}
	});

	it('points crawlers to the sitemap on the customer domain', async () => {
		expect(await robots().text()).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`);
	});

	it('describes outlets for AI assistants without unverified placeholders', async () => {
		const text = await llms().text();
		for (const outlet of OUTLETS) expect(text).toContain(canonical(outletPath(outlet)));
		expect(text).not.toContain('VERIFY');
	});
});
