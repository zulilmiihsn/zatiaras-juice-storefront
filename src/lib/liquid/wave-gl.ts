// Helper buffer, texture, program, dan uniform WebGL2 untuk WaveRenderer.
import { DROPLET_STRIDE, MAX_DROPLETS } from './wave-line';

export type Vec3 = readonly [number, number, number];

export interface WaveFrame {
	/** Titik backing-pixel (origin GL, kiri bawah) tempat target camera jatuh. */
	principal: readonly [number, number];
	focal: number;
	cam: Vec3;
	right: Vec3;
	up: Vec3;
	fwd: Vec3;
	time: number;
	/** Energi swell: 0 berarti permukaan tenang tertiup angin; 1 berarti gelombang bertabrakan dengan dorongan penuh. */
	h: number;
	lag: number;
	level: number;
	/** Pewarna cairan dalam display space; default-nya pink brand (1, 0.035, 0.4). */
	dye?: Vec3;
	/** Meluluhkan cairan ke warna datar display space sepanjang fraksi ini dari bagian bawah canvas. */
	fade?: { color: Vec3; height: number };
}

export const DEFAULT_DYE: Vec3 = [1.0, 0.035, 0.4];

export const UNIFORMS = [
	'uRes',
	'uPrincipal',
	'uFocal',
	'uCam',
	'uRight',
	'uUp',
	'uFwd',
	'uTime',
	'uH',
	'uLag',
	'uLevel',
	'uDye',
	'uFadeColor',
	'uFadePx',
	'uRippleField',
	'uLine',
	'uSpan'
] as const;

export const DROP_UNIFORMS = [
	'uRes',
	'uPrincipal',
	'uFocal',
	'uCam',
	'uRight',
	'uUp',
	'uFwd',
	'uTime',
	'uLevel',
	'uDye',
	'uFadeColor',
	'uFadePx'
] as const;

export const COMP_UNIFORMS = [...DROP_UNIFORMS, 'uSplash'] as const;

export function liquidBackingSize(
	width: number,
	height: number,
	dpr: number,
	scale: number,
	coarse: boolean
) {
	const w = Number.isFinite(width) ? Math.max(2, Math.min(32768, width)) : 2;
	const h = Number.isFinite(height) ? Math.max(2, Math.min(32768, height)) : 2;
	const density = Number.isFinite(dpr) ? Math.max(1, Math.min(1.5, dpr)) : 1;
	const quality = Number.isFinite(scale) ? Math.max(0.4, Math.min(1, scale)) : 1;
	const budget = coarse ? 450000 : 900000;
	const factor = Math.min(density, Math.sqrt(budget / (w * h))) * quality;
	return {
		width: Math.max(2, Math.floor(w * factor)),
		height: Math.max(2, Math.floor(h * factor))
	};
}

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
	const shader = gl.createShader(type);
	if (!shader) throw new Error('createShader failed');
	gl.shaderSource(shader, source);
	gl.compileShader(shader);
	return shader;
}

export function createProgram(gl: WebGL2RenderingContext, vs: string, fs: string) {
	const result = gl.createProgram();
	if (!result) throw new Error('createProgram failed');
	const shaders: WebGLShader[] = [];
	try {
		shaders.push(compile(gl, gl.VERTEX_SHADER, vs));
		shaders.push(compile(gl, gl.FRAGMENT_SHADER, fs));
		for (const shader of shaders) gl.attachShader(result, shader);
		gl.linkProgram(result);
		return result;
	} catch (error) {
		gl.deleteProgram(result);
		throw error;
	} finally {
		for (const shader of shaders) gl.deleteShader(shader);
	}
}

/**
 * Menunggu driver tanpa memblokir halaman: meminta LINK_STATUS seketika membuat scroll membeku
 * sampai satu detik. Tanpa extension, cek status di bawah tetap berjalan sinkron saja.
 */
export async function programsLinked(gl: WebGL2RenderingContext, programs: WebGLProgram[]) {
	const parallel = gl.getExtension('KHR_parallel_shader_compile');
	while (
		parallel &&
		programs.some((program) => !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR))
	)
		await new Promise((resolve) => setTimeout(resolve, 32));
	for (const program of programs) {
		if (gl.getProgramParameter(program, gl.LINK_STATUS)) continue;
		const shaderLog = gl.getAttachedShaders(program)?.map((shader) => gl.getShaderInfoLog(shader));
		throw new Error(
			shaderLog?.find(Boolean) || gl.getProgramInfoLog(program) || 'program link failed'
		);
	}
}

