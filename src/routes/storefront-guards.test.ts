import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { handle } from '../hooks.server';
import { load as qa } from './qa/+layout.server';
import { load as menu } from './menu/+page.server';
import { displayMenu } from '$lib/server/public-menu';
import { GET as status } from './api/orders/[id]/+server';
import { d1, mk } from '$lib/server/d1-fixture';

vi.mock('$lib/server/public-menu', () => ({ displayMenu: vi.fn(async () => null) }));

describe('batas akses storefront', () => {
	it('menyamakan header halaman dinamis dan statis tanpa menimpa no-store', async () => {
		const response = await handle({
			event: {} as Parameters<typeof handle>[0]['event'],
			resolve: async () => new Response('ok', { headers: { 'Cache-Control': 'no-store' } })
		});
		const lines = readFileSync('_headers', 'utf8')
			.split(/\r?\n/)
			.filter((line) => line.includes(':'));
		expect(lines.length).toBeGreaterThanOrEqual(5);
		for (const line of lines) {
			const separator = line.indexOf(':');
			expect(response.headers.get(line.slice(0, separator).trim())).toBe(
				line.slice(separator + 1).trim()
			);
		}
		expect(response.headers.get('cache-control')).toBe('no-store');

		const withNonce = await handle({
			event: {} as Parameters<typeof handle>[0]['event'],
			resolve: async () =>
				new Response('ok', {
					headers: { 'Content-Security-Policy': "script-src 'self' 'nonce-abc123'" }
				})
		});
		expect(withNonce.headers.get('content-security-policy')).toContain(
			"script-src 'self' 'nonce-abc123'"
		);
		expect(withNonce.headers.get('content-security-policy')).toContain("object-src 'none'");
	});

	it('membatasi halaman QA ke komputer lokal', () => {
		const visit = (host: string) =>
			qa({ url: new URL('https://' + host + '/qa') } as Parameters<typeof qa>[0]);
		expect(visit('localhost')).toBeUndefined();
		expect(visit('127.0.0.1')).toBeUndefined();
		expect(() => visit('localhost.example.org')).toThrow(expect.objectContaining({ status: 404 }));
	});

	it.each(['juanda', 'kutilang', 'merah-delima'])(
		'memakai outlet URL %s untuk harga awal',
		async (outlet) => {
			vi.mocked(displayMenu).mockClear();
			const event = {
				url: new URL('https://example.org/menu?outlet=' + outlet),
				isDataRequest: false
			};
			expect(await menu(event as Parameters<typeof menu>[0])).toEqual({ outlet, live: null });
			expect(displayMenu).toHaveBeenCalledWith(undefined, outlet);
			await menu({ ...event, isDataRequest: true } as Parameters<typeof menu>[0]);
			expect(displayMenu).toHaveBeenCalledTimes(1);
		}
	);

	it('membatasi data pesanan publik dan mencegah cache', async () => {
		const DB = d1();
		const result = await mk(DB, Date.now());
		if (!result.ok) throw new Error(result.error);
		const lookup = (id: string) =>
			status({ params: { id }, platform: { env: { DB } } } as unknown as Parameters<
				typeof status
			>[0]);
		expect((await lookup('kode-salah')).status).toBe(404);
		const response = await lookup(result.id);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		const body = await response.json();
		expect(body).toMatchObject({ id: result.id, outletId: 'juanda' });
		for (const field of [
			'name',
			'contact',
			'whatsapp',
			'note',
			'customer_name',
			'customer_whatsapp'
		]) {
			expect(body).not.toHaveProperty(field);
		}
	});
});
