import type { HomeData, PageShim } from '../types.ts';

export function setupInteractions(data: HomeData, sh: PageShim): void {
	const { setTimeout, IntersectionObserver } = sh;
	const F = data.F;

	const io = new IntersectionObserver(
		(es) => {
			es.forEach((e) => {
				if (e.isIntersecting) {
					e.target.classList.add('in');
					io.unobserve(e.target);
				}
			});
		},
		{ rootMargin: '0px 0px -10% 0px' }
	);
	document.querySelectorAll('[data-rise]').forEach((el) => io.observe(el));

	// FAQ: hanya satu jawaban terbuka dalam satu waktu
	document.querySelectorAll<HTMLButtonElement>('.qa button').forEach((b) => {
		b.addEventListener('click', () => {
			const li = b.parentElement;
			if (!li) return;
			const open = !li.classList.contains('open');
			document.querySelectorAll('.qa li.open').forEach((x) => {
				x.classList.remove('open');
				x.querySelector('button')?.setAttribute('aria-expanded', 'false');
			});
			if (open) {
				li.classList.add('open');
				b.setAttribute('aria-expanded', 'true');
			}
		});
	});

	const fact = document.getElementById('fact');
	const disc = document.getElementById('disc');
	const byId = (id: string) => document.getElementById(id);
	document.querySelectorAll<HTMLButtonElement>('.fruit').forEach((b) => {
		b.addEventListener('click', () => {
			const k = b.dataset.f;
			if (!k || k === window.ZJ.flavor || !F[k]) return;
			window.ZJ.flavor = k;
			document.querySelectorAll('.fruit').forEach((x) => {
				x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
			});
			const d = F[k];
			if (disc) disc.style.backgroundColor = d.disc;
			document.querySelector<HTMLElement>('.pick')?.style.setProperty('--tint', d.tint);
			fact?.classList.add('is-swapping');
			setTimeout(() => {
				const claim = byId('f-claim');
				if (claim) claim.textContent = d.c || '';
				const note = byId('f-note');
				if (note) note.textContent = d.t;
				byId('f-cta')?.setAttribute('href', `/menu/${data.slugs[k]}`);
				fact?.classList.remove('is-swapping');
			}, 180);
			document.querySelectorAll<HTMLImageElement>('.still[data-follow]').forEach((im) => {
				im.src = `/home/img/cup-${d.cup || k}.webp`;
			});
			window.ZJ.listeners.forEach((fn) => fn(k));
		});
	});
}

export function setupHeadingReveals(sh: PageShim): void {
	const hs = Array.from(
		document.querySelectorAll<HTMLElement>('#bukti-judul,#kental-judul,#pilih-judul,#menu-judul')
	);
	hs.forEach((h) => {
		h.removeAttribute('data-rise');
		const rawLines = h.innerHTML
			.split(/<br\b[^>]*>/i)
			.map((seg) => {
				const tmp = document.createElement('span');
				tmp.innerHTML = seg;
				return tmp.textContent?.trim() ?? '';
			})
			.filter(Boolean);
		h.setAttribute('aria-label', rawLines.join(' '));
		h.innerHTML = rawLines
			.map(
				(lineText, idx) =>
					`<span class="line"><span class="line-in" aria-hidden="true" style="--i:${idx}">${lineText}</span></span>`
			)
			.join('');
		h.classList.add('sp');
	});
	const io = new sh.IntersectionObserver(
		(es) => {
			es.forEach((e) => {
				if (e.isIntersecting) {
					e.target.classList.add('go');
					io.unobserve(e.target);
				}
			});
		},
		{ threshold: 0.25 }
	);
	hs.forEach((h) => io.observe(h));
}
