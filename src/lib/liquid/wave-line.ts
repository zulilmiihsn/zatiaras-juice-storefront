// Tepi atas cairan sebagai garis gelombang teredam 1D. Angin membuat permukaan diam
// tetap gelisah; energi scroll mendorong swell dari kedua sisi, dan saat dua puncak
// bertabrakan dan naik cepat, droplet terlempar lalu jatuh kembali ke permukaan.
// Step tetap, generator ber-seed, dan batas keras menjaganya stabil dan bisa diulang.
import {
	BREAK,
	CREST_BASE,
	DROPLET_STRIDE,
	GRAVITY,
	LIMIT,
	LINE_CELLS,
	MAX_DROPLETS,
	MAX_LANDINGS,
	SETTLE,
	SOURCE,
	SPONGE,
	STEP,
	packWaveTexels,
	shapeCrest
} from './wave-line-kernels';

export { CREST_BASE, DROPLET_STRIDE, LINE_CELLS, MAX_DROPLETS, shapeCrest };

export class WaveLine {
	height = new Float32Array(LINE_CELLS);
	/** Layout upload: per cell, tinggi tepi dan blur lebarnya. */
	texels = new Float32Array(LINE_CELLS * 2);
	private blur = new Float32Array(LINE_CELLS);
	private blurNext = new Float32Array(LINE_CELLS);
	droplets = new Float32Array(MAX_DROPLETS * DROPLET_STRIDE);
	dropletCount = 0;
	/** Benturan sejak advance terakhir, sebagai triple [x, y lokal, kekuatan]. */
	landings: number[] = [];
	/** False menghentikan puncak melempar droplet; garisnya sendiri tidak berubah. */
	spray = true;
	version = 0;
	private velocity = new Float32Array(LINE_CELLS);
	private cooldown = new Float32Array(LINE_CELLS);
	private remainder = 0;
	private time = 0;
	private span = 8;
	private seed = 0x2f6b9a31;

	constructor(seed?: number) {
		if (seed !== undefined && Number.isFinite(seed)) this.seed = seed >>> 0 || 1;
	}

	get active() {
		return this.dropletCount > 0;
	}

	setSpan(span: number) {
		const next = Number.isFinite(span) ? Math.max(3.1, Math.min(40, span)) : 8;
		if (Math.abs(next - this.span) < 0.001) return;
		this.span = next;
		this.height.fill(0);
		this.texels.fill(0);
		this.velocity.fill(0);
		this.cooldown.fill(0);
		this.dropletCount = 0;
		this.version++;
	}

	/** x world dari pusat cell. */
	private x(cell: number) {
		return (cell / (LINE_CELLS - 1)) * 2 * this.span - this.span;
	}

	/** Perpindahan permukaan pada x world, diinterpolasi linear. */
	at(x: number) {
		if (!Number.isFinite(x)) return 0;
		const c = Math.max(
			0,
			Math.min(LINE_CELLS - 1, ((x + this.span) / (2 * this.span)) * (LINE_CELLS - 1))
		);
		const i = Math.min(LINE_CELLS - 2, Math.floor(c));
		return this.height[i] + (this.height[i + 1] - this.height[i]) * (c - i);
	}

	/** Dorongan lokal pada permukaan, mis. dari tap; tabrakan yang ditimbulkannya bisa memercik. */
	impulse(x: number, strength: number, width = 0.18) {
		if (![x, strength, width].every(Number.isFinite) || Math.abs(x) >= this.span) return;
		const centre = ((x + this.span) / (2 * this.span)) * (LINE_CELLS - 1);
		const radius = (Math.max(0.05, Math.min(0.5, width)) / (2 * this.span)) * (LINE_CELLS - 1);
		const force = Math.max(-6, Math.min(6, strength));
		for (
			let i = Math.max(1, Math.floor(centre - radius * 3));
			i <= Math.min(LINE_CELLS - 2, Math.ceil(centre + radius * 3));
			i++
		)
			this.velocity[i] = Math.max(
				-8,
				Math.min(8, this.velocity[i] + force * Math.exp(-(((i - centre) / radius) ** 2) / 2))
			);
	}

