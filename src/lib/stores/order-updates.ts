// Pesan WebSocket hanya meng-invalidate tampilan saat ini. Ambil pesanan otoritatif setelah
// subscribe juga, untuk menangkap perubahan antara halaman dibuka dan koneksi tersambung.
type ReadStatus = boolean | 'reconcile' | 'manual';
export function watchOrder(id: string, read: (signal: AbortSignal) => Promise<ReadStatus>) {
	return watchUpdates('/api/orders/' + encodeURIComponent(id) + '/events', read, 4000);
}

export function watchMenu(outlet: string, read: () => Promise<void>) {
	return watchUpdates(
		'/api/menu/' + encodeURIComponent(outlet) + '/events',
		async () => {
			await read();
			return false;
		},
		15000
	);
}

function watchUpdates(
	path: string,
	read: (signal: AbortSignal) => Promise<ReadStatus>,
	pollMs: number
) {
	let socket: WebSocket | undefined;
	let retry: ReturnType<typeof setTimeout> | undefined;
	let backoff = 1000;
	let pending: Promise<void> | undefined;
	let dirty = false;
	let status: ReadStatus = false;
	const lifetime = new AbortController();
	const { signal } = lifetime;
	const poll = window.setInterval(() => {
		if (document.visibilityState !== 'visible' || !navigator.onLine) return;
		if (status === 'manual') return;
		if (
			(status !== 'reconcile' && socket?.readyState !== WebSocket.OPEN) ||
			Date.now() - lastRead >= 30000
		)
			void refresh();
	}, pollMs);
	let lastRead = 0;

	async function drain() {
		do {
			dirty = false;
			status = await read(signal);
			lastRead = Date.now();
			if (status === true) close();
			else if (status === 'manual') {
				socket?.close();
				socket = undefined;
			}
		} while (dirty && !signal.aborted);
	}

	function refresh() {
		if (signal.aborted) return Promise.resolve();
		if (pending) {
			dirty = true;
			return pending;
		}
		pending = drain().finally(() => (pending = undefined));
		return pending;
	}

	function reconnect() {
		if (signal.aborted || retry !== undefined || !navigator.onLine) return;
		retry = setTimeout(() => {
			retry = undefined;
			connect();
		}, backoff);
		backoff = Math.min(backoff * 2, 30000);
	}

	function connect() {
		if (
			signal.aborted ||
			status === 'manual' ||
			socket ||
			!navigator.onLine ||
			!('WebSocket' in window)
		)
			return;
		const url = new URL(path, location.origin);
		url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
		try {
			const connection = new WebSocket(url);
			socket = connection;
			connection.onopen = () => {
				backoff = 1000;
				void refresh();
			};
			connection.onmessage = (event) => {
				if (event.data === 'changed') void refresh();
			};
			connection.onclose = () => {
				if (connection !== socket) return;
				socket = undefined;
				reconnect();
			};
		} catch {
			reconnect();
		}
	}

	function resume() {
		if (document.visibilityState !== 'visible') return;
		void refresh();
		connect();
	}

	function close() {
		lifetime.abort();
		window.clearInterval(poll);
		clearTimeout(retry);
		socket?.close();
		socket = undefined;
	}

	window.addEventListener('focus', resume, { signal });
	window.addEventListener('online', resume, { signal });
	window.addEventListener('pageshow', resume, { signal });
	document.addEventListener('visibilitychange', resume, { signal });
	void refresh();
	connect();
	return { refresh, close };
}
