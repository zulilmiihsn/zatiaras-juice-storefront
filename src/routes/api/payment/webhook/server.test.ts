import { describe, expect, it } from 'vitest';
import { POST } from './+server';

describe('payment webhook without a provider', () => {
	it('does not accept an unverified payment', async () => {
		const response = await POST({} as Parameters<typeof POST>[0]);
		expect(response.status).toBe(503);
		expect(await response.json()).toEqual({
			result: 'rejected',
			why: 'payment_provider_not_configured'
		});
	});
});

describe('payment webhook body limit', () => {
	it('rejects an oversized body even without content-length', async () => {
		const platform = {
			env: {
				DB: {},
				MIDTRANS_ENVIRONMENT: 'sandbox',
				MIDTRANS_SERVER_KEY: 'SB-fixture-only',
				MIDTRANS_MERCHANT_ID: 'merchant-test'
			}
		};
		const request = new Request('http://localhost/api/payment/webhook', {
			method: 'POST',
			body: JSON.stringify({ pad: 'x'.repeat(16_400) })
		});
		expect(request.headers.get('content-length')).toBeNull();
		const response = await POST({ platform, request } as unknown as Parameters<typeof POST>[0]);
		expect(response.status).toBe(413);
	});
});
