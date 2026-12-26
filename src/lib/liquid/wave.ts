// Lembaran cairan ter-rasterisasi: deformasi berjalan di mesh terbatas, sekali per vertex.
// Fragment shader hanya menerangi permukaan; tidak pernah melakukan ray tracing menembusnya.
// Tepi atas mengikuti garis gelombang simulasi; droplet yang terlempar dari puncak bertabrakan
// digambar sebagai impostor bola berpencahayaan, ditarik sesuai velocity, dengan material yang sama.
import { FIELD_HEIGHT, FIELD_WIDTH, SurfaceWaves } from './surface-waves';
import { CREST_BASE, LINE_CELLS, WaveLine, shapeCrest } from './wave-line';
import {
	UNIFORMS,
	type WaveFrame,
	createFloatTexture,
	createProgram,
	createSheetMesh,
	getUniformLocations,
	liquidBackingSize,
	programsLinked,
	uploadCameraUniforms
} from './wave-gl';
import { COMP_FS, COMP_VS, DROP_FS, DROP_VS, WAVE_FS, WAVE_VS } from './wave-shaders';
import { SplashPass } from './wave-splash';

export { liquidBackingSize, type WaveFrame };

export class WaveRenderer {
	private readonly uniforms: ReturnType<typeof getUniformLocations<typeof UNIFORMS>>;
	private readonly splash: SplashPass | null;
	private readonly sheet: ReturnType<typeof createSheetMesh>;
	private readonly field = new SurfaceWaves();
	private readonly line = new WaveLine();
	private readonly rippleTexture: WebGLTexture;
	private readonly lineTexture: WebGLTexture;
	private uploadedVersion = -1;
	private uploadedLine = -1;
	private lastFrame: WaveFrame | null = null;

	private constructor(
		private readonly gl: WebGL2RenderingContext,
		private readonly prog: WebGLProgram,
		dropProg: WebGLProgram | null,
		compProg: WebGLProgram | null,
		coarse: boolean
	) {
		this.uniforms = getUniformLocations(gl, prog, UNIFORMS);
		this.splash = dropProg && compProg ? new SplashPass(gl, dropProg, compProg) : null;
		this.sheet = createSheetMesh(gl, coarse ? 192 : 256, coarse ? 48 : 56);
		this.rippleTexture = createFloatTexture(gl, FIELD_WIDTH, FIELD_HEIGHT, this.field.data);
		this.lineTexture = createFloatTexture(gl, LINE_CELLS, 1, this.line.texels, 2);
		gl.enable(gl.DEPTH_TEST);
	}

	/** Null jika WebGL2 atau shader tidak tersedia; pemanggil menampilkan fallback statis. */
	static async create(
		canvas: HTMLCanvasElement,
		coarse: boolean,
		enableSpray = true
	): Promise<WaveRenderer | null> {
		let gl: WebGL2RenderingContext | null = null;
		const programs: WebGLProgram[] = [];
		try {
			gl = canvas.getContext('webgl2', {
				alpha: true,
				premultipliedAlpha: true,
				antialias: true,
				depth: true,
				stencil: false,
				powerPreference: 'low-power'
			});
			if (!gl) return null;
			programs.push(createProgram(gl, WAVE_VS, WAVE_FS));
			let dropProg: WebGLProgram | null = null;
			let compProg: WebGLProgram | null = null;
			if (enableSpray) {
				dropProg = createProgram(gl, DROP_VS, DROP_FS);
				programs.push(dropProg);
				compProg = createProgram(gl, COMP_VS, COMP_FS);
				programs.push(compProg);
			}
			await programsLinked(gl, programs);
			return new WaveRenderer(gl, programs[0], dropProg, compProg, coarse);
		} catch (error) {
			for (const prog of programs) gl?.deleteProgram(prog);
			gl?.getExtension('WEBGL_lose_context')?.loseContext();
			console.warn('[liquid] shader unavailable', error);
			return null;
		}
	}

	resize(width: number, height: number) {
		const canvas = this.gl.canvas as HTMLCanvasElement;
		if (canvas.width !== width || canvas.height !== height) {
			canvas.width = width;
			canvas.height = height;
		}
	}

