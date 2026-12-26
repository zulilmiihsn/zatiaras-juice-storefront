import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	LIQUID_NAV_LINKS,
	applyLiquidDropStyles,
	computeLiquidDrops,
	dropPath,
	ease,
	observeLiquidRow,
	type LiquidPiece
} from './liquid-nav-math';

function createMockElement(
	opts: {
		width?: number;
		left?: number;
		top?: number;
		height?: number;
		parentElement?: unknown;
		offsetParent?: unknown;
	} = {}
) {
	const removed: string[] = [];
	const styleValues: Record<string, string> = {};
	const style = {
		get pointerEvents() {
			return styleValues['pointer-events'] ?? '';
		},
		set pointerEvents(v: string) {
			styleValues['pointer-events'] = v;
		},
		get transition() {
			return styleValues.transition ?? '';
		},
		set transition(v: string) {
			styleValues.transition = v;
		},
		get opacity() {
			return styleValues.opacity ?? '';
		},
		set opacity(v: string) {
			styleValues.opacity = v;
		},
		get transform() {
			return styleValues.transform ?? '';
		},
		set transform(v: string) {
			styleValues.transform = v;
		},
		removeProperty(prop: string) {
			removed.push(prop);
			delete styleValues[prop];
		}
	};
	return {
		offsetWidth: opts.width ?? 40,
		offsetHeight: opts.height ?? 20,
		offsetLeft: opts.left ?? 0,
		offsetTop: opts.top ?? 0,
		offsetParent: opts.offsetParent ?? null,
		parentElement: opts.parentElement ?? null,
		inert: false,
		style,
		removed,
		focus: vi.fn()
	};
}

afterEach(() => vi.unstubAllGlobals());

