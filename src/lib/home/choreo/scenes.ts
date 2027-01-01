import type { PageShim } from '../types.ts';

function attachAmb(host: Element | null, cls: string, sh: PageShim): HTMLElement | null {
	if (!host) return null;
	const wrap = document.createElement('div');
	wrap.className = 'amb-wrap';
	wrap.setAttribute('aria-hidden', 'true');
	const layer = document.createElement('div');
	layer.className = `amb ${cls}`;
	wrap.appendChild(layer);
	host.insertBefore(wrap, host.firstChild);
	sh.onDestroy(() => wrap.remove());
	return layer;
}

function setupImagePredecoder(img: HTMLImageElement, sh: PageShim): void {
	const decodeQueue: HTMLImageElement[] = [img];
	let decoding = true;
	let decodeIdx = 0;
	const decodeNextIdle = () => {
		decoding = !sh.dead && decodeIdx < decodeQueue.length;
		if (!decoding) return;
		if (document.hidden || window.ZJ.lenis?.isSmooth) {
			sh.setTimeout(decodeNextIdle, 450);
			return;
		}
		const el = decodeQueue[decodeIdx++];
		if (!el) return decodeNextIdle();
		if (el.loading === 'lazy') el.loading = 'eager';
		const next = () => {
			if (typeof requestIdleCallback === 'function')
				requestIdleCallback(decodeNextIdle, { timeout: 1200 });
			else sh.setTimeout(decodeNextIdle, 180);
		};
		if (typeof el.decode === 'function') el.decode().then(next, next);
		else next();
	};
	const nearImages = new sh.IntersectionObserver(
		(entries) => {
			for (const entry of entries) {
				if (!entry.isIntersecting) continue;
				nearImages.unobserve(entry.target);
				if (entry.target instanceof HTMLImageElement) decodeQueue.push(entry.target);
			}
			if (!decoding && decodeIdx < decodeQueue.length) decodeNextIdle();
		},
		{ rootMargin: '1200px 0px' }
	);
	document.querySelectorAll('#sosial img, #pesan img, #footer-public img').forEach((el) => {
		nearImages.observe(el);
	});
	sh.setTimeout(decodeNextIdle, 120);
}

