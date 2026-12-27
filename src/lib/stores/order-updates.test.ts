import { afterEach, expect, it, vi } from 'vitest';
import { watchMenu, watchOrder } from './order-updates';

class TestSocket {
	static OPEN = 1;
	static sockets: TestSocket[] = [];
	readyState = 1;
	onopen?: () => void;
	onmessage?: (event: { data: string }) => void;
	onclose?: () => void;
	close = vi.fn();
	constructor(readonly url: URL) {
		TestSocket.sockets.push(this);
	}
}

function setup() {
	vi.useFakeTimers();
	TestSocket.sockets = [];
	vi.stubGlobal('WebSocket', TestSocket);
	vi.stubGlobal(
		'window',
		Object.assign(new EventTarget(), { setInterval, clearInterval, WebSocket: TestSocket })
	);
	vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible' }));
	vi.stubGlobal('navigator', { onLine: true });
	vi.stubGlobal('location', new URL('https://store.test'));
}

it('menu hanya membaca outlet aktif, berhenti saat pindah dan pulih tanpa socket', async () => {
	setup();
	const read = vi.fn(async () => {});
	const watcher = watchMenu('merah-delima', read);
	const socket = TestSocket.sockets[0];
	expect(socket.url.pathname).toBe('/api/menu/merah-delima/events');
	await vi.advanceTimersByTimeAsync(0);
	socket.onmessage?.({ data: 'changed' });
	await vi.advanceTimersByTimeAsync(0);
	expect(read).toHaveBeenCalledTimes(2);
	vi.stubGlobal(
		'WebSocket',
		class extends TestSocket {
			readyState = 0;
		}
	);
	socket.onclose?.();
	await vi.advanceTimersByTimeAsync(15000);
	expect(read.mock.calls.length).toBeGreaterThan(2);
	watcher.close();
	const calls = read.mock.calls.length;
	window.dispatchEvent(new Event('focus'));
	await vi.advanceTimersByTimeAsync(60000);
	expect(read).toHaveBeenCalledTimes(calls);
});

afterEach(() => {
	vi.unstubAllGlobals();
	vi.useRealTimers();
});

it('checks for late receipts without a socket, then resumes normal updates', async () => {
	setup();
	Reflect.deleteProperty(window, 'WebSocket');
	const read = vi
		.fn<() => Promise<boolean | 'reconcile' | 'manual'>>()
		.mockResolvedValueOnce('reconcile')
		.mockResolvedValueOnce('manual')
		.mockResolvedValue(false);
	const watcher = watchOrder('ZT-ABC234', read);
	await vi.advanceTimersByTimeAsync(28000);
	expect(read).toHaveBeenCalledTimes(1);
	await vi.advanceTimersByTimeAsync(64000);
	expect(read).toHaveBeenCalledTimes(2);
	await watcher.refresh();
	await vi.advanceTimersByTimeAsync(4000);
	expect(read).toHaveBeenCalledTimes(4);
	watcher.close();
});

it('coalesces pushes during a read and closes subscriptions on a final status', async () => {
	setup();
	let resolveFirst!: (terminal: boolean) => void;
	const first = new Promise<boolean>((resolve) => {
		resolveFirst = resolve;
	});
	const read = vi.fn(async () => true).mockReturnValueOnce(first);
	const watcher = watchOrder('ZT-ABC234', read);
	const socket = TestSocket.sockets[0];
	expect(socket.url.href).toBe('wss://store.test/api/orders/ZT-ABC234/events');
	socket.onopen?.();
	socket.onmessage?.({ data: 'changed' });
	socket.onmessage?.({ data: 'changed' });
	expect(read).toHaveBeenCalledTimes(1);
	resolveFirst(false);
	await vi.advanceTimersByTimeAsync(0);
	expect(read).toHaveBeenCalledTimes(2);
	expect(socket.close).toHaveBeenCalledTimes(1);
	window.dispatchEvent(new Event('focus'));
	await vi.advanceTimersByTimeAsync(40000);
	expect(read).toHaveBeenCalledTimes(2);
	watcher.close();
});

it('reads again on reconnect and focus, then stops all activity after navigation', async () => {
	setup();
	const read = vi.fn(async () => false);
	const watcher = watchOrder('ZT-ABC234', read);
	await vi.advanceTimersByTimeAsync(0);
	TestSocket.sockets[0].onclose?.();
	await vi.advanceTimersByTimeAsync(1000);
	expect(TestSocket.sockets).toHaveLength(2);
	TestSocket.sockets[1].onopen?.();
	await vi.advanceTimersByTimeAsync(0);
	window.dispatchEvent(new Event('focus'));
	await vi.advanceTimersByTimeAsync(0);
	expect(read).toHaveBeenCalledTimes(3);
	watcher.close();
	window.dispatchEvent(new Event('online'));
	await vi.advanceTimersByTimeAsync(40000);
	expect(read).toHaveBeenCalledTimes(3);
});