export function createSheetMesh(gl: WebGL2RenderingContext, columns: number, rows: number) {
	const vertices = new Float32Array((columns + 1) * (rows + 1) * 2);
	const indices = new Uint16Array(columns * rows * 6);
	for (let y = 0; y <= rows; y++)
		for (let x = 0; x <= columns; x++) {
			const i = (y * (columns + 1) + x) * 2;
			vertices[i] = (x / columns) * 2 - 1;
			vertices[i + 1] = y / rows;
		}
	let next = 0;
	const stride = columns + 1;
	for (let y = 0; y < rows; y++) {
		const row0 = y * stride;
		const row1 = row0 + stride;
		for (let x = 0; x < columns; x++) {
			const i0 = row0 + x;
			const i1 = row1 + x;
			indices[next++] = i0;
			indices[next++] = i0 + 1;
			indices[next++] = i1;
			indices[next++] = i0 + 1;
			indices[next++] = i1 + 1;
			indices[next++] = i1;
		}
	}
	const vao = gl.createVertexArray();
	const vertex = gl.createBuffer();
	const index = gl.createBuffer();
	if (!vao || !vertex || !index) {
		gl.deleteVertexArray(vao);
		gl.deleteBuffer(vertex);
		gl.deleteBuffer(index);
		throw new Error('mesh allocation failed');
	}
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, vertex);
	gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
	return { vao, vertex, index, count: indices.length };
}

export function createDropletMesh(gl: WebGL2RenderingContext) {
	const vao = gl.createVertexArray();
	const corner = gl.createBuffer();
	const instance = gl.createBuffer();
	if (!vao || !corner || !instance) {
		gl.deleteVertexArray(vao);
		gl.deleteBuffer(corner);
		gl.deleteBuffer(instance);
		throw new Error('droplet allocation failed');
	}
	gl.bindVertexArray(vao);
	gl.bindBuffer(gl.ARRAY_BUFFER, corner);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
	gl.bindBuffer(gl.ARRAY_BUFFER, instance);
	gl.bufferData(gl.ARRAY_BUFFER, MAX_DROPLETS * DROPLET_STRIDE * 4, gl.DYNAMIC_DRAW);
	const stride = DROPLET_STRIDE * 4;
	gl.enableVertexAttribArray(1);
	gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 0);
	gl.vertexAttribDivisor(1, 1);
	gl.enableVertexAttribArray(2);
	gl.vertexAttribPointer(2, 3, gl.FLOAT, false, stride, 16);
	gl.vertexAttribDivisor(2, 1);
	gl.bindVertexArray(null);
	return { vao, corner, instance };
}

export function getUniformLocations<T extends readonly string[]>(
	gl: WebGL2RenderingContext,
	prog: WebGLProgram,
	names: T
) {
	return Object.fromEntries(
		names.map((name) => [name, gl.getUniformLocation(prog, name)])
	) as Record<T[number], WebGLUniformLocation | null>;
}

export function createFloatTexture(
	gl: WebGL2RenderingContext,
	width: number,
	height: number,
	data: Float32Array,
	channels: 1 | 2 = 1
) {
	const texture = gl.createTexture();
	if (!texture) throw new Error('surface texture allocation failed');
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		channels === 2 ? gl.RG32F : gl.R32F,
		width,
		height,
		0,
		channels === 2 ? gl.RG : gl.RED,
		gl.FLOAT,
		data
	);
	return texture;
}

export function uploadCameraUniforms(
	gl: WebGL2RenderingContext,
	u: Record<(typeof DROP_UNIFORMS)[number], WebGLUniformLocation | null>,
	f: WaveFrame,
	width: number,
	height: number
) {
	gl.uniform2f(u.uRes, width, height);
	gl.uniform2f(u.uPrincipal, ...f.principal);
	gl.uniform1f(u.uFocal, f.focal);
	gl.uniform3f(u.uCam, ...f.cam);
	gl.uniform3f(u.uRight, ...f.right);
	gl.uniform3f(u.uUp, ...f.up);
	gl.uniform3f(u.uFwd, ...f.fwd);
	gl.uniform1f(u.uTime, f.time);
	gl.uniform1f(u.uLevel, f.level);
	gl.uniform3f(u.uDye, ...(f.dye ?? DEFAULT_DYE));
	gl.uniform3f(u.uFadeColor, ...(f.fade?.color ?? DEFAULT_DYE));
	gl.uniform1f(u.uFadePx, f.fade ? Math.max(0, f.fade.height) * height : 0);
}
