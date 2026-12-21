declare module 'three' {
	export const RGBAFormat: number;
	export const LinearSRGBColorSpace: string;
	export const SRGBColorSpace: string;
	export const LinearFilter: number;
	export const LinearMipmapLinearFilter: number;
	export const EquirectangularReflectionMapping: number;
	export const RepeatWrapping: number;
	export const ClampToEdgeWrapping: number;
	export const NeutralToneMapping: number;
	export const PCFShadowMap: number;
	export const BackSide: number;
	export const FrontSide: number;
	export const DoubleSide: number;
	export const CustomBlending: number;
	export const AddEquation: number;
	export const OneFactor: number;
	export const OneMinusSrcAlphaFactor: number;

	export interface ShaderUniform {
		value: unknown;
	}

	export interface WebGLProgramParameters {
		uniforms: Record<string, ShaderUniform>;
		vertexShader: string;
		fragmentShader: string;
	}

	export class MathUtils {
		static degToRad(degrees: number): number;
	}

	export class Vector2 {
		x: number;
		y: number;
		constructor(x?: number, y?: number);
		normalize(): this;
	}

	export class Vector3 {
		x: number;
		y: number;
		z: number;
		constructor(x?: number, y?: number, z?: number);
		set(x: number, y: number, z: number): this;
		copy(v: Vector3): this;
		applyQuaternion(q: Quaternion): this;
	}

	export class Euler {
		x: number;
		y: number;
		z: number;
		constructor(x?: number, y?: number, z?: number);
		set(x: number, y: number, z: number): this;
		copy(e: Euler): this;
	}

	export class Quaternion {
		setFromEuler(euler: Euler): this;
		copy(q: Quaternion): this;
	}

	export class Color {
		r: number;
		g: number;
		b: number;
		constructor(color?: string | number);
		constructor(r: number, g: number, b: number);
		set(color: string | number): this;
		copy(c: Color): this;
		lerp(c: Color, alpha: number): this;
		lerpColors(c1: Color, c2: Color, alpha: number): this;
	}

	export class BufferAttribute {
		count: number;
		needsUpdate: boolean;
		constructor(array: Float32Array | Uint16Array | Uint32Array, itemSize: number);
		getX(index: number): number;
		getY(index: number): number;
		getZ(index: number): number;
		setXYZ(index: number, x: number, y: number, z: number): this;
	}

	export class Float32BufferAttribute extends BufferAttribute {
		constructor(array: number[] | Float32Array, itemSize: number);
	}

	export class BufferGeometry {
		attributes: Record<string, BufferAttribute>;
		setAttribute(name: string, attribute: BufferAttribute): this;
		setIndex(index: number[] | BufferAttribute): this;
		computeVertexNormals(): void;
		dispose(): void;
	}

	export class BoxGeometry extends BufferGeometry {
		constructor(
			width?: number,
			height?: number,
			depth?: number,
			widthSegments?: number,
			heightSegments?: number,
			depthSegments?: number
		);
	}

	export class PlaneGeometry extends BufferGeometry {
		constructor(width?: number, height?: number, widthSegments?: number, heightSegments?: number);
	}

	export class TetrahedronGeometry extends BufferGeometry {
		constructor(radius?: number, detail?: number);
	}

	export class Texture {
		colorSpace: string;
		minFilter: number;
		magFilter: number;
		wrapS: number;
		wrapT: number;
		flipY: boolean;
		anisotropy: number;
		mapping: number;
		needsUpdate: boolean;
		generateMipmaps: boolean;
		image: unknown;
		repeat: { set(x: number, y: number): void };
		dispose(): void;
	}

	export class DataTexture extends Texture {
		constructor(
			data: ArrayBufferView | null,
			width: number,
			height: number,
			format?: number,
			type?: number
		);
	}

	export class CanvasTexture extends Texture {
		constructor(canvas: HTMLCanvasElement | OffscreenCanvas);
	}

	export class TextureLoader {
		load(
			url: string,
			onLoad?: (texture: Texture) => void,
			onProgress?: unknown,
			onError?: (err: unknown) => void
		): Texture;
	}

	export class ImageBitmapLoader {
		setOptions(options: ImageBitmapOptions): this;
		load(
			url: string,
			onLoad?: (image: ImageBitmap) => void,
			onProgress?: unknown,
			onError?: (err: unknown) => void
		): void;
	}
}
