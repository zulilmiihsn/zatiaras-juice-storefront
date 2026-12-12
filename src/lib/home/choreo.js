/* eslint-disable */
/* Gerak beranda (hero, cup yang berpindah, Z-Flow, scroll). Dibawa dari prototipe 3D; semua
   pendengar, timer, dan observer lewat `sh` supaya berhenti rapi saat halaman ditinggalkan. */
import Lenis from 'lenis';

export function startChoreo(root, data, sh) {
	const {
		addEventListener,
		requestAnimationFrame,
		setTimeout,
		setInterval,
		docAdd,
		IntersectionObserver
	} = sh;

	(function () {
		root.classList.add('js');
		var still = /[?&]still=([a-z]+)/.exec(location.search);
		var reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
		var phone = innerWidth <= 820;
		var c = navigator.connection || {};
		var light =
			!still &&
			(c.saveData ||
				/2g/.test(c.effectiveType || '') ||
				(navigator.deviceMemory && navigator.deviceMemory < 4) ||
				(phone && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
				location.hash === '#ringan');

		if (still) root.classList.add('stillmode');
		window.ZJ = {
			reduce: reduce,
			flavor: 'alpukat',
			listeners: [],
			light: light,
			still: still && still[1]
		};

		if (!reduce && !still) {
			var lenis = new Lenis({ lerp: 0.115, wheelMultiplier: 0.95 });
			window.ZJ.lenis = lenis;
			sh.onDestroy(function () {
				try {
					lenis.destroy();
				} catch (e) {}
				delete window.ZJ.lenis;
			});
			var scrollFrame = false;
			function wakeScroll(ev) {
				if (ev && ev.deltaY === 0 && !lenis.isSmooth) return;
				if (scrollFrame) return;
				scrollFrame = true;
				requestAnimationFrame(function raf(t) {
					lenis.raf(t);
					if (window.ZJ.syncWipe) window.ZJ.syncWipe();
					if (window.ZJ.syncScenes) window.ZJ.syncScenes(t);
					if (window.ZJ.syncCup) window.ZJ.syncCup(t);
					if (window.ZJ.cup3d && window.ZJ.cup3d.sync) window.ZJ.cup3d.sync(t);
					scrollFrame = lenis.isSmooth;
					if (scrollFrame) requestAnimationFrame(raf);
				});
			}
			window.ZJ.wakeScroll = wakeScroll;
			lenis.on('virtual-scroll', wakeScroll);
			root.querySelectorAll('a[href^="#"]').forEach(function (a) {
				a.addEventListener('click', function (e) {
					var id = a.getAttribute('href');
					var el = id.length > 1 && document.querySelector(id);
					if (el) {
						e.preventDefault();
						wakeScroll();
						lenis.scrollTo(el, { duration: 1.4 });
					}
				});
			});
		}

		var io = new IntersectionObserver(
			function (es) {
				es.forEach(function (e) {
					if (e.isIntersecting) {
						e.target.classList.add('in');
						io.unobserve(e.target);
					}
				});
			},
			{ rootMargin: '0px 0px -10% 0px' }
		);
		document.querySelectorAll('[data-rise]').forEach(function (el) {
			io.observe(el);
		});
		setTimeout(function () {
			root.classList.add('ready');
		}, 150);

		var F = data.F;
		// ── hero: four approved messages take turns ──
		var SL = data.hero;
		var heroEl = document.getElementById('atas'),
			hh1 = document.getElementById('judul'),
			dots = [].slice.call(heroEl.querySelectorAll('.dots button')),
			cur = 0,
			timer = null,
			DUR = 7000,
			heroHeight = heroEl.offsetHeight || innerHeight;
		window.ZJ.heroHeight = heroHeight;
		var heroSizeObserver = new ResizeObserver(function () {
			heroHeight = heroEl.offsetHeight || innerHeight;
			window.ZJ.heroHeight = heroHeight;
		});
		heroSizeObserver.observe(heroEl);
		sh.onDestroy(function () {
			heroSizeObserver.disconnect();
		});
		function heroCup(now) {
			if (window.ZJ.cup3d && window.ZJ.cup3d.ready) {
				var inHero = scrollY < heroHeight * 0.5;
				window.ZJ.cup3d.flavor(inHero ? SL[cur].k : window.ZJ.flavor, !!now, true);
			}
		}
		var BERRY = { base: '#B80057', deep: '#6E0034' };
		var PAL = [
			{ base: '#D6006C', deep: '#6E0034' },
			{ base: '#C04A10', deep: '#7F2606' },
			{ base: '#C42440', deep: '#7E0C24' }
		];
		function show(i) {
			if (i === cur) return;
			var s = SL[i];
			var sp = window.ZJ.splash;
			if (!reduce && sp && sp.busy) return;
			dots.forEach(function (d, j) {
				d.setAttribute('aria-current', j === i ? 'true' : 'false');
			});
			if (reduce) {
				cur = i;
				apply(s);
				return;
			}
			if (
				sp &&
				scrollY < 8 &&
				sp.run(PAL[i] || BERRY, function () {
					heroEl.classList.add('snap');
					cur = i;
					apply(s, true);
					void heroEl.offsetWidth;
					requestAnimationFrame(function () {
						requestAnimationFrame(function () {
							heroEl.classList.remove('snap');
						});
					});
				})
			)
				return;
			heroEl.classList.add('swap');
			setTimeout(function () {
				cur = i;
				apply(s);
				heroEl.classList.remove('swap');
			}, 380);
		}
		function apply(s, now) {
			heroEl.dataset.s = String(cur);
			document.getElementById('hero-tagline').textContent = s.n;
			heroCup(now);
		}
		function next() {
			show((cur + 1) % SL.length);
		}
		function play() {
			clearInterval(timer);
			if (reduce) return;
			timer = setInterval(function () {
				if (!heroEl.classList.contains('paused') && scrollY < 8) next();
			}, DUR);
		}
		dots.forEach(function (d, i) {
			d.addEventListener('click', function () {
				show(i);
				play();
			});
		});
		heroEl.addEventListener('pointerenter', function (e) {
			if (e.pointerType === 'mouse') heroEl.classList.add('paused');
		});
		heroEl.addEventListener('pointerleave', function () {
			heroEl.classList.remove('paused');
		});
		heroEl.addEventListener('focusin', function () {
			heroEl.classList.add('paused');
		});
		heroEl.addEventListener('focusout', function () {
			heroEl.classList.remove('paused');
		});
		docAdd('visibilitychange', function () {
			heroEl.classList.toggle('paused', document.hidden);
		});
		var wasIn = true;
		addEventListener(
			'scroll',
			function () {
				if (scrollY >= 8 && window.ZJ.splash) window.ZJ.splash.cancel();
				var inHero = scrollY < heroHeight * 0.5;
				if (inHero !== wasIn) {
					wasIn = inHero;
					heroCup();
				}
			},
			{ passive: true }
		);
		play();

		// FAQ: one answer open at a time
		document.querySelectorAll('.qa button').forEach(function (b) {
			b.addEventListener('click', function () {
				var li = b.parentNode,
					open = !li.classList.contains('open');
				document.querySelectorAll('.qa li.open').forEach(function (x) {
					x.classList.remove('open');
					x.querySelector('button').setAttribute('aria-expanded', 'false');
				});
				if (open) {
					li.classList.add('open');
					b.setAttribute('aria-expanded', 'true');
				}
			});
		});

		var fact = document.getElementById('fact'),
			disc = document.getElementById('disc');
		function $(id) {
			return document.getElementById(id);
		}
		document.querySelectorAll('.fruit').forEach(function (b) {
			b.addEventListener('click', function () {
				var k = b.dataset.f;
				if (k === window.ZJ.flavor) return;
				window.ZJ.flavor = k;
				document.querySelectorAll('.fruit').forEach(function (x) {
					x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
				});
				var d = F[k];
				disc.style.backgroundColor = d.disc;
				document.querySelector('.pick').style.setProperty('--tint', d.tint);
				fact.classList.add('is-swapping');
				setTimeout(function () {
					var claim = $('f-claim');
					if (claim) claim.textContent = d.c || '';
					var note = $('f-note');
					if (note) note.textContent = d.t;
					$('f-cta').setAttribute('href', '/menu/' + data.slugs[k]);
					fact.classList.remove('is-swapping');
				}, 180);
				document.querySelectorAll('.still[data-follow]').forEach(function (im) {
					im.src = '/home/img/cup-' + (F[k].cup || k) + '.webp';
				});
				window.ZJ.listeners.forEach(function (fn) {
					fn(k);
				});
			});
		});

		// ── scroll scenes: read positions once per frame, write only GPU transforms/opacity/classes ──
		var hero = document.querySelector('.hero'),
			h1 = hero.querySelector('h1'),
			h1a = h1 && h1.querySelector('.a'),
			h1b = h1 && h1.querySelector('.b'),
			copy = hero.querySelector('.hero-copy'),
			copySub = copy && copy.querySelector('.sub'),
			copyActs = copy && copy.querySelector('.acts'),
			zcrop = hero.querySelector('.zcrop'),
			heroLights = [
				[hero.querySelector('.light-base'), 12 / 1.32, 10 / 1.32],
				[hero.querySelector('.light-bounce'), 10 / 1.32, 8 / 1.32],
				[hero.querySelector('.light-fill'), -14 / 1.32, -12 / 1.32],
				[hero.querySelector('.light-halo'), 12 / 1.32, 8 / 1.32]
			].filter(function (entry) {
				return !!entry[0];
			});
		var proof = document.getElementById('bukti'),
			proofPin = proof && proof.querySelector('.pin'),
			pickEl = root.querySelector('.pick'),
			orderEl = root.querySelector('.order'),
			orderPin = orderEl && orderEl.querySelector('.order-pin'),
			img = document.getElementById('etalase'),
			steps = [].slice.call(document.querySelectorAll('#steps li'));
		function attachAmb(host, cls) {
			if (!host) return null;
			var wrap = document.createElement('div');
			wrap.className = 'amb-wrap';
			wrap.setAttribute('aria-hidden', 'true');
			var layer = document.createElement('div');
			layer.className = 'amb ' + cls;
			wrap.appendChild(layer);
			host.insertBefore(wrap, host.firstChild);
			sh.onDestroy(function () {
				wrap.remove();
			});
			return layer;
		}
		var ambPick = attachAmb(pickEl, 'amb-pick'),
			ambProof = attachAmb(proofPin, 'amb-proof'),
			ambOrder = attachAmb(orderPin || orderEl, 'amb-order');
		if (reduce) return;

		var active = new Set();
		var pending = false,
			pendingId = 0,
			dirty = true,
			geomDirty = true,
			heroLayoutTop = 0,
			heroLayoutH = innerHeight,
			proofLayoutTop = 0,
			proofLayoutH = 0,
			imgOver = 0,
			tx = 0,
			ty = 0,
			mx = 0,
			my = 0,
			lastHp = -1,
			lastPp = -1,
			lastAmbAt = 0,
			lastSceneAt = 0,
			lastH1Tr = '',
			lastZcropTr = '';
		var clamp = function (v) {
			return Math.max(0, Math.min(1, v));
		};
		function measureScenes() {
			geomDirty = false;
			// #atas is position:sticky so hero.offsetTop reflects current sticky scrollY; derive unstuck top from root.
			heroLayoutTop = root.getBoundingClientRect().top + scrollY;
			heroLayoutH = hero.offsetHeight || innerHeight;
			if (proof) {
				proofLayoutTop = proof.offsetTop;
				proofLayoutH = proof.offsetHeight;
			}
			imgOver = img ? Math.max(0, img.offsetWidth - innerWidth) : 0;
		}
		function wake() {
			if (pending || document.hidden) return;
			pending = true;
			pendingId = requestAnimationFrame(scenes);
		}
		function invalidate() {
			dirty = true;
			wake();
		}
		function invalidateGeom() {
			geomDirty = true;
			dirty = true;
			wake();
		}
		window.ZJ.wakeScenes = invalidate;
		window.ZJ.syncScenes = function (now) {
			if (document.hidden) return;
			if (pendingId) {
				window.cancelAnimationFrame(pendingId);
				pendingId = 0;
				pending = false;
			}
			dirty = true;
			scenes(now);
		};

		function scenes(now) {
			pending = false;
			pendingId = 0;
			var heroLive = active.has(hero) && !(window.ZJ.passed && window.ZJ.passed.atas);
			var proofLive = active.has(proof);
			var pickLive = active.has(pickEl);
			var orderLive = active.has(orderEl);
			var scrollUpdated = false;
			if (geomDirty) measureScenes();
			if (dirty) {
				dirty = false;
				var sy = scrollY;
				if (heroLive && heroLayoutH > 0) {
					var hrTop = hero.classList.contains('stk')
						? Math.max(Math.min(0, innerHeight - heroLayoutH), heroLayoutTop - sy)
						: heroLayoutTop - sy;
					var hp = clamp(-hrTop / (heroLayoutH * 0.7));
					if (Math.abs(hp - lastHp) > 0.0005) {
						lastHp = hp;
						scrollUpdated = true;
						var split = (hp * hp * 34).toFixed(2) + 'vw';
						if (h1a) h1a.style.translate = '-' + split + ' 0';
						if (h1b) h1b.style.translate = split + ' 0';
						var fade = String(Math.max(0, 1 - hp * 1.4));
						if (copySub) copySub.style.opacity = fade;
						if (copyActs) copyActs.style.opacity = fade;
					}
				}
				if (proofLive && proofLayoutH > 0) {
					var distance = proofLayoutH - innerHeight;
					var pp = distance > 0 ? clamp((sy - proofLayoutTop) / distance) : 0;
					if (Math.abs(pp - lastPp) > 0.0005) {
						lastPp = pp;
						img.style.transform = 'translate3d(' + (-pp * imgOver).toFixed(1) + 'px,0,0)';
						steps.forEach(function (li, i) {
							li.classList.toggle('on', pp >= i / 3 - 0.02);
						});
					}
				}
			}
			if (!heroLive && !proofLive && !pickLive && !orderLive) return;

			var pointerSettled = Math.abs(tx - mx) < 0.002 && Math.abs(ty - my) < 0.002;
			if (!scrollUpdated && pointerSettled && now - lastAmbAt < 48) {
				wake();
				return;
			}
			lastAmbAt = now;
			var sdt = lastSceneAt ? Math.min(0.05, Math.max(0.001, (now - lastSceneAt) / 1000)) : 1 / 60;
			lastSceneAt = now;
			var ptrEase = 1 - Math.exp(-5.0 * sdt);
			mx += (tx - mx) * ptrEase;
			my += (ty - my) * ptrEase;
			var tt = now / 1000;
			var gx = mx * 1.2 + Math.sin(tt * 0.31) * 0.45;
			var gy = my * 1.2 + Math.cos(tt * 0.23) * 0.45;
			if (heroLive) {
				for (var li = 0; li < heroLights.length; li++) {
					var item = heroLights[li];
					item[0].style.transform =
						'translate3d(' + (gx * item[1]).toFixed(2) + '%,' + (gy * item[2]).toFixed(2) + '%,0)';
				}
				var nextH1Tr = (mx * -14).toFixed(2) + 'px ' + (my * -8).toFixed(2) + 'px';
				if (nextH1Tr !== lastH1Tr) {
					lastH1Tr = nextH1Tr;
					h1.style.translate = nextH1Tr;
				}
				if (zcrop) {
					var sy = lastHp > 0 ? lastHp : 0;
					var nextZcropTr = (mx * 46).toFixed(2) + 'px ' + (my * 30 + sy * 120).toFixed(2) + 'px';
					if (nextZcropTr !== lastZcropTr) {
						lastZcropTr = nextZcropTr;
						zcrop.style.translate = nextZcropTr;
					}
				}
			}
			if (pickLive && ambPick) {
				ambPick.style.transform = 'translate3d(' + (gx * 4.6875).toFixed(2) + '%,0,0)';
			}
			if (proofLive && ambProof) {
				ambProof.style.transform = 'translate3d(' + (gx * -7.8125).toFixed(2) + '%,0,0)';
			}
			if (orderLive && ambOrder) {
				ambOrder.style.transform = 'translate3d(' + (gx * 4.6875).toFixed(2) + '%,0,0)';
			}
			wake();
		}

		var visible = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (entry.isIntersecting) active.add(entry.target);
				else active.delete(entry.target);
			});
			invalidate();
		});
		var layout = new ResizeObserver(invalidateGeom);
		sh.onDestroy(function () {
			layout.disconnect();
		});
		[hero, proof, pickEl, orderEl, img].filter(Boolean).forEach(function (el) {
			if (el !== img) visible.observe(el);
			layout.observe(el);
		});
		if (img) img.addEventListener('load', invalidateGeom);
		addEventListener(
			'scroll',
			function () {
				if ((active.has(hero) && !(window.ZJ.passed && window.ZJ.passed.atas)) || active.has(proof))
					invalidate();
			},
			{ passive: true }
		);
		addEventListener('resize', invalidateGeom);
		addEventListener('load', invalidateGeom);
		docAdd('visibilitychange', invalidate);
		addEventListener(
			'pointermove',
			function (e) {
				tx = e.clientX / innerWidth - 0.5;
				ty = e.clientY / innerHeight - 0.5;
			},
			{ passive: true }
		);
	})();

	/* the cup: rendered photos (Blender model + realism pass), moved between the places the page leaves for it */
	(function () {
		var ZJ = window.ZJ,
			fx = document.getElementById('cupfx'),
			A = document.getElementById('cupA'),
			B = document.getElementById('cupB');
		var IW = 543,
			IH = 900,
			isPhone = function () {
				return innerWidth <= 820;
			};
		var slots = [];
		function collect() {
			slots = [].slice
				.call(document.querySelectorAll('[data-slot]'))
				.filter(function (el) {
					return !(isPhone() && el.dataset.desktop === 'only');
				})
				.map(function (el) {
					return {
						el: el,
						sec: (el.closest('section') || {}).id || '',
						tilt: +el.dataset.tilt || 0,
						show: el.hasAttribute('data-hide') ? 0 : 1,
						jump: el.hasAttribute('data-jump')
					};
				});
		}
		collect();
		addEventListener('resize', collect);
		// flavour swap: fade the new photo in over the old one
		var cur = 'alpukat',
			fading = false;
		ZJ.listeners.push(function (k) {
			if (ZJ.cup3d) ZJ.cup3d.flavor(k);
			if (k === cur) return;
			cur = k;
			B.style.transition = 'none';
			B.style.opacity = '0';
			B.src = '/home/img/cup-' + ((data.F[k] && data.F[k].cup) || k) + '.webp';
			var go = function () {
				requestAnimationFrame(function () {
					B.style.transition = 'opacity .45s cubic-bezier(.2,.7,.1,1)';
					B.style.opacity = '1';
					kick = ZJ.reduce ? 0 : 1;
					setTimeout(function () {
						A.src = B.src;
						B.style.transition = 'none';
						B.style.opacity = '0';
					}, 480);
				});
			};
			if (B.complete) go();
			else B.onload = go;
		});
		B.style.opacity = '0';
		var ease = function (t) {
				return t * t * (3 - 2 * t);
			},
			lerp = function (a, b, t) {
				return a + (b - a) * t;
			};
		var px = 0,
			py = 0,
			spx = 0,
			spy = 0,
			lastY = scrollY,
			wob = 0,
			wobV = 0,
			kick = 0,
			lastCupAt = 0,
			t0 = performance.now();
		addEventListener(
			'pointermove',
			function (e) {
				px = e.clientX / innerWidth - 0.5;
				py = e.clientY / innerHeight - 0.5;
			},
			{ passive: true }
		);
		var cupClip = root.querySelector('#cupclip'),
			cupCanvas = root.querySelector('#cup3d'),
			thick = root.querySelector('#kental'),
			menuSection = root.querySelector('#menu');
		var pending = false,
			pendingId = 0,
			staticGeom = null,
			geometry = null,
			lastMeasureY,
			lastPassed,
			lastOpacity = -1,
			lastTransform = '';
		function wake() {
			if (pending || document.hidden) return;
			pending = true;
			pendingId = requestAnimationFrame(frame);
		}
		// If the model loads after this scene has gone idle, give it the current placement.
		ZJ.wakeCup = wake;
		ZJ.syncCup = function (now) {
			if (document.hidden) return;
			if (pendingId) {
				window.cancelAnimationFrame(pendingId);
				pendingId = 0;
				pending = false;
			}
			frame(now);
		};
		function invalidate() {
			staticGeom = null;
			geometry = null;
			wake();
		}
		var layout = new ResizeObserver(invalidate);
		layout.observe(root);
		slots.forEach(function (slot) {
			layout.observe(slot.el);
		});
		sh.onDestroy(function () {
			layout.disconnect();
		});
		addEventListener('scroll', wake, { passive: true });
		addEventListener('resize', invalidate);
		addEventListener('load', invalidate);
		docAdd('visibilitychange', invalidate);

		// Cache document-space coordinates on resize/layout so scrolling performs ZERO getBoundingClientRect calls.
		function measureStatic(vh, sy) {
			var heroEl = document.getElementById('atas');
			var heroRect = heroEl ? heroEl.getBoundingClientRect() : null;
			var heroH = heroEl ? heroEl.offsetHeight || vh : vh;
			var proofEl = document.getElementById('bukti');
			var snBySec = {};
			var offNow = function (id) {
				if (!ZJ.native) return 0;
				var e = document.getElementById(id),
					sn = e && e.previousElementSibling;
				if (!sn || !e.classList.contains('zjw')) return 0;
				var nt = sn.getBoundingClientRect().top;
				snBySec[id] = nt + sy;
				return nt >= vh ? -vh : nt > 0 ? -nt : 0;
			};
			var menuRect = menuSection ? menuSection.getBoundingClientRect() : null;
			var menuH = menuSection ? menuSection.offsetHeight || vh : vh;
			var menuAbsBottom =
				ZJ.wipeSentinels && ZJ.wipeSentinels.menu
					? ZJ.wipeSentinels.menu
					: menuRect
						? menuRect.bottom + sy
						: 0;
			var menuAbsTop = menuAbsBottom - menuH;
			var offs = {};
			var list = slots.map(function (s) {
				var r = s.el.getBoundingClientRect();
				var o = offs[s.sec];
				if (o === undefined) o = offs[s.sec] = offNow(s.sec);
				var isStickyHero =
					s.sec === 'atas' &&
					heroRect &&
					(heroEl.classList.contains('stk') || getComputedStyle(heroEl).position === 'sticky');
				var isStickyMenu =
					s.sec === 'menu' &&
					menuRect &&
					(menuSection.classList.contains('stk') ||
						getComputedStyle(menuSection).position === 'sticky');
				return {
					sec: s.sec,
					tilt: s.tilt,
					show: s.show,
					jump: s.jump,
					stickyHero: !!isStickyHero,
					stickyMenu: !!isStickyMenu,
					inSecTop: isStickyHero ? r.top - heroRect.top : isStickyMenu ? r.top - menuRect.top : 0,
					absTop: r.top - o + sy,
					absBottom: r.bottom - o + sy,
					cx: r.left + r.width / 2,
					absCy: r.top + r.height / 2 - o + sy,
					h: r.height
				};
			});
			return {
				heroH: heroH,
				// #atas is position:sticky so heroEl.offsetTop reflects current sticky scrollY; derive unstuck top from root.
				heroAbsTop: root.getBoundingClientRect().top + sy,
				menuH: menuH,
				menuAbsTop: menuAbsTop,
				proofAbsTop: proofEl ? proofEl.getBoundingClientRect().top + sy : heroH,
				snBySec: snBySec,
				slots: list,
				menuAbsBottom: menuAbsBottom,
				thickAbsTop: thick.getBoundingClientRect().top + sy
			};
		}

		function measure(vh, sy) {
			if (!staticGeom) staticGeom = measureStatic(vh, sy);
			if (staticGeom.menuAbsBottom - sy < 0) return { pastMenu: true };
			var heroMinTop = Math.min(0, vh - staticGeom.heroH);
			var heroTop = Math.max(heroMinTop, staticGeom.heroAbsTop - sy);
			var menuMinTop = Math.min(0, vh - staticGeom.menuH);
			var menuTop = Math.max(menuMinTop, staticGeom.menuAbsTop - sy);
			var R = [];
			for (var i = 0; i < staticGeom.slots.length; i++) {
				var s = staticGeom.slots[i];
				if (ZJ.passed && ZJ.passed[s.sec]) continue;
				var top, bottom, cy, vcy;
				if (s.stickyHero) {
					top = heroTop + s.inSecTop;
					bottom = top + s.h;
					cy = top + s.h * 0.5;
					vcy = cy;
				} else if (s.stickyMenu) {
					top = menuTop + s.inSecTop;
					bottom = top + s.h;
					cy = top + s.h * 0.5;
					vcy = cy;
				} else {
					top = s.absTop - sy;
					bottom = s.absBottom - sy;
					cy = s.absCy - sy;
					var o = 0;
					if (ZJ.native && staticGeom.snBySec[s.sec] !== undefined) {
						var nt = staticGeom.snBySec[s.sec] - sy;
						o = nt >= vh ? -vh : nt > 0 ? -nt : 0;
					}
					vcy = cy + o;
				}
				R.push({
					sec: s.sec,
					tilt: s.tilt,
					show: s.show,
					jump: s.jump,
					top: top,
					bottom: bottom,
					cx: s.cx,
					cy: cy,
					vcy: vcy,
					h: s.h
				});
			}
			return {
				slots: R,
				thickTop: staticGeom.thickAbsTop - sy,
				proofTop: staticGeom.proofAbsTop - sy,
				heroH: staticGeom.heroH
			};
		}

		function frame(now) {
			pending = false;
			pendingId = 0;
			var vh = innerHeight,
				c = vh * 0.5,
				y = scrollY;
			if (!staticGeom) staticGeom = measureStatic(vh, y);
			if (!ZJ.wipeActive) {
				ZJ.passed = ZJ.passed || {};
				ZJ.passed.atas = y >= staticGeom.heroH;
			}
			var passed = (ZJ.passed && ZJ.passed.atas ? 1 : 0) | (ZJ.passed && ZJ.passed.menu ? 2 : 0);
			if (!geometry || y !== lastMeasureY || passed !== lastPassed) {
				lastMeasureY = y;
				lastPassed = passed;
				geometry = measure(vh, y);
			}
			// Below the last product scene, the cup has already reached an invisible slot.
			if (geometry.pastMenu) {
				if (lastOpacity !== 0) {
					fx.style.opacity = '0';
					if (ZJ.cup3d?.ready) ZJ.cup3d.place(0, 0, 0, 0, 0);
					lastOpacity = 0;
				}
				lastY = y;
				wob = wobV = 0;
				return;
			}
			var R = geometry.slots;
			var a = R[0],
				b = R[0],
				t = 0,
				i;
			if (c >= R[R.length - 1].cy) {
				a = b = R[R.length - 1];
			} else if (c > R[0].cy) {
				for (i = 0; i < R.length - 1; i++) {
					if (c >= R[i].cy && c <= R[i + 1].cy) {
						a = R[i];
						b = R[i + 1];
						t = (c - a.cy) / (b.cy - a.cy);
						break;
					}
				}
			}
			var cx, cy, h, tilt, show;
			if (b.jump && a !== b) {
				var s = a.bottom > -40 ? a : b;
				cx = s.cx;
				cy = s.cy;
				h = s.h;
				tilt = s.tilt;
				show = s.show;
			} else {
				var e = ZJ.reduce ? (t < 0.5 ? 0 : 1) : ease(t);
				cx = lerp(a.cx, b.cx, e);
				cy = lerp(a.cy, b.cy, e);
				h = lerp(a.h, b.h, e);
				tilt = lerp(a.tilt, b.tilt, e);
				show = lerp(a.show, b.show, e);
			}
			var clip = '',
				wiped = false,
				wp = ZJ.wipe,
				vhh = vh;
			// 1) Z-Flow wipe: the old cup stays where it is and is swallowed by the edge; a cup that belongs to the new scene is uncovered by it
			if (wp) {
				var Pid = { bukti: 'atas', outlet: 'menu', pesan: 'outlet' }[wp.n],
					cp = null,
					cn = null,
					i2;
				for (i2 = 0; i2 < R.length; i2++) {
					var q2 = R[i2];
					if (q2.show < 1) continue;
					if (q2.sec === Pid && (!cp || Math.abs(q2.cy - c) < Math.abs(cp.cy - c))) cp = q2;
					if (q2.sec === wp.n && (!cn || Math.abs(q2.cy - c) < Math.abs(cn.cy - c))) cn = q2;
				}
				var F = ZJ.FLOW,
					W = innerWidth;
				var edge = function (x) {
					var u = Math.max(0, Math.min(1, x / W)) * 32,
						k = Math.min(31, Math.floor(u)),
						f = u - k;
					return (1 - wp.e) * (wp.vh + wp.A) - wp.A * (1 - (F[k] + (F[k + 1] - F[k]) * f));
				};
				var maxEdge = function (o) {
					var m = -1e9;
					for (var d = -2; d <= 2; d++) m = Math.max(m, edge(o.cx + d * o.h * 0.15));
					return m;
				};
				var poly = function (above) {
					var pts = [],
						k;
					for (k = 0; k <= 32; k++)
						pts.push(((k / 32) * W).toFixed(1) + 'px ' + edge((k / 32) * W).toFixed(1) + 'px');
					return above
						? 'polygon(0 0,' + W + 'px 0,' + pts.slice().reverse().join(',') + ')'
						: 'polygon(' + pts.join(',') + ',' + W + 'px ' + vh * 3 + 'px,0 ' + vh * 3 + 'px)';
				};
				if (cp) {
					cp = {
						sec: cp.sec,
						cx: cp.cx,
						cy: cp.cy + wp.e * cp.h * 0.55,
						h: cp.h,
						tilt: cp.tilt + wp.e * -5,
						show: cp.show
					};
				} /* sinks down while the edge eats it */
				if (cp && maxEdge(cp) > cp.cy - cp.h * 0.5) {
					cx = cp.cx;
					cy = cp.cy;
					h = cp.h;
					tilt = cp.tilt;
					show = cp.show;
					clip = poly(true);
					wiped = true;
				} else if (cn) {
					cx = cn.cx;
					cy = cn.vcy;
					h = cn.h;
					tilt = cn.tilt;
					show = cn.show;
					clip = poly(false);
					wiped = true;
				} else if (cp) {
					cx = cp.cx;
					cy = cp.cy;
					h = cp.h;
					tilt = cp.tilt;
					show = cp.show;
					clip = poly(true);
					wiped = true;
				} else {
					show = 0;
					wiped = true;
				}
			}
			// 2) the cup drops out from behind the lower edge of the proof section into its place in "Kentalnya Beneran"; after that it flies down on top of everything
			var keepFade = false;
			if (!wiped) {
				var sK = null;
				for (var z = 0; z < R.length; z++) {
					if (R[z].show >= 1 && R[z].sec === 'kental') {
						sK = R[z];
						break;
					}
				}
				var kTop = geometry.thickTop;
				if (sK && sK.cy > c) {
					// until the cup has reached its place in section 3, it belongs to this scene
					if (kTop >= (isPhone() ? vh : vh * 0.85)) {
						// before the cup arrives: nothing shows once the hero is gone (the hero keeps its own cup)
						if (ZJ.passed && ZJ.passed.atas) {
							keepFade = true;
							cx = sK.cx;
							h = sK.h;
							tilt = sK.tilt;
							show = 0;
							cy = sK.cy;
						} else if (geometry.proofTop < vh) {
							// Normal scroll: #bukti (z-index:3) naturally covers #cup3d (z-index:2) on the GPU; no clip-path needed.
							var heroSlot = R[0];
							if (heroSlot && heroSlot.sec === 'atas') {
								cx = heroSlot.cx;
								cy = heroSlot.cy;
								h = heroSlot.h;
								tilt = heroSlot.tilt;
								show = heroSlot.show;
							}
						}
					} else {
						keepFade = true;
						cx = sK.cx;
						h = sK.h;
						tilt = sK.tilt;
						var Qk = Math.max(0, Math.min(1, (vh * 0.85 - kTop) / (vh * 0.85))),
							eqk = 1 - Math.pow(1 - Qk, 3);
						show = 1;
						tilt = lerp(-9, sK.tilt, eqk);
						cx = lerp(sK.cx + (sK.cx < innerWidth / 2 ? -1 : 1) * 0, sK.cx, eqk);
						cy = Qk >= 1 ? sK.cy : kTop + lerp(-sK.h * 0.5 - 8, sK.cy - kTop, eqk);
						if (isPhone()) {
							cy = sK.cy;
							tilt = sK.tilt;
						} // narrow screens: it rides in with the section so it never crosses the text
						if (kTop > 0) clip = 'inset(' + kTop.toFixed(1) + 'px 0 0 0)';
					}
				}
			}
			if (clip !== frame.clip) {
				frame.clip = clip;
				if (!(ZJ.cup3d && ZJ.cup3d.ready)) cupClip.style.clipPath = clip;
				cupCanvas.style.clipPath = clip;
			}
			// phone: the cup only shows when a slot is near the middle of the screen, so it never crosses the text
			if (isPhone() && !wiped && !keepFade && !(a === b && a.sec === 'atas')) {
				var dm = 1e9;
				for (var q = 0; q < R.length; q++) {
					dm = Math.min(dm, Math.abs(c - R[q].cy));
				}
				var f = Math.max(0, Math.min(1, (dm - vh * 0.16) / (vh * 0.2)));
				show *= 1 - f * f * (3 - 2 * f);
			}
			// a hand-held feel: follows the pointer a little, sways with scroll speed, settles back (dt-normalized for 60-240Hz)
			var cdt = lastCupAt ? Math.min(0.05, Math.max(0.001, (now - lastCupAt) / 1000)) : 1 / 60;
			lastCupAt = now;
			var pFollow = 1 - Math.exp(-3.8 * cdt);
			spx += (px - spx) * pFollow;
			spy += (py - spy) * pFollow;
			var ds = scrollY - lastY;
			lastY = scrollY;
			if (!ZJ.reduce) {
				wobV += (-wob * 80 - wobV * 9) * cdt + ds * 0.004 + kick * 0.9;
				kick = 0;
				wob += wobV * cdt;
			} else {
				wob = 0;
			}
			var intro = ZJ.reduce ? 1 : Math.min(1, (now - t0) / 1100),
				ie = 1 - Math.pow(1 - intro, 3);
			var sc = (h / IH) * show,
				bob = ZJ.reduce ? 0 : Math.sin(now / 1300) * 4;
			var rot = tilt + spx * 5 + wob * 6;
			var op = Math.min(1, show * 1.2) * ie;
			var has3d = !!(ZJ.cup3d && ZJ.cup3d.ready);
			if (has3d) {
				if (op > 0 || lastOpacity !== 0) {
					ZJ.cup3d.place(
						cx + spx * 14,
						cy + bob + (1 - ie) * 60 + spy * 8,
						h * Math.max(show, 0.0001),
						rot,
						op
					);
					lastOpacity = op;
				}
			} else {
				if (op !== lastOpacity) {
					fx.style.opacity = String(op);
					lastOpacity = op;
				}
				var transform =
					'translate3d(' +
					(cx - IW / 2 + spx * 14) +
					'px,' +
					(cy - IH / 2 + bob + (1 - ie) * 60 + spy * 8) +
					'px,0) rotate(' +
					rot +
					'deg) scale(' +
					Math.max(sc, 0.0001) +
					')';
				if (transform !== lastTransform && op > 0) {
					fx.style.transform = transform;
					lastTransform = transform;
				}
			}
			if (!ZJ.reduce && (op > 0 || intro < 1)) wake();
		}
		wake();
	})();

	/* Z-Flow wipe: the next section stays put while the Z-Flow edge eats upward over the pinned previous one */
	(function () {
		if (window.ZJ.reduce || /[?&]still=/.test(location.search)) return;
		var FLOW = [
			0.124, 0.347, 0.479, 0.535, 0.532, 0.486, 0.411, 0.32, 0.226, 0.138, 0.066, 0.018, 0.0, 0.018,
			0.076, 0.178, 0.326, 0.477, 0.585, 0.653, 0.684, 0.684, 0.658, 0.614, 0.56, 0.506, 0.46,
			0.436, 0.443, 0.492, 0.595, 0.762, 1.0
		];
		// Full Z-Flow liquid wipes at chapter boundaries without a flying 3D cup crossing over:
		// 1) Hero (#atas, Magenta) -> #bukti (Cream)
		// 2) #menu (Deep Green) -> #outlet (Cream)
		// 3) #outlet (dimmed Cream) -> #pesan (warm Cream)
		// Driven synchronously inside Lenis's rAF (NATIVE = false) so transform/clipPath stay 0-frame locked
		// during each wipe and are completely cleared once nt <= 0 (zero Chromium view-timeline sticky jitter).
		var PAIRS = [
			['bukti', 'atas'],
			['outlet', 'menu'],
			['pesan', 'outlet']
		];
		window.ZJ = window.ZJ || {};
		ZJ.FLOW = FLOW;
		ZJ.nativeWipeActive = false;
		ZJ.wipeActive = PAIRS.length > 0;
		if (!PAIRS.length) return;
		var NATIVE = false;
		var W = PAIRS.map(function (p, idx) {
			var el = document.getElementById(p[0]),
				pv = document.getElementById(p[1]);
			if (!el || !pv) return null;
			var sn = document.createElement('i');
			sn.setAttribute('aria-hidden', 'true');
			sn.style.cssText = 'display:block;height:0;width:0;position:relative;pointer-events:none';
			el.parentNode.insertBefore(sn, el);
			var dim = document.createElement('div');
			dim.className = 'stk-dim';
			dim.setAttribute('aria-hidden', 'true');
			pv.appendChild(dim);
			sh.onDestroy(function () {
				dim.remove();
				sn.remove();
				el.style.transform = '';
				el.style.clipPath = '';
				pv.classList.remove('stk');
				pv.style.position = '';
				pv.style.top = '';
				pv.style.visibility = '';
			});
			return { el: el, pv: pv, sn: sn, dim: dim, snAbsTop: 0, on: false };
		}).filter(Boolean);
		var SMOOTH_STEPS = 48,
			smoothFlow = [];
		(function () {
			var sampleFlow = function (u) {
				var pos = u * 32,
					i = Math.min(31, Math.floor(pos)),
					t = pos - i,
					p0 = FLOW[Math.max(0, i - 1)],
					p1 = FLOW[i],
					p2 = FLOW[Math.min(32, i + 1)],
					p3 = FLOW[Math.min(32, i + 2)];
				return (
					p1 +
					0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
				);
			};
			for (var sIdx = 0; sIdx <= SMOOTH_STEPS; sIdx++)
				smoothFlow.push(sampleFlow(sIdx / SMOOTH_STEPS));
		})();
		var maxSnAbsTop = 0;
		ZJ.wipeSentinels = {};
		function pin() {
			var vh = innerHeight;
			var sy = scrollY;
			maxSnAbsTop = 0;
			W.forEach(function (o) {
				o.pv.classList.add('stk');
				o.pv.style.position = 'sticky';
				o.pv.style.top = Math.min(0, vh - o.pv.offsetHeight) + 'px';
				o.snAbsTop = o.sn.getBoundingClientRect().top + sy;
				ZJ.wipeSentinels[o.pv.id] = o.snAbsTop;
				if (o.snAbsTop > maxSnAbsTop) maxSnAbsTop = o.snAbsTop;
			});
		}
		pin();
		var pinResize = new ResizeObserver(pin);
		pinResize.observe(root);
		sh.onDestroy(function () {
			pinResize.disconnect();
		});
		addEventListener('resize', pin);
		addEventListener('load', pin);
		setTimeout(pin, 1200);
		function clamp(x) {
			return x < 0 ? 0 : x > 1 ? 1 : x;
		}
		/* same curve as the CSS clip animation, cubic-bezier(.4,0,.6,1), so the cup meets the edge exactly */
		function ease(t) {
			if (t <= 0) return 0;
			if (t >= 1) return 1;
			var lo = 0,
				hi = 1,
				m,
				x;
			for (var n = 0; n < 22; n++) {
				m = (lo + hi) / 2;
				x = 3 * (1 - m) * (1 - m) * m * 0.4 + 3 * (1 - m) * m * m * 0.6 + m * m * m;
				if (x < t) lo = m;
				else hi = m;
			}
			m = (lo + hi) / 2;
			return 3 * (1 - m) * m * m + m * m * m;
		}
		var allPassed = false,
			wasWiping = false;
		function tick() {
			var vh = innerHeight,
				A = Math.min(vh * 0.6, 520);
			if (allPassed && scrollY > maxSnAbsTop + vh) return;
			ZJ.passed = ZJ.passed || {};
			ZJ.native = NATIVE;
			ZJ.wipe = null;
			var everyPassed = true;
			var passedChanged = false;
			for (var i = 0; i < W.length; i++) {
				var o = W[i],
					nt = o.snAbsTop - scrollY;
				var cov = (1 - clamp(nt / vh)) * 0.5;
				var covStr = cov.toFixed(3);
				if (covStr !== o.lastCov) {
					o.lastCov = covStr;
					o.dim.style.opacity = covStr;
				}
				var passed = nt <= 0;
				ZJ.passed[o.pv.id] = passed;
				if (!passed) everyPassed = false;
				if (passed !== o.wasPassed) {
					o.wasPassed = passed;
					o.pv.style.visibility = passed ? 'hidden' : '';
					passedChanged = true;
				}
				if (nt >= vh || nt <= 0) {
					if (o.on && !NATIVE) {
						o.el.style.clipPath = '';
						o.el.style.transform = '';
						o.on = false;
					}
					continue;
				}
				var e = ease(clamp((vh - nt) / (vh * 0.9))),
					pts = [];
				for (var k = 0; k <= SMOOTH_STEPS; k++)
					pts.push(
						((k / SMOOTH_STEPS) * 100).toFixed(2) +
							'% ' +
							((1 - e) * (vh + A) - A * (1 - smoothFlow[k])).toFixed(1) +
							'px'
					);
				ZJ.wipe = { n: o.el.id, e: e, A: A, vh: vh };
				if (NATIVE) {
					o.on = true;
					continue;
				}
				o.el.style.transform = 'translate3d(0,' + (-nt).toFixed(1) + 'px,0)';
				o.el.style.clipPath =
					'polygon(' + pts.join(',') + ',100% ' + (vh + 2) + 'px,0 ' + (vh + 2) + 'px)';
				o.on = true;
			}
			allPassed = everyPassed;
			var nowWiping = !!ZJ.wipe;
			if (passedChanged && ZJ.wakeScenes) ZJ.wakeScenes();
			if ((passedChanged || nowWiping !== wasWiping) && ZJ.wakeCup) ZJ.wakeCup();
			wasWiping = nowWiping;
		}
		window.ZJ.syncWipe = tick;
		var busy = false;
		function req() {
			if (busy) return;
			busy = true;
			requestAnimationFrame(function () {
				busy = false;
				tick();
			});
		}
		addEventListener('scroll', req, { passive: true });
		addEventListener('resize', req);
		tick();
	})();

	(function () {
		var hs = [].slice.call(
			document.querySelectorAll('#bukti-judul,#kental-judul,#pilih-judul,#menu-judul')
		);
		hs.forEach(function (h) {
			h.removeAttribute('data-rise');
			var n = 0,
				rawLines = h.innerHTML
					.split(/<br\s*\/?>/i)
					.map(function (seg) {
						var tmp = document.createElement('span');
						tmp.innerHTML = seg;
						return tmp.textContent.trim();
					})
					.filter(Boolean);
			h.setAttribute('aria-label', rawLines.join(' '));
			h.innerHTML = rawLines
				.map(function (lineText) {
					return (
						'<span class="line">' +
						lineText
							.split(/\s+/)
							.map(function (w) {
								return (
									'<span class="w">' +
									[].map
										.call(w, function (c) {
											return (
												'<span class="ch" aria-hidden="true" style="--i:' +
												n++ +
												'">' +
												c +
												'</span>'
											);
										})
										.join('') +
									'</span>'
								);
							})
							.join(' ') +
						'</span>'
					);
				})
				.join('');
			h.classList.add('sp');
		});
		var io = new IntersectionObserver(
			function (es) {
				es.forEach(function (e) {
					if (e.isIntersecting) {
						e.target.classList.add('go');
					} else if (e.boundingClientRect.top > 0) {
						e.target.classList.remove('go');
					}
				});
			},
			{ threshold: 0.35 }
		);
		hs.forEach(function (h) {
			io.observe(h);
		});
	})();

	/* Smooth user-controlled scroll without automatic magnet yanking. */

	/* Sticky scroll-driven 3-step showcase for #pesan (click also jumps to any step). */
	(function () {
		var sec = document.getElementById('pesan'),
			ph = document.getElementById('phone'),
			lis = [].slice.call(document.querySelectorAll('#how li'));
		if (!sec || !ph || !lis.length) return;
		var btns = lis.map(function (li) {
			return li.querySelector('.how-btn');
		});
		var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches,
			s = 0,
			timer = 0,
			inView = false,
			manualMobile = false,
			scrollRaf = 0;

		function isSticky() {
			return !reduce && innerWidth >= 821 && innerHeight >= 600;
		}
		function set(n) {
			if (n === s) return;
			s = n;
			ph.dataset.s = String(n);
			lis.forEach(function (li, i) {
				var on = i === n - 1;
				li.classList.toggle('on', on);
				if (btns[i]) {
					if (on) btns[i].setAttribute('aria-current', 'step');
					else btns[i].removeAttribute('aria-current');
				}
			});
		}
		function stopTimer() {
			clearInterval(timer);
			timer = 0;
		}
		var secTop = 0,
			secH = 0,
			secDirty = true;
		function measureSec() {
			secDirty = false;
			secTop = sec.offsetTop;
			secH = sec.offsetHeight;
		}
		function syncScroll() {
			scrollRaf = 0;
			if (!inView || !isSticky()) return;
			if (secDirty) measureSec();
			var dist = secH - innerHeight;
			if (dist <= 40) return;
			var p = Math.max(0, Math.min(1, (scrollY - secTop) / dist));
			set(p < 0.34 ? 1 : p < 0.68 ? 2 : 3);
		}
		function scheduleSync() {
			if (inView && isSticky() && !scrollRaf) scrollRaf = requestAnimationFrame(syncScroll);
		}
		function syncMode() {
			secDirty = true;
			if (isSticky()) {
				stopTimer();
				scheduleSync();
			} else if (!reduce && inView && !manualMobile && !timer) {
				timer = setInterval(function () {
					set(s >= 3 ? 1 : s + 1);
				}, 3200);
			}
		}

		btns.forEach(function (btn, idx) {
			if (!btn) return;
			btn.addEventListener('click', function () {
				var targetStep = idx + 1;
				set(targetStep);
				if (isSticky()) {
					var r = sec.getBoundingClientRect(),
						dist = r.height - innerHeight;
					if (dist > 40) {
						var frac = idx === 0 ? 0.08 : idx === 1 ? 0.5 : 0.92;
						var targetY = Math.round(r.top + scrollY + dist * frac);
						if (window.ZJ && ZJ.lenis) {
							ZJ.wakeScroll();
							ZJ.lenis.scrollTo(targetY, { duration: 0.65 });
						} else {
							window.scrollTo({ top: targetY, behavior: 'smooth' });
						}
					}
				} else {
					manualMobile = true;
					stopTimer();
				}
			});
		});

		set(1);
		addEventListener('scroll', scheduleSync, { passive: true });
		addEventListener('resize', syncMode, { passive: true });
		if ('IntersectionObserver' in window) {
			new IntersectionObserver(function (entries) {
				inView = entries[0].isIntersecting;
				if (inView) syncMode();
				else stopTimer();
			}).observe(sec);
		}
	})();
}
