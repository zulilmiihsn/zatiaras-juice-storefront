// Renderer densitas droplet splash dua pass pada setengah resolusi.
import { DROPLET_STRIDE } from './wave-line';
import {
	COMP_UNIFORMS,
	DROP_UNIFORMS,
	type WaveFrame,
	createDropletMesh,
	getUniformLocations,
	uploadCameraUniforms
} from './wave-gl';

export class SplashPass {
	private readonly dropUniforms: ReturnType<typeof getUniformLocations<typeof DROP_UNIFORMS>>;
	private readonly compUniforms: ReturnType<typeof getUniformLocations<typeof COMP_UNIFORMS>>;
	private readonly fbo: WebGLFramebuffer;
	private readonly texture: WebGLTexture;
	private readonly emptyVao: WebGLVertexArrayObject;
	private readonly drops: ReturnType<typeof createDropletMesh>;
	private size = [0, 0];

	constructor(
		private readonly gl: WebGL2RenderingContext,
		private readonly dropProg: WebGLProgram,
		private readonly compProg: WebGLProgram
	) {
		this.dropUniforms = getUniformLocations(gl, dropProg, DROP_UNIFORMS);
		this.compUniforms = getUniformLocations(gl, compProg, COMP_UNIFORMS);
		const fbo = gl.createFramebuffer();
		const texture = gl.createTexture();
		const vao = gl.createVertexArray();
		if (!fbo || !texture || !vao) throw new Error('splash buffer allocation failed');
		this.fbo = fbo;
		this.texture = texture;
		this.emptyVao = vao;
		gl.bindTexture(gl.TEXTURE_2D, texture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		this.drops = createDropletMesh(gl);
	}

	draw(f: WaveFrame, width: number, height: number, droplets: Float32Array, count: number) {
		const { gl } = this;
		const w = Math.max(1, Math.ceil(width / 2));
		const h = Math.max(1, Math.ceil(height / 2));
		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		if (this.size[0] !== w || this.size[1] !== h) {
			gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
			gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.texture, 0);
			this.size = [w, h];
		}
		gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
		gl.viewport(0, 0, w, h);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.disable(gl.DEPTH_TEST);
		gl.enable(gl.BLEND);
		gl.blendFunc(gl.ONE, gl.ONE);
		gl.useProgram(this.dropProg);
		uploadCameraUniforms(gl, this.dropUniforms, f, width, height);
		gl.bindVertexArray(this.drops.vao);
		gl.bindBuffer(gl.ARRAY_BUFFER, this.drops.instance);
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, droplets.subarray(0, count * DROPLET_STRIDE));
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.viewport(0, 0, width, height);
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
		gl.useProgram(this.compProg);
		uploadCameraUniforms(gl, this.compUniforms, f, width, height);
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D, this.texture);
		gl.uniform1i(this.compUniforms.uSplash, 2);
		gl.bindVertexArray(this.emptyVao);
		gl.drawArrays(gl.TRIANGLES, 0, 3);
		gl.disable(gl.BLEND);
		gl.enable(gl.DEPTH_TEST);
	}

	dispose() {
		const { gl } = this;
		gl.deleteVertexArray(this.drops.vao);
		gl.deleteBuffer(this.drops.corner);
		gl.deleteBuffer(this.drops.instance);
		gl.deleteProgram(this.dropProg);
		gl.deleteProgram(this.compProg);
		gl.deleteFramebuffer(this.fbo);
		gl.deleteTexture(this.texture);
		gl.deleteVertexArray(this.emptyVao);
	}
}
