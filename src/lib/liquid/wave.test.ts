import { describe, expect, it } from 'vitest';
import { liquidBackingSize } from './wave';
import { programsLinked } from './wave-gl';

describe('liquid render budget', () => {
	it.each([
		[1920, 1080, false, 900000],
		[3840, 2160, false, 900000],
		[390, 844, true, 450000]
	] as const)('caps a %i x %i high-density viewport', (width, height, coarse, budget) => {
		const backing = liquidBackingSize(width, height, 3, 1, coarse);
		expect(backing.width * backing.height).toBeLessThanOrEqual(budget);
		expect(Math.abs(backing.width / backing.height - width / height)).toBeLessThan(0.01);
	});
	it('lowers work when quality adapts without changing the aspect ratio', () => {
		const full = liquidBackingSize(1440, 900, 2, 1, false);
		const reduced = liquidBackingSize(1440, 900, 2, 0.55, false);
		expect(reduced.width * reduced.height).toBeLessThan(full.width * full.height * 0.31);
		expect(Math.abs(reduced.width / reduced.height - 1.6)).toBeLessThan(0.01);
	});
	it('keeps a valid drawing buffer during zero-sized or invalid layout measurements', () => {
		expect(liquidBackingSize(0, Number.NaN, Number.NaN, Number.NaN, false)).toEqual({
			width: 2,
			height: 2
		});
	});
});

describe('programsLinked', () => {
	const fakeGl = (pendingChecks: number, linked: boolean) => {
		let statusReadEarly = false;
		return {
			LINK_STATUS: 1,
			getExtension: () => ({ COMPLETION_STATUS_KHR: 2 }),
			getProgramParameter: (_: unknown, name: number) => {
				if (name === 2) return pendingChecks-- <= 0;
				statusReadEarly ||= pendingChecks >= 0;
				return linked;
			},
			getAttachedShaders: () => [{}],
			getShaderInfoLog: () => 'broken shader',
			getProgramInfoLog: () => '',
			readEarly: () => statusReadEarly
		};
	};
	it('reads the blocking link status only after the driver has finished', async () => {
		const gl = fakeGl(2, true);
		await programsLinked(gl as unknown as WebGL2RenderingContext, [{}]);
		expect(gl.readEarly()).toBe(false);
	});
	it('rejects with the shader log when linking fails', async () => {
		const gl = fakeGl(0, false) as unknown as WebGL2RenderingContext;
		await expect(programsLinked(gl, [{}])).rejects.toThrow('broken shader');
	});
});
