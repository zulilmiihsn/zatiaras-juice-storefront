import type { DynamicGeom, ZJState } from '../types.ts';

export interface CupPose {
	cx: number;
	cy: number;
	h: number;
	tilt: number;
	show: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const WIPE_PREV: Record<string, string> = { bukti: 'atas', outlet: 'menu', pesan: 'outlet' };

export function solveCupTarget(geometry: DynamicGeom, vh: number, c: number, ZJ: ZJState): CupPose {
	const R = geometry.slots ?? [];
	if (!R.length) return { cx: 0, cy: 0, h: 0, tilt: 0, show: 0 };
	// Di HP cup diam di panggung section terdekat; terbang antarsection menutupi teks dan tombol.
	if (innerWidth <= 820) {
		const [near, next] = R.filter((slot) => slot.show > 0).sort(
			(p, q) => Math.abs(p.cy - c) - Math.abs(q.cy - c)
		);
		if (!near) return { cx: 0, cy: 0, h: 0, tilt: 0, show: 0 };
		const lead = next ? Math.abs(next.cy - c) - Math.abs(near.cy - c) : vh;
		const { cx, cy, h, tilt } = near;
		return { cx, cy, h, tilt, show: Math.min(1, lead / 48) };
	}
	let a = R[0];
	let b = R[0];
	let t = 0;
	if (c >= R[R.length - 1].cy) {
		a = b = R[R.length - 1];
	} else if (c > R[0].cy) {
		for (let i = 0; i < R.length - 1; i++) {
			if (c >= R[i].cy && c <= R[i + 1].cy) {
				a = R[i];
				b = R[i + 1];
				const targetCy =
					b.sec === 'menu' && geometry.menuRem !== undefined
						? Math.min(b.cy, c + geometry.menuRem)
						: b.cy;
				t = targetCy <= a.cy ? 1 : Math.max(0, Math.min(1, (c - a.cy) / (targetCy - a.cy)));
				break;
			}
		}
	}

	let cx: number;
	let cy: number;
	let h: number;
	let tilt: number;
	let show: number;
	if (b.jump && a !== b) {
		const s = a.bottom > -40 ? a : b;
		({ cx, cy, h, tilt, show } = s);
	} else {
		const e = ZJ.reduce ? (t < 0.5 ? 0 : 1) : ease(t);
		cx = lerp(a.cx, b.cx, e);
		cy = lerp(a.cy, b.cy, e);
		h = lerp(a.h, b.h, e);
		tilt = lerp(a.tilt, b.tilt, e);
		show = lerp(a.show, b.show, e);
	}

	let wiped = false;
	const wp = ZJ.wipe;
	const F = ZJ.FLOW;
	if (wp && F) {
		const pid = WIPE_PREV[wp.n];
		let cp: CupPose | null = null;
		for (const q2 of R) {
			if (q2.show < 1) continue;
			if (q2.sec === pid && (!cp || Math.abs(q2.cy - c) < Math.abs(cp.cy - c))) cp = q2;
		}
		const W = innerWidth;
		const edge = (x: number) => {
			const u = Math.max(0, Math.min(1, x / W)) * 32;
			const k = Math.min(31, Math.floor(u));
			return wp.nt - wp.A * (1 - (F[k] + (F[k + 1] - F[k]) * (u - k)));
		};
		const maxEdge = (o: CupPose) => {
			let m = -1e9;
			for (let d = -2; d <= 2; d++) m = Math.max(m, edge(o.cx + d * o.h * 0.15));
			return m;
		};
		if (cp) {
			cp = {
				cx: cp.cx,
				cy: cp.cy + wp.e * cp.h * 0.55,
				h: cp.h,
				tilt: cp.tilt + wp.e * -5,
				show: cp.show
			};
		}
		if (cp && maxEdge(cp) > cp.cy - cp.h * 0.55) {
			({ cx, cy, h, tilt, show } = cp);
		} else {
			show = 0;
		}
		wiped = true;
	}

	if (!wiped) {
		const sK = R.find((slot) => slot.show >= 1 && slot.sec === 'kental') || null;
		const kTop = geometry.thickTop ?? 0;
		if (sK && sK.cy > c) {
			if (kTop >= vh * 0.85) {
				if (ZJ.passed?.atas) {
					({ cx, h, tilt, cy } = sK);
					show = 0;
				} else if ((geometry.proofTop ?? 0) < vh && R[0]?.sec === 'atas') {
					({ cx, cy, h, tilt, show } = R[0]);
				}
			} else {
				const Qk = Math.max(0, Math.min(1, (vh * 0.85 - kTop) / (vh * 0.85)));
				const eqk = 1 - Math.pow(1 - Qk, 3);
				cx = sK.cx;
				h = sK.h;
				show = 1;
				tilt = lerp(-9, sK.tilt, eqk);
				cy = Qk >= 1 ? sK.cy : kTop + lerp(-sK.h * 0.5 - 8, sK.cy - kTop, eqk);
			}
		}
	}

	return { cx, cy, h, tilt, show };
}
