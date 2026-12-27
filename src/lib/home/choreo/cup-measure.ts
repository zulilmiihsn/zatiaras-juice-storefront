import type { DynamicGeom, DynamicSlot, SlotDef, StaticGeom, ZJState } from '../types.ts';

export function measureStaticSlots(
	root: HTMLElement,
	slots: SlotDef[],
	menuSection: HTMLElement | null,
	thick: HTMLElement,
	vh: number,
	sy: number,
	ZJ: ZJState
): StaticGeom {
	const heroEl = document.getElementById('atas');
	const heroRect = heroEl ? heroEl.getBoundingClientRect() : null;
	const heroH = heroEl ? heroEl.offsetHeight || vh : vh;
	const proofEl = document.getElementById('bukti');
	const snBySec: Record<string, number> = {};
	const offNow = (id: string) => {
		if (!ZJ.native) return 0;
		const e = document.getElementById(id);
		const sn = e?.previousElementSibling;
		if (!sn || !e.classList.contains('zjw')) return 0;
		const nt = sn.getBoundingClientRect().top;
		snBySec[id] = nt + sy;
		return nt >= vh ? -vh : nt > 0 ? -nt : 0;
	};
	const menuRect = menuSection ? menuSection.getBoundingClientRect() : null;
	const menuH = menuSection ? menuSection.offsetHeight || vh : vh;
	const menuAbsBottom = ZJ.wipeSentinels?.menu ?? (menuRect ? menuRect.bottom + sy : 0);
	const menuAbsTop = menuAbsBottom - menuH;
	const offs: Record<string, number> = {};
	const list = slots.map((s) => {
		const r = s.el.getBoundingClientRect();
		let o = offs[s.sec];
		if (o === undefined) o = offs[s.sec] = offNow(s.sec);
		const isStickyHero =
			s.sec === 'atas' &&
			!!heroEl &&
			!!heroRect &&
			(heroEl.classList.contains('stk') || getComputedStyle(heroEl).position === 'sticky');
		const isStickyMenu =
			s.sec === 'menu' &&
			!!menuSection &&
			!!menuRect &&
			(menuSection.classList.contains('stk') ||
				getComputedStyle(menuSection).position === 'sticky');
		return {
			sec: s.sec,
			tilt: s.tilt,
			show: s.show,
			jump: s.jump,
			stickyHero: isStickyHero,
			stickyMenu: isStickyMenu,
			inSecTop:
				isStickyHero && heroRect
					? r.top - heroRect.top
					: isStickyMenu && menuRect
						? r.top - menuRect.top
						: 0,
			absTop: r.top - o + sy,
			absBottom: r.bottom - o + sy,
			cx: r.left + r.width / 2,
			absCy: r.top + r.height / 2 - o + sy,
			h: r.height
		};
	});
	return {
		heroH,
		// #atas itu position:sticky, jadi top saat tidak sticky diturunkan dari root.
		heroAbsTop: root.getBoundingClientRect().top + sy,
		menuH,
		menuAbsTop,
		proofAbsTop: proofEl ? proofEl.getBoundingClientRect().top + sy : heroH,
		snBySec,
		slots: list,
		menuAbsBottom,
		thickAbsTop: thick.getBoundingClientRect().top + sy
	};
}

export function measureDynamicSlots(
	staticGeom: StaticGeom,
	vh: number,
	sy: number,
	ZJ: ZJState
): DynamicGeom {
	if (staticGeom.menuAbsBottom - sy < 0) return { pastMenu: true };
	const heroMinTop = Math.min(0, vh - staticGeom.heroH);
	const heroTop = Math.max(heroMinTop, staticGeom.heroAbsTop - sy);
	const menuMinTop = Math.min(0, vh - staticGeom.menuH);
	const menuTop = Math.max(menuMinTop, staticGeom.menuAbsTop - sy);
	const R: DynamicSlot[] = [];
	for (let i = 0; i < staticGeom.slots.length; i++) {
		const s = staticGeom.slots[i];
		if (ZJ.passed?.[s.sec]) continue;
		let top: number;
		let bottom: number;
		let cy: number;
		let vcy: number;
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
			let o = 0;
			if (ZJ.native && staticGeom.snBySec[s.sec] !== undefined) {
				const nt = staticGeom.snBySec[s.sec] - sy;
				o = nt >= vh ? -vh : nt > 0 ? -nt : 0;
			}
			vcy = cy + o;
		}
		R.push({
			sec: s.sec,
			tilt: s.tilt,
			show: s.show,
			jump: s.jump,
			top,
			bottom,
			cx: s.cx,
			cy,
			vcy,
			h: s.h
		});
	}
	return {
		slots: R,
		thickTop: staticGeom.thickAbsTop - sy,
		proofTop: staticGeom.proofAbsTop - sy,
		heroH: staticGeom.heroH,
		menuRem: Math.max(0, menuTop - menuMinTop)
	};
}
