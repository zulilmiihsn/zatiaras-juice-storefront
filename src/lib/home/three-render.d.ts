declare module 'three' {
	export class Material {
		transparent: boolean;
		opacity: number;
		envMap?: Texture | null;
		envMapIntensity?: number;
		envMapRotation?: Euler;
		needsUpdate: boolean;
		customProgramCacheKey?: () => string;
		onBeforeCompile?: (shader: WebGLProgramParameters) => void;
		dispose(): void;
	}

	export interface MaterialParams {
		color?: number | string | Color;
		map?: Texture | null;
		bumpMap?: Texture | null;
		bumpScale?: number;
		roughness?: number;
		metalness?: number;
		vertexColors?: boolean;
		clearcoat?: number;
		clearcoatRoughness?: number;
		specularIntensity?: number;
		sheen?: number;
		sheenRoughness?: number;
		sheenColor?: Color;
		ior?: number;
		emissive?: number | string | Color;
		emissiveIntensity?: number;
		envMapIntensity?: number;
		transparent?: boolean;
		opacity?: number;
		alphaTest?: number;
		depthWrite?: boolean;
		side?: number;
		premultipliedAlpha?: boolean;
		polygonOffset?: boolean;
		polygonOffsetFactor?: number;
		polygonOffsetUnits?: number;
		blending?: number;
		blendEquation?: number;
		blendSrc?: number;
		blendDst?: number;
		blendSrcAlpha?: number;
		blendDstAlpha?: number;
	}

	export class MeshBasicMaterial extends Material {
		constructor(parameters?: MaterialParams);
	}

	export class MeshStandardMaterial extends Material {
		color: Color;
		constructor(parameters?: MaterialParams);
	}

	export class MeshPhysicalMaterial extends MeshStandardMaterial {
		emissive: Color;
		emissiveIntensity: number;
		constructor(parameters?: MaterialParams);
	}

	export class ShadowMaterial extends Material {
		constructor(parameters?: MaterialParams);
	}

	export class Object3D {
		name: string;
		visible: boolean;
		position: Vector3;
		rotation: Euler;
		quaternion: Quaternion;
		scale: Vector3 & { setScalar(s: number): void };
		parent: Object3D | null;
		renderOrder: number;
		castShadow: boolean;
		receiveShadow: boolean;
		frustumCulled: boolean;
		readonly isMesh?: boolean;
		add(...objects: Object3D[]): this;
		remove(...objects: Object3D[]): this;
		lookAt(x: number, y: number, z: number): void;
		traverse(callback: (object: Object3D) => void): void;
		updateMatrixWorld(force?: boolean): void;
	}

	export class Group extends Object3D {}

	export class Mesh extends Object3D {
		declare readonly isMesh: true;
		geometry: BufferGeometry;
		material: Material;
		constructor(geometry?: BufferGeometry, material?: Material);
	}

	export class Scene extends Object3D {
		environment: Texture | null;
		environmentIntensity: number;
	}

	export class PerspectiveCamera extends Object3D {
		aspect: number;
		near: number;
		far: number;
		constructor(fov?: number, aspect?: number, near?: number, far?: number);
		updateProjectionMatrix(): void;
	}

	export class HemisphereLight extends Object3D {
		constructor(skyColor?: number, groundColor?: number, intensity?: number);
	}

	export class DirectionalLight extends Object3D {
		target: Object3D;
		shadow: {
			mapSize: { set(x: number, y: number): void };
			radius: number;
			bias: number;
			normalBias: number;
			camera: {
				left: number;
				right: number;
				top: number;
				bottom: number;
				near: number;
				far: number;
				updateProjectionMatrix(): void;
			};
		};
		constructor(color?: number, intensity?: number);
	}

	export class Box3 {
		min: Vector3;
		max: Vector3;
		setFromObject(object: Object3D): this;
	}

	export interface WebGLRenderTarget {
		texture: Texture;
		dispose(): void;
	}

	export class PMREMGenerator {
		constructor(renderer: WebGLRenderer);
		fromEquirectangular(equirectangular: Texture): WebGLRenderTarget;
		fromScene(scene: Scene, sigma?: number): WebGLRenderTarget;
		dispose(): void;
	}

	export interface WebGLRendererParameters {
		canvas?: HTMLCanvasElement | OffscreenCanvas;
		antialias?: boolean;
		alpha?: boolean;
		powerPreference?: 'default' | 'high-performance' | 'low-power';
	}

	export class WebGLRenderer {
		capabilities: { getMaxAnisotropy(): number };
		toneMapping: number;
		toneMappingExposure: number;
		shadowMap: {
			enabled: boolean;
			autoUpdate: boolean;
			needsUpdate: boolean;
			type: number;
		};
		constructor(parameters?: WebGLRendererParameters);
		setPixelRatio(value: number): void;
		setClearColor(color: number, alpha?: number): void;
		setSize(width: number, height: number, updateStyle?: boolean): void;
		setScissorTest(enable: boolean): void;
		setScissor(x: number, y: number, width: number, height: number): void;
		clear(): void;
		render(scene: Object3D, camera: PerspectiveCamera): void;
		debug: { checkShaderErrors: boolean };
		compileAsync(target: Object3D, camera: PerspectiveCamera, scene?: Scene): Promise<unknown>;
		dispose(): void;
		forceContextLoss(): void;
	}
}

declare module 'three/addons/loaders/RGBELoader.js' {
	export class RGBELoader {
		parse(buffer: ArrayBuffer): import('$lib/home/types').StudioPixels;
	}
}

declare module 'three/addons/loaders/GLTFLoader.js' {
	export class GLTFLoader {
		parse(
			data: ArrayBuffer,
			path: string,
			onLoad: (gltf: { scene: import('three').Group }) => void,
			onError?: (error: unknown) => void
		): void;
	}
}