	/** False menghentikan puncak melempar droplet; permukaan tetap bergelombang dan pecah. */
	set spray(value: boolean) {
		this.line.spray = value;
	}

	get disturbed() {
		return this.field.active || this.line.active;
	}

	disturbAt(x: number, y: number, strength: number) {
		const f = this.lastFrame;
		if (
			!f ||
			f.level > 6.6 ||
			![x, y, strength].every(Number.isFinite) ||
			x < 0 ||
			x > 1 ||
			y < 0 ||
			y > 1
		)
			return;
		const { width, height } = this.gl.canvas;
		const u = (x * width - f.principal[0]) / height;
		const v = ((1 - y) * height - f.principal[1]) / height;
		const ray = f.fwd.map((value, i) => value * f.focal + f.right[i] * u + f.up[i] * v);
		if (ray[2] >= -0.01) return;
		const t = (0.8 - f.cam[2]) / ray[2];
		if (t <= 0) return;
		const worldX = f.cam[0] + ray[0] * t;
		const localY = f.cam[1] + ray[1] * t - f.level;
		const top = CREST_BASE + shapeCrest(this.line.at(worldX));
		if (localY > top + 0.6) return;
		this.field.impulse(worldX, localY, strength);
		if (localY > top - 0.45) this.line.impulse(worldX, strength * 1.6);
	}

	render(f: WaveFrame) {
		const { gl, uniforms: u } = this;
		const { width, height } = gl.canvas;
		const span = Math.max(3.1, (((f.cam[2] / f.focal) * width) / height) * 0.58 + 1.2);
		const seconds = this.lastFrame ? f.time - this.lastFrame.time : 0;
		this.field.setSpan(span);
		this.field.advance(seconds, f.lag * 10);
		this.line.setSpan(span);
		this.line.advance(seconds, f.h, f.level);
		const hits = this.line.landings;
		for (let i = 0; i < hits.length; i += 3)
			this.field.impulse(hits[i], hits[i + 1], -Math.min(1.2, hits[i + 2] * 2.4));
		hits.length = 0;
		this.lastFrame = f;
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D, this.rippleTexture);
		if (this.uploadedVersion !== this.field.version) {
			gl.texSubImage2D(
				gl.TEXTURE_2D,
				0,
				0,
				0,
				FIELD_WIDTH,
				FIELD_HEIGHT,
				gl.RED,
				gl.FLOAT,
				this.field.data
			);
			this.uploadedVersion = this.field.version;
		}
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D, this.lineTexture);
		if (this.uploadedLine !== this.line.version) {
			gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, LINE_CELLS, 1, gl.RG, gl.FLOAT, this.line.texels);
			this.uploadedLine = this.line.version;
		}
		gl.viewport(0, 0, width, height);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		gl.useProgram(this.prog);
		uploadCameraUniforms(gl, u, f, width, height);
		gl.uniform1f(u.uH, f.h);
		gl.uniform1f(u.uLag, f.lag);
		gl.uniform1i(u.uRippleField, 0);
		gl.uniform1i(u.uLine, 1);
		gl.uniform1f(u.uSpan, span);
		gl.bindVertexArray(this.sheet.vao);
		gl.drawElements(gl.TRIANGLES, this.sheet.count, gl.UNSIGNED_SHORT, 0);
		const count = this.line.dropletCount;
		if (count > 0 && f.level <= 6.6 && this.splash) {
			this.splash.draw(f, width, height, this.line.droplets, count);
		}
		gl.bindVertexArray(null);
	}

	dispose() {
		const { gl } = this;
		gl.deleteTexture(this.rippleTexture);
		gl.deleteTexture(this.lineTexture);
		gl.deleteVertexArray(this.sheet.vao);
		gl.deleteBuffer(this.sheet.vertex);
		gl.deleteBuffer(this.sheet.index);
		gl.deleteProgram(this.prog);
		this.splash?.dispose();
		gl.getExtension('WEBGL_lose_context')?.loseContext();
	}
}