	private random() {
		// mulberry32
		let t = (this.seed = (this.seed + 0x6d2b79f5) >>> 0);
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	}

	/**
	 * Satu pulsa emisi dari puncak yang naik. Parcel lepas sebagai lembaran selebar puncak:
	 * bagian tengah naik paling cepat dan sisinya menyebar ke luar, jadi tabrakan yang lebih kuat
	 * dan lebih lebar melempar lembaran yang lebih tinggi dan lebar.
	 */
	private spawn(cell: number, rise: number, level: number) {
		const slope =
			(this.height[Math.min(LINE_CELLS - 1, cell + 1)] - this.height[Math.max(0, cell - 1)]) * 4;
		const width = 0.1 + 0.08 * rise;
		const count = 2 + Math.floor(rise * 1.5 + this.random() * 2);
		for (let n = 0; n < count && this.dropletCount < MAX_DROPLETS; n++) {
			const offset = (this.random() * 2 - 1) * width;
			const across = offset / width;
			const x = this.x(cell) + offset;
			const top = CREST_BASE + shapeCrest(this.at(x)) + level;
			const mist = this.random() < 0.18;
			const radius = mist ? 0.012 + this.random() * 0.012 : 0.04 + this.random() * 0.035;
			const boost = mist ? 1.35 : 1;
			const d = this.dropletCount++ * DROPLET_STRIDE;
			this.droplets.set(
				[
					x,
					top - 0.04,
					(this.random() - 0.3) * 0.5,
					radius,
					(across * (0.7 + rise * 0.55) - slope * 0.5 + (this.random() - 0.5) * 0.5) * boost,
					(rise * (0.85 + this.random() * 0.5) * (1 - 0.45 * across * across) + 0.35) * boost,
					(this.random() * 1.0 - 0.15) * boost
				],
				d
			);
		}
	}

