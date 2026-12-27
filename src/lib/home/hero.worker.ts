import { createHomeAssets } from './graphics.ts';
import startCup3d from './cup3d.ts';
import startSplash from './splash.ts';
import type { Shim, SplashPalette, ZJState } from './types.ts';

interface PlaceMessage {
	x: number;
	y: number;
	h: number;
	r: number;
	o: number;
	scrollY: number;
	wipe: boolean;
}

type WorkerInMessage =
	| { type: 'init'; data: Partial<ZJState> }
	| { type: 'place'; data: PlaceMessage }
	| { type: 'flavor'; data: [string, boolean | undefined, boolean | undefined] }
	| { type: 'resize'; data: Partial<ZJState> }
	| { type: 'visibility'; data: boolean }
	| { type: 'pointerdown' | 'pointermove' | 'pointerup'; data: number | undefined }
	| { type: 'splash'; data: OffscreenCanvas }
	| { type: 'clearStudio'; data?: undefined }
	| { type: 'run'; data: SplashPalette }
	| { type: 'cancel'; data?: undefined };

interface WorkerGlobal {
	addEventListener: EventTarget['addEventListener'];
	dispatchEvent: EventTarget['dispatchEvent'];
	setTimeout: typeof window.setTimeout;
	requestAnimationFrame?: (fn: FrameRequestCallback) => number;
	createImageBitmap?: typeof createImageBitmap;
	OffscreenCanvas?: typeof OffscreenCanvas;
	WebGL2RenderingContext?: typeof WebGL2RenderingContext;
	postMessage(message: { type: string }): void;
	onmessage: ((ev: MessageEvent<WorkerInMessage>) => void) | null;
}

const worker = self as unknown as WorkerGlobal;
const state: ZJState = { reduce: false, flavor: 'alpukat', listeners: [], still: null };
const send = (type: string) => worker.postMessage({ type });
const assets = createHomeAssets(new AbortController().signal);
// Halaman mematikan worker saat navigasi, termasuk semua listener, timer, dan resource GPU.
const host: Shim = {
	state,
	addEventListener: worker.addEventListener.bind(worker),
	docAdd: worker.addEventListener.bind(worker),
	setTimeout: worker.setTimeout.bind(worker),
	requestAnimationFrame: (fn: FrameRequestCallback) => worker.requestAnimationFrame?.(fn) ?? 0,
	onDestroy() {},
	onPaint: () => send('painted'),
	onSplashEnd: () => send('finished'),
	onContextLost: () => send('lost')
};
worker.onmessage = ({ data: msg }) => {
	switch (msg.type) {
		case 'init':
			Object.assign(state, msg.data, { scrollY: 0, onCupReady: () => send('ready') });
			startCup3d(host, assets).catch(() => send('failed'));
			if (state.reduce) assets.clearStudio();
			break;
		case 'place':
			if (state.scrollY !== msg.data.scrollY) worker.dispatchEvent(new Event('scroll'));
			state.scrollY = msg.data.scrollY;
			state.wipe = msg.data.wipe ? { n: '', e: 0, A: 0, vh: 0, nt: 0 } : null;
			state.cup3d?.place(msg.data.x, msg.data.y, msg.data.h, msg.data.r, msg.data.o);
			break;
		case 'flavor':
			state.cup3d?.flavor(...msg.data);
			break;
		case 'resize':
			Object.assign(state, msg.data);
			worker.dispatchEvent(new Event('resize'));
			break;
		case 'visibility':
			state.hidden = msg.data;
			worker.dispatchEvent(new Event('visibilitychange'));
			break;
		case 'pointerdown':
		case 'pointermove':
		case 'pointerup':
			worker.dispatchEvent(Object.assign(new Event(msg.type), { clientX: msg.data }));
			break;
		case 'splash':
			state.splashCanvas = msg.data;
			startSplash(host, assets)
				.then(() => send('splashReady'))
				.catch(() => {})
				.finally(assets.clearStudio);
			break;
		case 'clearStudio':
			assets.clearStudio();
			break;
		case 'run':
			state.splash?.run(msg.data, () => send('covered'));
			break;
		case 'cancel':
			state.splash?.cancel();
			break;
	}
};
const supported =
	typeof worker.requestAnimationFrame === 'function' &&
	typeof worker.createImageBitmap === 'function' &&
	typeof worker.OffscreenCanvas === 'function' &&
	typeof worker.WebGL2RenderingContext === 'function';
send(supported ? 'supported' : 'failed');