export function setupScenes(root: HTMLElement, sh: PageShim, reduce: boolean): void {
	const { addEventListener, requestAnimationFrame, docAdd, IntersectionObserver } = sh;
	const heroFound = document.querySelector<HTMLElement>('.hero');
	if (!heroFound) return;
	const hero: HTMLElement = heroFound;
	const h1 = hero.querySelector<HTMLElement>('h1');
	const h1a = h1?.querySelector<HTMLElement>('.a') ?? null;
	const h1b = h1?.querySelector<HTMLElement>('.b') ?? null;
	const copy = hero.querySelector<HTMLElement>('.hero-copy');
	const copySub = copy?.querySelector<HTMLElement>('.sub') ?? null;
	const copyActs = copy?.querySelector<HTMLElement>('.acts') ?? null;
	const zcrop = hero.querySelector<SVGElement>('.zcrop');
	const heroLights = (
		[
			[hero.querySelector<HTMLElement>('.light-base'), 12 / 1.32, 10 / 1.32],
			[hero.querySelector<HTMLElement>('.light-bounce'), 10 / 1.32, 8 / 1.32],
			[hero.querySelector<HTMLElement>('.light-fill'), -14 / 1.32, -12 / 1.32],
			[hero.querySelector<HTMLElement>('.light-halo'), 12 / 1.32, 8 / 1.32]
		] as Array<[HTMLElement | null, number, number]>
	).filter((entry): entry is [HTMLElement, number, number] => entry[0] !== null);

	const proof = document.getElementById('bukti');
	const proofPin = proof?.querySelector('.pin') ?? null;
	const pickEl = root.querySelector<HTMLElement>('.pick');
	const orderEl = root.querySelector<HTMLElement>('.order');
	const orderPin = orderEl?.querySelector('.order-pin') ?? null;
	const img = document.getElementById('etalase') as HTMLImageElement | null;
	const steps = Array.from(document.querySelectorAll('#steps li'));

	const ambPick = attachAmb(pickEl, 'amb-pick', sh);
	const ambProof = attachAmb(proofPin, 'amb-proof', sh);
	const ambOrder = attachAmb(orderPin || orderEl, 'amb-order', sh);
	if (reduce) return;

	const active = new Set<Element>();
	let pending = false;
	let pendingId = 0;
	let dirty = true;
	let geomDirty = true;
	let heroLayoutTop = 0;
	let heroLayoutH = innerHeight;
	let proofLayoutTop = 0;
	let proofLayoutH = 0;
	let imgOver = 0;
	let tx = 0;
	let ty = 0;
	let mx = 0;
	let my = 0;
	let lastHp = -1;
	let lastPp = -1;
	let lastAmbAt = 0;
	let lastSceneAt = 0;
	let lastH1Tr = '';
	let lastZcropTr = '';
	const clamp = (v: number) => Math.max(0, Math.min(1, v));
	const nativePan = CSS.supports('animation-timeline: view()');

	const measureScenes = () => {
		geomDirty = false;
		// #atas itu position:sticky, jadi top saat tidak sticky diturunkan dari root.
		heroLayoutTop = root.getBoundingClientRect().top + scrollY;
		heroLayoutH = hero.offsetHeight || innerHeight;
		if (proof) {
			proofLayoutTop = proof.offsetTop;
			proofLayoutH = proof.offsetHeight;
		}
		imgOver = img ? Math.max(0, img.offsetWidth - innerWidth) : 0;
	};
	const wake = () => {
		if (pending || document.hidden || window.ZJ.lenis?.isSmooth) return;
		pending = true;
		pendingId = requestAnimationFrame(scenes);
	};
	const invalidate = () => {
		dirty = true;
		wake();
	};
	const invalidateGeom = () => {
		geomDirty = true;
		dirty = true;
		wake();
	};

	window.ZJ.wakeScenes = invalidate;
	window.ZJ.syncScenes = (now: number) => {
		if (document.hidden) return;
		if (pendingId) {
			window.cancelAnimationFrame(pendingId);
			pendingId = 0;
			pending = false;
		}
		dirty = true;
		scenes(now);
	};

	function scenes(now: number) {
		pending = false;
		pendingId = 0;
		const heroLive = active.has(hero) && !window.ZJ.passed?.atas;
		const proofLive = !!proof && active.has(proof);
		const pickLive = !!pickEl && active.has(pickEl);
		const orderLive = !!orderEl && active.has(orderEl);
		// Cahaya latar di section foto diam di HP supaya gulir tidak berebut waktu gambar.
		const proofGlow = proofLive && innerWidth > 820;
		let scrollUpdated = false;
		if (geomDirty) measureScenes();
		if (dirty) {
			dirty = false;
			const sy = scrollY;
			if (heroLive && heroLayoutH > 0) {
				const hrTop = hero.classList.contains('stk')
					? Math.max(Math.min(0, innerHeight - heroLayoutH), heroLayoutTop - sy)
					: heroLayoutTop - sy;
				const hp = clamp(-hrTop / (heroLayoutH * 0.7));
				if (Math.abs(hp - lastHp) > 0.0005) {
					lastHp = hp;
					scrollUpdated = true;
					const split = `${(hp * hp * 34).toFixed(2)}vw`;
					if (h1a) h1a.style.translate = `-${split} 0`;
					if (h1b) h1b.style.translate = `${split} 0`;
					const fade = String(Math.max(0, 1 - hp * 1.4));
					if (copySub) copySub.style.opacity = fade;
					if (copyActs) copyActs.style.opacity = fade;
				}
			}
			if (proofLive && proofLayoutH > 0 && img) {
				const distance = proofLayoutH - innerHeight;
				const pp = distance > 0 ? clamp((sy - proofLayoutTop) / distance) : 0;
				if (Math.abs(pp - lastPp) > 0.0005) {
					lastPp = pp;
					if (!nativePan || innerWidth > 820)
						img.style.transform = `translate3d(${(-pp * imgOver).toFixed(1)}px,0,0)`;
					steps.forEach((li, i) => li.classList.toggle('on', pp >= i / 3 - 0.02));
				}
			}
		}
		if (!heroLive && !proofGlow && !pickLive && !orderLive) return;
		if (window.ZJ.lenis?.isSmooth) return;

		const pointerSettled = Math.abs(tx - mx) < 0.002 && Math.abs(ty - my) < 0.002;
		if (!scrollUpdated && pointerSettled && now - lastAmbAt < 48) {
			wake();
			return;
		}
		lastAmbAt = now;
		const sdt = lastSceneAt ? Math.min(0.05, Math.max(0.001, (now - lastSceneAt) / 1000)) : 1 / 60;
		lastSceneAt = now;
		const ptrEase = 1 - Math.exp(-5.0 * sdt);
		mx += (tx - mx) * ptrEase;
		my += (ty - my) * ptrEase;
		const tt = now / 1000;
		const gx = mx * 1.2 + Math.sin(tt * 0.31) * 0.45;
		const gy = my * 1.2 + Math.cos(tt * 0.23) * 0.45;
		if (heroLive && hero) {
			for (let li = 0; innerWidth > 820 && li < heroLights.length; li++) {
				const [el, kx, ky] = heroLights[li];
				el.style.transform = `translate3d(${(gx * kx).toFixed(2)}%,${(gy * ky).toFixed(2)}%,0)`;
			}
			const nextH1Tr = `${(mx * -14).toFixed(2)}px ${(my * -8).toFixed(2)}px`;
			if (h1 && nextH1Tr !== lastH1Tr) {
				lastH1Tr = nextH1Tr;
				h1.style.translate = nextH1Tr;
			}
			if (zcrop) {
				const hpPos = lastHp > 0 ? lastHp : 0;
				const nextZcropTr = `${(mx * 46).toFixed(2)}px ${(my * 30 + hpPos * 120).toFixed(2)}px`;
				if (nextZcropTr !== lastZcropTr) {
					lastZcropTr = nextZcropTr;
					zcrop.style.translate = nextZcropTr;
				}
			}
		}
		if (pickLive && ambPick)
			ambPick.style.transform = `translate3d(${(gx * 4.6875).toFixed(2)}%,0,0)`;
		if (proofGlow && ambProof)
			ambProof.style.transform = `translate3d(${(gx * -7.8125).toFixed(2)}%,0,0)`;
		if (orderLive && ambOrder)
			ambOrder.style.transform = `translate3d(${(gx * 4.6875).toFixed(2)}%,0,0)`;
		wake();
	}

	const visible = new IntersectionObserver((entries) => {
		entries.forEach((entry) => {
			if (entry.isIntersecting) active.add(entry.target);
			else active.delete(entry.target);
		});
		invalidate();
	});
	const layout = new ResizeObserver(invalidateGeom);
	sh.onDestroy(() => layout.disconnect());
	[hero, proof, pickEl, orderEl, img]
		.filter((el): el is HTMLElement => !!el)
		.forEach((el) => {
			if (el !== img) visible.observe(el);
			layout.observe(el);
		});
	if (img) {
		img.addEventListener('load', invalidateGeom);
		setupImagePredecoder(img, sh);
	}
	addEventListener(
		'scroll',
		() => {
			if (window.ZJ.lenis?.isSmooth) return;
			if ((active.has(hero) && !window.ZJ.passed?.atas) || (proof && active.has(proof))) {
				invalidate();
			}
		},
		{ passive: true }
	);
	addEventListener('resize', invalidateGeom);
	addEventListener('load', invalidateGeom);
	docAdd('visibilitychange', invalidate);
	addEventListener(
		'pointermove',
		(e) => {
			const pe = e as PointerEvent;
			tx = pe.clientX / innerWidth - 0.5;
			ty = pe.clientY / innerHeight - 0.5;
		},
		{ passive: true }
	);
}
