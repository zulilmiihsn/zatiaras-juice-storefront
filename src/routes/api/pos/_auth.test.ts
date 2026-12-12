import { describe, expect, it } from 'vitest';
import type { ServerEnv } from '$lib/server/staff-session';
import { posAuthorized } from './_auth';

const TOKEN = 'a'.repeat(64);
const req = (auth?: string) =>
	new Request('https://x/api/pos/orders', auth ? { headers: { authorization: auth } } : {});
const env = (token?: string) => ({ POS_API_TOKEN: token }) as unknown as ServerEnv;

describe('posAuthorized', () => {
	it('menerima token yang cocok', () => {
		expect(posAuthorized(req(`Bearer ${TOKEN}`), env(TOKEN))).toBe(true);
	});
	it('menerima secret yang membawa CR/LF dari shell', () => {
		expect(posAuthorized(req(`Bearer ${TOKEN}`), env(`${TOKEN}\r\n`))).toBe(true);
	});
	it('menolak token salah, tanpa header, atau secret kosong/pendek', () => {
		expect(posAuthorized(req(`Bearer ${'b'.repeat(64)}`), env(TOKEN))).toBe(false);
		expect(posAuthorized(req(), env(TOKEN))).toBe(false);
		expect(posAuthorized(req(`Bearer ${TOKEN}`), env(undefined))).toBe(false);
		expect(posAuthorized(req('Bearer short'), env('short   \n'))).toBe(false);
	});
});
