import { describe, expect, it } from 'vitest';
import {
	issueKioskSession,
	KIOSK_LINK_TTL_MS,
	kioskMenuProof,
	kioskSecret,
	readKioskSession
} from './kiosk-session';

const secret = 'kiosk-session-fixture-only-for-local-tests';

describe('kiosk-session', () => {
	it('resolves the production kiosk secret and keeps the local fallback scoped', () => {
		const local = new URL('http://127.0.0.1:5173');
		const staging = new URL('https://zatiarasjuice-staging.zulilmiihsn.workers.dev');
		const prod = new URL('https://zatiarasjuice.com');
		const longToken = 'a'.repeat(32);

		expect(kioskSecret({ STAGING_QRIS_SIM: '1', KIOSK_SESSION_SECRET: secret }, staging)).toBe(
			secret
		);
		expect(kioskSecret({ STAGING_QRIS_SIM: '1', POS_API_TOKEN: longToken }, local)).toBe(longToken);
		expect(kioskSecret({ STAGING_QRIS_SIM: '1', POS_API_TOKEN: longToken }, staging)).toBeNull();
		expect(
			kioskSecret({ STAGING_QRIS_SIM: '1', KIOSK_SESSION_SECRET: 'too-short' }, local)
		).toBeNull();
		expect(kioskSecret({ KIOSK_SESSION_SECRET: secret }, prod)).toBe(secret);
		expect(kioskSecret({ STAGING_QRIS_SIM: '1' }, prod)).toBeNull();
		expect(kioskSecret({ KIOSK_SESSION_SECRET: secret }, local)).toBe(secret);
	});

	it('signs, verifies, and enforces outlet, id, tampering, and menuProof expiry', async () => {
		const issuedAt = Date.parse('2026-11-16T11:00:00+08:00');
		const closing = Date.parse('2026-11-16T23:00:00+08:00');
		const { id, expiresAt, token } = await issueKioskSession(secret, 'juanda', true, issuedAt);

		expect(expiresAt).toBe(issuedAt + KIOSK_LINK_TTL_MS);

		const withoutProof = await readKioskSession(secret, token, 'juanda', id);
		expect(withoutProof).toEqual({
			id,
			linkExpiresAt: expiresAt,
			checkoutUntil: expiresAt,
			tablet: true,
			key: 'kiosk:' + id
		});

		const proof = await kioskMenuProof(secret, token);
		const withProof = await readKioskSession(secret, token, 'juanda', id, proof);
		expect(withProof).toEqual({
			id,
			linkExpiresAt: expiresAt,
			checkoutUntil: closing,
			tablet: true,
			key: 'kiosk:' + id
		});

		expect(await readKioskSession(secret, token, 'kutilang', id, proof)).toBeNull();
		expect(await readKioskSession(secret, token, 'juanda', 'other-id', proof)).toBeNull();
		expect(await readKioskSession(secret, undefined, 'juanda', id)).toBeNull();
		expect(await readKioskSession(secret, `${token}.extra`, 'juanda', id)).toBeNull();
		expect(await readKioskSession(secret, token + 'x', 'juanda', id)).toBeNull();
		expect(
			await readKioskSession(secret, token.replace('.tablet.', '.phone.'), 'juanda', id)
		).toBeNull();
		expect(await readKioskSession('wrong-secret'.padEnd(32, 'x'), token, 'juanda', id)).toBeNull();

		const badProof = await readKioskSession(secret, token, 'juanda', id, 'forged-proof');
		expect(badProof?.checkoutUntil).toBe(expiresAt);
	});

	it('clamps linkExpiresAt to outlet closing time when issued right before closing', async () => {
		const nearClose = Date.parse('2026-11-16T22:58:00+08:00');
		const closing = Date.parse('2026-11-16T23:00:00+08:00');
		const { id, token } = await issueKioskSession(secret, 'juanda', false, nearClose);
		const proof = await kioskMenuProof(secret, token);

		const read = await readKioskSession(secret, token, 'juanda', id, proof);
		expect(read).toMatchObject({
			linkExpiresAt: closing,
			checkoutUntil: closing,
			tablet: false
		});
	});
});
