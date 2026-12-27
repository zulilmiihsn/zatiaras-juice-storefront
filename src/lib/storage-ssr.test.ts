import { describe, expect, it } from 'vitest';
import { listGroups } from './group/logic';
import { readRememberedOutlet, rememberOutlet } from './location/suggest';
import { listOrders, saveOrder } from './stores/orders';
import { listFeedback, saveFeedback } from './support';

describe('browser storage during SSR', () => {
	it('never reads the Node localStorage getter, even when the global exists', () => {
		const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
		Object.defineProperty(globalThis, 'localStorage', {
			configurable: true,
			get() {
				throw new Error('SSR must not access Node localStorage');
			}
		});

		try {
			expect(listGroups()).toEqual([]);
			expect(readRememberedOutlet()).toEqual({});
			expect(() => rememberOutlet('juanda')).not.toThrow();
			expect(listOrders()).toEqual([]);
			expect(() => saveOrder({} as Parameters<typeof saveOrder>[0])).not.toThrow();
			expect(listFeedback()).toEqual([]);
			expect(() => saveFeedback({} as Parameters<typeof saveFeedback>[0])).not.toThrow();
		} finally {
			if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
			else Reflect.deleteProperty(globalThis, 'localStorage');
		}
	});
});