	/**
	 * Majukan garis. `energy` (0..1+) adalah turbulensi dari scroll; `level` adalah
	 * kenaikan world-space saat ini, supaya droplet masuk kembali ke permukaan yang bergerak.
	 */
	advance(seconds: number, energy: number, level = 0) {
		if (!Number.isFinite(seconds) || seconds <= 0) return;
		const e = Number.isFinite(energy) ? Math.max(0, Math.min(1.5, energy)) : 0;
		const lift = Number.isFinite(level) ? level : 0;
		this.landings.length = 0;
		this.remainder = Math.min(0.05, this.remainder + Math.min(0.05, seconds));
		const dx = (2 * this.span) / (LINE_CELLS - 1);
		const c2 = (0.4 * this.span) ** 2;
		const h = this.height;
		const v = this.velocity;
		while (this.remainder + 1e-9 >= STEP) {
			this.remainder -= STEP;
			const t = (this.time += STEP);
			const gust = 0.65 + 0.35 * Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1.1);
			const wind = 0.22 * gust;
			const left =
				e *
				7.5 *
				(Math.sin(t * 3.4 + 1.4 * Math.sin(t * 0.31)) +
					0.6 * Math.sin(t * 5.3 + 0.8) +
					0.35 * Math.sin(t * 7.9 + 2.2));
			const right =
				e *
				7.5 *
				(Math.sin(t * 3.9 + 1.2 * Math.sin(t * 0.27 + 2.0)) +
					0.6 * Math.sin(t * 6.1 + 2.3) +
					0.35 * Math.sin(t * 8.6 + 0.4));
			const churn = e * 1.8 * gust;
			for (let i = 1; i < LINE_CELLS - 1; i++) {
				const x = this.x(i) / this.span;
				const laplacian = (h[i - 1] - 2 * h[i] + h[i + 1]) / (dx * dx);
				const viscosity = (v[i - 1] - 2 * v[i] + v[i + 1]) / (dx * dx);
				let force = wind * (Math.sin(x * 9.0 - t * 1.9) + 0.7 * Math.sin(x * 15.0 + t * 2.6 + 1.3));
				force +=
					churn *
					(Math.sin(x * 5.0 - t * 3.3) +
						Math.sin(x * 7.5 + t * 4.4 + 1.9) +
						0.6 * Math.sin(x * 11.0 - t * 5.1 + 0.7));
				force += left * SOURCE[i] + right * SOURCE[LINE_CELLS - 1 - i];
				const value =
					(v[i] + STEP * (c2 * laplacian + 0.004 * this.span * viscosity + force)) * SPONGE[i];
				v[i] = Math.max(-8, Math.min(8, value));
			}
			for (let i = 1; i < LINE_CELLS - 1; i++)
				h[i] = Math.max(-LIMIT, Math.min(LIMIT, (h[i] + STEP * v[i]) * SETTLE[i]));
			h[0] = h[1];
			h[LINE_CELLS - 1] = h[LINE_CELLS - 2];
			for (let i = 2; i < LINE_CELLS - 2; i++) {
				this.cooldown[i] = Math.max(0, this.cooldown[i] - STEP);
				const peak = h[i] >= h[i - 1] && h[i] >= h[i + 1];
				const breaking = h[i] > BREAK && v[i] > 0;
				if (breaking) for (let j = i - 2; j <= i + 2; j++) v[j] *= 0.9;
				if (
					this.spray &&
					this.cooldown[i] === 0 &&
					peak &&
					((h[i] > 0.2 && v[i] > 0.85) || breaking) &&
					this.dropletCount < MAX_DROPLETS
				) {
					this.spawn(i, Math.max(v[i], 1.2), lift);
					for (let j = Math.max(0, i - 6); j <= Math.min(LINE_CELLS - 1, i + 6); j++)
						this.cooldown[j] = 0.05;
				}
			}
			this.moveDroplets(lift);
		}
		packWaveTexels(this.height, this.blur, this.blurNext, this.texels);
		this.version++;
	}

	private land(x: number, y: number, radius: number, fall: number) {
		const momentum = (radius / 0.05) ** 3 * fall;
		const strength = Math.min(0.5, 0.06 * momentum);
		if (strength < 0.005) return;
		const width = 0.1 + radius * 3;
		this.impulse(x, -strength, width);
		this.impulse(x - width * 2.2, strength * 0.25, width * 2);
		this.impulse(x + width * 2.2, strength * 0.25, width * 2);
		if (this.landings.length < MAX_LANDINGS * 3) this.landings.push(x, y, strength);
		const centre = ((x + this.span) / (2 * this.span)) * (LINE_CELLS - 1);
		const reach = ((width * 4.5) / (2 * this.span)) * (LINE_CELLS - 1);
		for (
			let i = Math.max(0, Math.floor(centre - reach));
			i <= Math.min(LINE_CELLS - 1, Math.ceil(centre + reach));
			i++
		)
			this.cooldown[i] = Math.max(this.cooldown[i], 0.6);
	}

	private moveDroplets(level: number) {
		const d = this.droplets;
		for (let n = 0; n < this.dropletCount;) {
			const o = n * DROPLET_STRIDE;
			const drag = Math.exp(-(0.012 / d[o + 3]) * STEP);
			d[o + 4] *= drag;
			d[o + 5] = d[o + 5] * drag - GRAVITY * STEP;
			d[o + 6] *= drag;
			d[o] += d[o + 4] * STEP;
			d[o + 1] += d[o + 5] * STEP;
			d[o + 2] += d[o + 6] * STEP;
			const surface = CREST_BASE + shapeCrest(this.at(d[o])) + level;
			const gone = Math.abs(d[o]) > this.span * 1.2;
			if (d[o + 5] < 0 && (d[o + 1] < surface || gone)) {
				const x = d[o];
				const radius = d[o + 3];
				const fall = -d[o + 5];
				const last = --this.dropletCount * DROPLET_STRIDE;
				d.copyWithin(o, last, last + DROPLET_STRIDE);
				if (!gone) this.land(x, surface - level, radius, fall);
				continue;
			}
			n++;
		}
	}
}
