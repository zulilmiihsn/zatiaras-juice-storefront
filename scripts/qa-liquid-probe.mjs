export async function instrument(page, errors, liquid2) {
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (/shader unavailable|GL_INVALID|GL_OUT_OF_MEMORY/.test(message.text()))
			errors.push(message.text());
	});
	await page.addInitScript((liquid2) => {
		const probe = (window.liquidProbe = {
			frames: 0,
			uniforms: {},
			sample: null,
			fieldUploads: 0,
			fieldPeak: 0,
			fieldNonzero: 0
		});
		const names = new WeakMap();
		const proto = WebGL2RenderingContext.prototype;
		const positionBuffers = new WeakMap();
		const attributePointer = proto.vertexAttribPointer;
		proto.vertexAttribPointer = function (index, size, ...rest) {
			if (liquid2 && index === 0 && size === 3) {
				const buffer = this.getParameter(this.ARRAY_BUFFER_BINDING);
				if (buffer) positionBuffers.set(buffer, rest[2] ? rest[2] / 4 : size);
			}
			return attributePointer.call(this, index, size, ...rest);
		};
		const uploadVertices = proto.bufferSubData;
		proto.bufferSubData = function (target, offset, data, ...rest) {
			if (
				liquid2 &&
				target === this.ARRAY_BUFFER &&
				data instanceof Float32Array &&
				data.length % 3 === 0 &&
				positionBuffers.has(this.getParameter(this.ARRAY_BUFFER_BINDING))
			) {
				let low = Infinity,
					high = -Infinity;
				const stride = positionBuffers.get(this.getParameter(this.ARRAY_BUFFER_BINDING));
				for (let i = 1; i < data.length; i += stride) {
					low = Math.min(low, data[i]);
					high = Math.max(high, data[i]);
				}
				probe.surfaceRange = high - low;
			}
			return uploadVertices.call(this, target, offset, data, ...rest);
		};
		const upload = proto.texSubImage2D;
		proto.texSubImage2D = function (...args) {
			const data = args[8];
			// Only the 2D ripple field; the 1D wave line is uploaded as a single row.
			if (
				data instanceof Float32Array &&
				args[5] > 1 &&
				(!liquid2 || args[6] === this.RED) &&
				this.canvas.closest('[data-liquid-mode]')
			) {
				probe.fieldUploads++;
				probe.fieldPeak = 0;
				probe.fieldNonzero = 0;
				for (const value of data) {
					probe.fieldPeak = Math.max(probe.fieldPeak, Math.abs(value));
					if (Math.abs(value) > 0.0001) probe.fieldNonzero++;
				}
			}
			return upload.apply(this, args);
		};
		const get = proto.getUniformLocation;
		proto.getUniformLocation = function (program, name) {
			const location = get.call(this, program, name);
			if (location) names.set(location, name);
			return location;
		};
		for (const method of ['uniform1f', 'uniform2f', 'uniform3f']) {
			const original = proto[method];
			proto[method] = function (location, ...values) {
				const name = names.get(location);
				if (name) probe.uniforms[name] = values;
				return original.call(this, location, ...values);
			};
		}
		const instanced = proto.drawArraysInstanced;
		proto.drawArraysInstanced = function (...args) {
			if (liquid2) {
				probe.volumeSplats = args[3];
				probe.maxVolumeSplats = Math.max(probe.maxVolumeSplats || 0, args[3]);
			} else {
				probe.droplets = args[3];
				probe.maxDroplets = Math.max(probe.maxDroplets || 0, args[3]);
			}
			return instanced.apply(this, args);
		};
		const draw = proto.drawElements;
		proto.drawElements = function (...args) {
			draw.apply(this, args);
			if (!this.canvas.closest('[data-liquid-mode]')) return;
			probe.frameDraws = (probe.frameDraws || 0) + 1;
			if (liquid2 && probe.pendingFrame) return;
			const capture = () => {
				probe.lastFrameDraws = probe.frameDraws;
				probe.frameDraws = 0;
				probe.frames++;
				if (probe.capture) {
					const samples = [];
					for (const y of [0.01, 0.25, 0.5, 0.75, 0.99]) {
						for (const x of [0.01, 0.25, 0.5, 0.75, 0.99]) {
							const pixel = new Uint8Array(4);
							this.readPixels(
								Math.floor(this.canvas.width * x),
								Math.floor(this.canvas.height * y),
								1,
								1,
								this.RGBA,
								this.UNSIGNED_BYTE,
								pixel
							);
							samples.push([...pixel]);
						}
					}
					probe.sample = { samples, error: this.getError() };
					probe.capture = false;
				}
				if (probe.captureRect) {
					const [left, top, right, bottom] = probe.captureRect;
					const width = this.canvas.width,
						height = this.canvas.height;
					const x = Math.max(0, Math.floor(left * width));
					const y = Math.max(0, Math.floor((1 - bottom) * height));
					const w = Math.max(1, Math.min(width - x, Math.ceil((right - left) * width)));
					const h = Math.max(1, Math.min(height - y, Math.ceil((bottom - top) * height)));
					const pixels = new Uint8Array(w * h * 4);
					this.readPixels(x, y, w, h, this.RGBA, this.UNSIGNED_BYTE, pixels);
					let pink = 0,
						other = 0,
						tinted = 0,
						partial = 0;
					for (let i = 0; i < pixels.length; i += 4) {
						if (pixels[i + 3] > 20) tinted++;
						if (pixels[i + 3] > 20 && pixels[i + 3] < 235) partial++;
						if (pixels[i + 3] < 250) continue;
						if (pixels[i] > 170 && pixels[i + 1] < 110 && pixels[i + 2] > 60) pink++;
						else other++;
					}
					probe.rectStats = { pink, other, tinted, partial, total: w * h };
					probe.captureRect = null;
				}
				if (probe.captureMask) {
					const width = this.canvas.width,
						height = this.canvas.height;
					const pixels = new Uint8Array(width * height * 4);
					this.readPixels(0, 0, width, height, this.RGBA, this.UNSIGNED_BYTE, pixels);
					const visited = new Uint8Array(width * height);
					const queue = new Int32Array(width * height);
					let head = 0,
						tail = 0;
					const add = (i) => {
						if (i >= 0 && i < visited.length && !visited[i] && pixels[i * 4 + 3] >= 128) {
							visited[i] = 1;
							queue[tail++] = i;
						}
					};
					for (let x = 0; x < width; x++) add(x);
					while (head < tail) {
						const i = queue[head++],
							x = i % width;
						if (x > 0) add(i - 1);
						if (x < width - 1) add(i + 1);
						add(i - width);
						add(i + width);
					}
					let detached = 0;
					for (let i = 0; i < visited.length; i++)
						if (pixels[i * 4 + 3] >= 128 && !visited[i]) detached++;
					probe.continuity = { connected: tail, detached };
					probe.captureMask = false;
				}
			};
			// Liquid 2 draws several sheets after the pool. Read only after the complete
			// synchronous render, while the drawing buffer is still available this frame.
			if (liquid2) {
				probe.pendingFrame = true;
				queueMicrotask(() => {
					probe.pendingFrame = false;
					capture();
				});
			} else capture();
		};
	}, liquid2);
}

export async function scroll(page, progress) {
	await page.evaluate((progress) => {
		const track = document.querySelector('[data-liquid-track]');
		const top = track.getBoundingClientRect().top + scrollY;
		window.scrollTo({
			top: top + (track.offsetHeight - innerHeight) * progress,
			behavior: 'instant'
		});
	}, progress);
}

// The crest height eases toward its scroll target; measure input effects only after it rests.
export async function settled(page, liquid2) {
	if (liquid2) {
		await page.waitForFunction(() => window.liquid2Debug.drive < 0.01, undefined, {
			timeout: 30000
		});
		return;
	}
	await page.waitForFunction(
		() => {
			const probe = window.liquidProbe;
			const height = probe.uniforms.uH?.[0];
			const same = height !== undefined && height === probe.restingHeight;
			probe.restingHeight = height;
			return same;
		},
		undefined,
		{ polling: 250 }
	);
	// Drops still landing from the scroll ring the face; test input on a quiet surface.
	await page.waitForFunction(() => window.liquidProbe.fieldPeak === 0, undefined, {
		timeout: 20000
	});
}
