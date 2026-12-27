import type Lenis from 'lenis';
import type {
	DataTexture,
	Material,
	PerspectiveCamera,
	Scene,
	WebGLRenderTarget,
	WebGLRenderer
} from 'three';

export interface FlavorDef {
	n: string;
	c: string;
	t: string;
	disc: string;
	tint: string;
	cup: string;
}

export interface HeroSlide {
	n: string;
	k: string;
}

export interface HomeData {
	F: Record<string, FlavorDef>;
	hero: HeroSlide[];
	slugs: Record<string, string>;
}

export interface SplashPalette {
	base: string;
	deep: string;
}

export interface SplashHandle {
	readonly busy: boolean;
	run(pal: SplashPalette, onCovered?: () => void): boolean;
	cancel(): void;
}

export interface Cup3dHandle {
	ready: boolean;
	place(x: number, y: number, h: number, r: number, o: number): void;
	sync?(now: number): void;
	flavor(k: string, now?: boolean, soft?: boolean): void;
}

export interface WipeState {
	n: string;
	e: number;
	A: number;
	vh: number;
	nt: number;
}

export interface ZJState {
	reduce: boolean;
	flavor: string;
	listeners: Array<(k: string) => void>;
	light?: boolean;
	still: string | null;
	lenis?: Lenis;
	wakeScroll?: (ev?: { deltaY?: number }) => void;
	syncWipe?: () => void;
	syncScenes?: (now: number) => void;
	wakeScenes?: () => void;
	syncCup?: (now: number) => void;
	wakeCup?: () => void;
	syncOrder?: () => void;
	showCupPhoto?: (k: string) => void;
	syncHeroCup?: (now?: boolean) => void;
	onCupReady?: () => void;
	cup3d?: Cup3dHandle;
	splash?: SplashHandle;
	heroHeight?: number;
	heroWidth?: number;
	width?: number;
	height?: number;
	pixelRatio?: number;
	scrollY?: number;
	hidden?: boolean;
	canvas?: HTMLCanvasElement | OffscreenCanvas;
	splashCanvas?: HTMLCanvasElement | OffscreenCanvas;
	wipe?: WipeState | null;
	wipeActive?: boolean;
	nativeWipeActive?: boolean;
	native?: boolean;
	passed?: Record<string, boolean>;
	wipeSentinels?: Record<string, number>;
	FLOW?: number[];
}

export type TimerId = number;

export interface Shim {
	root?: HTMLElement;
	state?: ZJState;
	readonly dead?: boolean;
	IntersectionObserver?: typeof window.IntersectionObserver;
	addEventListener: Window['addEventListener'] | EventTarget['addEventListener'];
	docAdd: Document['addEventListener'] | EventTarget['addEventListener'];
	requestAnimationFrame(f: FrameRequestCallback): number;
	setTimeout(f: () => void, ms: number): TimerId;
	setInterval?: (f: () => void, ms: number) => TimerId;
	onDestroy(fn: () => void): void;
	onPaint?: () => void;
	onSplashEnd?: () => void;
	onContextLost?: () => void;
	destroy?(): void;
}

export interface PageShim extends Shim {
	root: HTMLElement;
	readonly dead: boolean;
	IntersectionObserver: typeof window.IntersectionObserver;
	setInterval(f: () => void, ms: number): TimerId;
	destroy(): void;
}

export interface StudioPixels {
	data: Float32Array | Uint16Array | Uint8Array;
	width: number;
	height: number;
	type: number;
}

export interface HomeAssets {
	loadCup(): Promise<ArrayBuffer>;
	loadStudio(): Promise<StudioPixels>;
	makeEnvironment(renderer: WebGLRenderer, pixels: StudioPixels): WebGLRenderTarget;
	clearStudio(): void;
}

export interface NetworkConnection {
	saveData?: boolean;
	effectiveType?: string;
}

export interface NetworkNavigator extends Navigator {
	connection?: NetworkConnection;
	deviceMemory?: number;
}

export interface TopWant {
	milo: number;
	whip: number;
	jeruk: number;
	semangka: number;
	stroberi: number;
	alpukat: number;
	mangga: number;
	naga: number;
}

export type TopKey = keyof TopWant;

export interface JuiceUniforms {
	[key: string]: { value: number | DataTexture };
	uTime: { value: number };
	uSlosh: { value: number };
	uHeavySlosh: { value: number };
	uAvoSlosh: { value: number };
	uYT: { value: number };
	uY0: { value: number };
	uR: { value: number };
	uMilo: { value: number };
	uWhip: { value: number };
	uJeruk: { value: number };
	uSemangka: { value: number };
	uStroberi: { value: number };
	uAlpukat: { value: number };
	uMangga: { value: number };
	uNaga: { value: number };
	uPulp: { value: DataTexture };
	uKocokTex: { value: DataTexture };
	uBabyTex: { value: DataTexture };
	uJerukTex: { value: DataTexture };
	uSemangkaTex: { value: DataTexture };
	uStroberiTex: { value: DataTexture };
	uAlpukatTex: { value: DataTexture };
	uManggaTex: { value: DataTexture };
	uNagaTex: { value: DataTexture };
}

export type TexUniformKey =
	| 'uKocokTex'
	| 'uBabyTex'
	| 'uJerukTex'
	| 'uSemangkaTex'
	| 'uStroberiTex'
	| 'uAlpukatTex'
	| 'uManggaTex'
	| 'uNagaTex';

export type TopUniformKey =
	'uMilo' | 'uWhip' | 'uJeruk' | 'uSemangka' | 'uStroberi' | 'uAlpukat' | 'uMangga' | 'uNaga';

export type EnvTarget = [Material, number];

export interface FlavorAssetsCtx {
	shim: Shim;
	renderer: WebGLRenderer;
	scene: Scene;
	cam: PerspectiveCamera;
	photoStudio: WebGLRenderTarget;
	juiceU: JuiceUniforms;
	kocokTop: import('three').Group;
	babyTop: import('three').Group;
	getTopWant: () => TopWant;
	isReady: () => boolean;
}

export interface SlotDef {
	el: HTMLElement;
	sec: string;
	tilt: number;
	show: number;
	jump: boolean;
}

export interface StaticSlot {
	sec: string;
	tilt: number;
	show: number;
	jump: boolean;
	stickyHero: boolean;
	stickyMenu: boolean;
	inSecTop: number;
	absTop: number;
	absBottom: number;
	cx: number;
	absCy: number;
	h: number;
}

export interface StaticGeom {
	heroH: number;
	heroAbsTop: number;
	menuH: number;
	menuAbsTop: number;
	proofAbsTop: number;
	snBySec: Record<string, number>;
	slots: StaticSlot[];
	menuAbsBottom: number;
	thickAbsTop: number;
}

export interface DynamicSlot {
	sec: string;
	tilt: number;
	show: number;
	jump: boolean;
	top: number;
	bottom: number;
	cx: number;
	cy: number;
	vcy: number;
	h: number;
}

export interface DynamicGeom {
	pastMenu?: boolean;
	slots?: DynamicSlot[];
	thickTop?: number;
	proofTop?: number;
	heroH?: number;
	menuRem?: number;
}

declare global {
	interface Window {
		ZJ: ZJState;
	}
}