describe('liquid-nav-math', () => {
	it('exposes expected navigation links', () => {
		expect(LIQUID_NAV_LINKS.map((l) => l.href)).toEqual(['/menu', '/locations', '/group', '/cart']);
	});

	it('clamps and interpolates smoothstep ease values', () => {
		expect(ease(0.2, 0.8, 0)).toBe(0);
		expect(ease(0.2, 0.8, 0.2)).toBe(0);
		expect(ease(0.2, 0.8, 0.5)).toBeCloseTo(0.5, 6);
		expect(ease(0.2, 0.8, 0.8)).toBe(1);
		expect(ease(0.2, 0.8, 1.5)).toBe(1);
	});

	it('computes drop motion from rest to merged origin', () => {
		const elA = {} as HTMLElement;
		const elB = {} as HTMLElement;
		const pieces: LiquidPiece[] = [
			{ el: elA, x: 100, y: 20 },
			{ el: elB, x: 200, y: 20 }
		];
		const origin = { x: 300, y: 40 };

		const start = computeLiquidDrops(pieces, origin, 0);
		expect(start[0]).toMatchObject({
			el: elA,
			dx: 0,
			dy: 0,
			x: 100,
			y: 20,
			r: 0,
			opacity: 1,
			scale: 1
		});
		expect(start[1]).toMatchObject({
			el: elB,
			dx: 0,
			dy: 0,
			x: 200,
			y: 20,
			r: 0,
			opacity: 1,
			scale: 1
		});

		const mid = computeLiquidDrops(pieces, origin, 0.5);
		expect(mid[0].dx).toBeGreaterThan(0);
		expect(mid[0].r).toBeGreaterThan(0);
		expect(mid[0].bend).toBeGreaterThan(0);

		const end = computeLiquidDrops(pieces, origin, 1);
		expect(end[0].x).toBeCloseTo(origin.x, 6);
		expect(end[0].y).toBeCloseTo(origin.y, 6);
		expect(end[0].r).toBe(0);
		expect(end[0].opacity).toBe(0);
		expect(end[0].scale).toBeCloseTo(0.14, 6);

		const single = computeLiquidDrops([{ el: elA, x: 50, y: 10 }], origin, 0.5);
		expect(single).toHaveLength(1);
		expect(Number.isFinite(single[0].r)).toBe(true);
		expect(computeLiquidDrops([], origin, 0.5)).toEqual([]);
	});

	it('builds SVG droplet path strings reflecting position, radius, and bend', () => {
		const straight = dropPath(100, 50, 10, 0);
		const bent = dropPath(100, 50, 10, 1);
		expect(straight).toMatch(
			/^M110\.0 50\.0(C[-0-9.]+ [-0-9.]+ [-0-9.]+ [-0-9.]+ [-0-9.]+ [-0-9.]+){4}Z$/
		);
		expect(straight).not.toBe(bent);
		expect(bent.startsWith('M114.5 50.0')).toBe(true);
	});

	it('observes header row items, ignores hidden items, and cleans up styles', () => {
		const triggerWithoutParent = createMockElement({ offsetParent: null });
		expect(
			observeLiquidRow(triggerWithoutParent as unknown as HTMLButtonElement, vi.fn())
		).toBeUndefined();

		const visible = createMockElement({ left: 10, top: 4, width: 50, height: 20 });
		const hidden = createMockElement({ left: 70, top: 4, width: 0, height: 20 });
		const row = {
			querySelectorAll: vi.fn(() => [visible, hidden])
		};
		const trigger = createMockElement({
			left: 200,
			top: 10,
			width: 40,
			height: 20,
			offsetParent: row
		});

		const observed: unknown[] = [];
		const disconnect = vi.fn();
		let resizeCb: (() => void) | undefined;
		vi.stubGlobal(
			'ResizeObserver',
			class {
				constructor(cb: () => void) {
					resizeCb = cb;
				}
				observe(el: unknown) {
					observed.push(el);
				}
				disconnect = disconnect;
			}
		);

		let mediaMatches = false;
		const listeners: Record<string, () => void> = {};
		vi.stubGlobal('window', {
			addEventListener: vi.fn((type: string, fn: () => void) => {
				listeners[type] = fn;
			}),
			removeEventListener: vi.fn((type: string) => {
				delete listeners[type];
			}),
			matchMedia: vi.fn(() => ({
				get matches() {
					return mediaMatches;
				},
				addEventListener: vi.fn((type: string, fn: () => void) => {
					listeners[type] = fn;
				}),
				removeEventListener: vi.fn((type: string) => {
					delete listeners[type];
				})
			}))
		});

		const onMeasure = vi.fn();
		const cleanup = observeLiquidRow(trigger as unknown as HTMLButtonElement, onMeasure);
		expect(observed).toEqual([row, trigger, visible, hidden]);
		expect(onMeasure).toHaveBeenCalledTimes(1);
		expect(onMeasure).toHaveBeenLastCalledWith({
			reduced: false,
			origin: { x: 220, y: 20 },
			pieces: [{ el: visible, x: 35, y: 14 }]
		});

		mediaMatches = true;
		listeners.change?.();
		resizeCb?.();
		listeners.resize?.();
		expect(onMeasure).toHaveBeenCalledTimes(4);
		expect(onMeasure).toHaveBeenLastCalledWith(expect.objectContaining({ reduced: true }));

		visible.inert = true;
		cleanup?.();
		expect(disconnect).toHaveBeenCalledTimes(1);
		expect(listeners.change).toBeUndefined();
		expect(listeners.resize).toBeUndefined();
		expect(visible.inert).toBe(false);
		expect(visible.removed).toEqual(['transform', 'opacity', 'transition', 'pointer-events']);
	});

	it('applies drop styles, manages inert/focus handoff, and resets at rest', () => {
		const navGroup = {};
		const otherGroup = {};
		const trigger = createMockElement({ parentElement: navGroup });
		const sibling = createMockElement({ parentElement: navGroup });
		const faded = createMockElement({ parentElement: otherGroup });

		vi.stubGlobal('document', { activeElement: sibling });

		const drops = [
			{
				el: sibling as unknown as HTMLElement,
				dx: 12.34,
				dy: -5.67,
				x: 0,
				y: 0,
				r: 4,
				bend: 0.5,
				opacity: 0.8,
				scale: 0.9
			},
			{
				el: faded as unknown as HTMLElement,
				dx: 30,
				dy: 2,
				x: 0,
				y: 0,
				r: 2,
				bend: 0.2,
				opacity: 0.4,
				scale: 0.5
			}
		];

		applyLiquidDropStyles(trigger as unknown as HTMLButtonElement, drops, true, true, 0.5, true);
		expect(trigger.focus).toHaveBeenCalledWith({ preventScroll: true });
		expect(sibling.inert).toBe(true);
		expect(sibling.style.pointerEvents).toBe('none');
		expect(sibling.style.transition).toBe('none');
		expect(sibling.style.opacity).toBe('0.800');
		expect(sibling.style.transform).toBe('translate3d(12.3px,-5.7px,0) scale(0.900)');
		expect(faded.inert).toBe(true);
		expect(faded.style.pointerEvents).toBe('none');

		applyLiquidDropStyles(trigger as unknown as HTMLButtonElement, drops, false, false, 0, false);
		expect(sibling.inert).toBe(false);
		expect(sibling.style.pointerEvents).toBe('');
		expect(sibling.style.transition).toBe('');
		expect(sibling.style.opacity).toBe('');
		expect(sibling.style.transform).toBe('');
		expect(faded.inert).toBe(true);
	});
});
