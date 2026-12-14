import { describe, expect, it } from 'vitest';
import type { ServerEnv } from '$lib/server/staff-session';
import { posAuthorized } from './_auth';
import { POST as menuChanged } from './menu/+server';

const TOKEN = 'a'.repeat(64);
const req = (auth?: string) =>
	new Request('https://x/api/pos/orders', auth ? { headers: { authorization: auth } } : {});
const env = (token?: string) => ({ POS_API_TOKEN: token }) as unknown as ServerEnv;

it('hanya POS terautentikasi bisa memberi sinyal pada ruang menu outlet yang valid', async () => {
	const rooms: string[] = [];
	const notify = (outlet: string, auth?: string) =>
		menuChanged({
			request: req(auth),
			url: new URL('https://x/api/pos/menu?outlet=' + outlet),
			platform: {
				env: {
					...env(TOKEN),
					ORDER_EVENTS: {
						getByName(name: string) {
							rooms.push(name);
							return { fetch: async () => new Response(null, { status: 204 }) };
						}
					}
				}
			}
		} as unknown as Parameters<typeof menuChanged>[0]);
	expect((await notify('juanda')).status).toBe(401);
	expect((await notify('ZT-ABC234', 'Bearer ' + TOKEN)).status).toBe(400);
	expect((await notify('kutilang', 'Bearer ' + TOKEN)).status).toBe(204);
	expect(rooms).toEqual(['menu:kutilang']);
});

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
