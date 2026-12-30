import type { OnNavigate } from '@sveltejs/kit';
import { OUTLETS, getCity, outletPath } from '$lib/core/outlets';

const FOOTERLESS_ROUTES = new Set(['/feedback', '/track', '/cart', '/menu/[slug]', '/group/[id]']);
const MENU_WATCH_ROUTES = new Set(['/menu', '/menu/[slug]', '/cart', '/checkout', '/group']);

export function getLayoutRouteFlags(pathname: string, routeId: string | null) {
	const isHome = pathname === '/';
	const isKiosk = pathname === '/kiosk' || pathname.startsWith('/kiosk/');
	const isGroup = pathname === '/group' || pathname.startsWith('/group/');
	const isCityPage = Boolean(getCity(pathname.slice(1)));
	const isCheckout = pathname.startsWith('/checkout');
	const isOrder = pathname.startsWith('/order');
	const isInternal = pathname.startsWith('/qa');
	const minimal = isCheckout || isOrder || isKiosk;
	const showPublicFooter = !isInternal && !minimal && !FOOTERLESS_ROUTES.has(routeId ?? '');
	const browsing =
		pathname.startsWith('/menu') ||
		pathname === '/locations' ||
		isGroup ||
		isCityPage ||
		pathname === '/cart';
	const showNavCta = !isHome && !browsing;
	const outletActive =
		pathname.startsWith('/locations') ||
		pathname.startsWith('/samarinda') ||
		pathname.startsWith('/berau') ||
		pathname.startsWith('/balikpapan');

	return {
		isHome,
		isKiosk,
		warmCartMenu: !isKiosk && !MENU_WATCH_ROUTES.has(routeId ?? ''),
		isGroup,
		isCityPage,
		isCheckout,
		isOrder,
		isInternal,
		minimal,
		showPublicFooter,
		overHero: isHome,
		browsing,
		showNavCta,
		outletActive
	};
}

export function runViewTransition(navigation: OnNavigate): Promise<void> | void {
	const from = navigation.from?.route.id;
	const to = navigation.to?.route.id;
	if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches)
		return;
	if (!from || !to) return;

	const pair = (a: string, b: string) => (from === a && to === b) || (from === b && to === a);
	let selector: string;
	let name: string;
	if (pair('/menu', '/menu/[slug]')) {
		const slug = navigation.to?.params?.slug ?? navigation.from?.params?.slug;
		if (!slug) return;
		selector = '[data-drink="' + CSS.escape(slug) + '"]';
		name = 'selected-drink';
	} else if (pair('/cart', '/checkout') && matchMedia('(min-width: 821px)').matches) {
		selector = '[data-order-summary]';
		name = 'order-summary';
	} else if (from === '/locations' && to === '/group') {
		selector = '[data-group-banner]';
		name = 'group-banner';
	} else {
		const outlet = OUTLETS.find((o) => pair('/' + o.cityId, outletPath(o)));
		if (!outlet) return;
		selector = '[data-outlet-photo="' + CSS.escape(outlet.id) + '"]';
		name = 'outlet-photo';
	}

	const origin = document.querySelector<HTMLElement>(selector);
	if (!origin) return;
	const bounds = origin.getBoundingClientRect();
	if (!bounds.width || !bounds.height || bounds.bottom <= 0 || bounds.top >= innerHeight) return;

	return new Promise<void>((resolve) => {
		origin.style.viewTransitionName = name;
		let target: HTMLElement | null = null;
		const transition = document.startViewTransition(async () => {
			resolve();
			await navigation.complete;
			target = document.querySelector<HTMLElement>(selector);
			if (target) target.style.viewTransitionName = name;
		});
		const clear = () => {
			origin.style.removeProperty('view-transition-name');
			target?.style.removeProperty('view-transition-name');
		};
		void transition.finished.then(clear, clear);
	});
}

export function isBottomCtaBlocked(isHome: boolean, cachedHeroH: number): boolean {
	if (!isHome || typeof document === 'undefined') return true;
	const vh = window.innerHeight;
	const heroH = cachedHeroH || vh;
	if (window.scrollY < heroH * 0.78) return true;
	const hideEdge = vh - 88;
	const kental = document.getElementById('kental');
	const favorit = document.getElementById('favorit');
	if (
		kental &&
		favorit &&
		kental.getBoundingClientRect().top < hideEdge &&
		favorit.getBoundingClientRect().bottom > vh * 0.35
	) {
		return true;
	}
	const outlet = document.getElementById('outlet');
	const pesan = document.getElementById('pesan');
	if (
		outlet &&
		pesan &&
		outlet.getBoundingClientRect().top < hideEdge &&
		pesan.getBoundingClientRect().bottom > vh * 0.35
	) {
		return true;
	}
	const footer = document.getElementById('footer-public');
	if (footer && footer.getBoundingClientRect().top < vh - 24) return true;
	return false;
}

export function computeCartFlight(
	button: HTMLAnchorElement,
	headerEl: HTMLElement | null,
	slug: string,
	flightMs: number
) {
	const start = document.querySelector('[data-add-to-cart]')?.getBoundingClientRect();
	const target = button.getBoundingClientRect();
	const canFly = Boolean(
		start && start.width && start.bottom > 0 && start.top < window.innerHeight
	);
	let flight: { slug: string; path: string } | undefined;
	if (canFly && start) {
		const x = start.left + start.width / 2;
		const y = start.top + start.height / 2;
		const endX = target.left + target.width / 2;
		const endY = target.top + target.height / 2 - (headerEl?.getBoundingClientRect().top ?? 0);
		const lift = Math.min(160, Math.max(60, (y - endY) * 0.42));
		flight = {
			slug,
			path: `path("M ${x} ${y} C ${x} ${y - lift} ${x + (endX - x) * 0.35} ${endY} ${endX} ${endY}")`
		};
	}
	const pulse = button.animate(
		[
			{ transform: 'scale(1)' },
			{ transform: 'scale(0.91) rotate(-6deg)', offset: 0.18 },
			{ transform: 'scale(1.17) rotate(5deg)', offset: 0.46 },
			{ transform: 'scale(0.98) rotate(-2deg)', offset: 0.76 },
			{ transform: 'scale(1)' }
		],
		{ duration: 440, delay: canFly ? flightMs - 70 : 0, easing: 'ease-out' }
	);
	return { flight, pulse };
}

export function scrollHomeToTop(e: MouseEvent, isHome: boolean): void {
	if (!isHome || window.scrollY <= 8) return;
	e.preventDefault();
	const zj = (
		window as unknown as {
			ZJ?: { lenis?: { scrollTo: (t: number) => void }; wakeScroll?: () => void };
		}
	).ZJ;
	if (zj?.lenis) {
		zj.wakeScroll?.();
		zj.lenis.scrollTo(0);
	} else {
		window.scrollTo({ top: 0, behavior: 'smooth' });
	}
}
