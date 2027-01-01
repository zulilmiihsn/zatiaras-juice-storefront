import type {
	Color,
	DirectionalLight,
	Group,
	Mesh,
	MeshPhysicalMaterial,
	MeshStandardMaterial,
	PerspectiveCamera,
	Scene,
	WebGLRenderer
} from 'three';
import type { JuiceUniforms, Shim, TopWant, ZJState } from '../types.ts';

export interface CupFit {
	h: number;
	cy: number;
}

export interface CupWant {
	x: number;
	y: number;
	h: number;
	r: number;
	o: number;
}

export interface ScissorRect {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

export interface CupAnimatorCtx {
	shim: Shim;
	ZJ: ZJState;
	canvas: HTMLCanvasElement | OffscreenCanvas;
	renderer: WebGLRenderer;
	scene: Scene;
	cam: PerspectiveCamera;
	pivot: Group;
	tilt: Group;
	spin: Group;
	sun: DirectionalLight;
	juiceMat: MeshPhysicalMaterial;
	juiceU: JuiceUniforms;
	kocokTop: Group;
	babyTop: Group;
	target: Color;
	getTopWant: () => TopWant;
	getFit: () => CupFit;
	isReady: () => boolean;
	ensureFlavorAssets: (k: string, fromIdle?: boolean) => void;
	hidden: () => boolean;
	reduce: boolean;
	showPhoto: () => void;
}

export interface LoadCupModelCtx {
	MODEL_BUF: ArrayBuffer;
	shim: Shim;
	ZJ: ZJState;
	renderer: WebGLRenderer;
	scene: Scene;
	cam: PerspectiveCamera;
	tilt: Group;
	model: Group;
	floor: Mesh;
	shadow: Mesh;
	toppings: Group;
	juiceMat: MeshPhysicalMaterial;
	redMat: MeshPhysicalMaterial;
	logoMat: MeshStandardMaterial;
	logoLoaded: Promise<void>;
	fit: CupFit;
	onReady: () => void;
	canvas: HTMLCanvasElement | OffscreenCanvas;
}
