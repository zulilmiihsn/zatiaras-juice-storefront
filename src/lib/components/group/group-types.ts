import type { Order, OutletId } from '$lib/core/contracts';
import { posLineId } from '$lib/core/live-menu';
import { isValidOutletId } from '$lib/core/outlets';
import type { GroupRequest } from '$lib/group/logic';
import { witaDate } from '$lib/group/schedule';
import { readRememberedOutlet } from '$lib/location/suggest';

export interface GroupMenuItem {
	id: string;
	slug?: string;
	posProductId: string;
	name: string;
	price: number;
	imageSrc?: string;
}

export interface GroupMenuSection {
	slug: string;
	name: string;
	items: GroupMenuItem[];
}

export interface GroupLine {
	menuItemId: string;
	qty: number;
	name: string;
	item: GroupMenuItem | undefined;
}

export interface GroupPayload {
	outletId: OutletId;
	name: string;
	group: { whatsapp: string; pickupAt: number };
	items: { slug?: string; posProductId: string; qty: number; expectedUnitPrice: number }[];
}

export interface PendingGroup {
	key: string;
	payload: GroupPayload;
}

export type GroupOrderResponse = Pick<
	Order,
	| 'id'
	| 'state'
	| 'items'
	| 'total'
	| 'paymentMode'
	| 'pickupNote'
	| 'uniqueCode'
	| 'payTotal'
	| 'expiresAt'
> & { name: string };

export const PENDING_GROUP_KEY = 'z-pending-group-order';
export const RETRY_MESSAGE =
	'Status kiriman belum bisa dipastikan. Ketuk Cek kiriman untuk membuka pesananmu.';

export function formatPickupFields(pickupAt: number): { date: string; time: string } {
	return {
		date: witaDate(pickupAt),
		time: new Intl.DateTimeFormat('en-GB', {
			timeZone: 'Asia/Makassar',
			hour: '2-digit',
			minute: '2-digit',
			hourCycle: 'h23'
		}).format(pickupAt)
	};
}

export function readPendingGroup(): PendingGroup | null {
	try {
		const stored = JSON.parse(
			sessionStorage.getItem(PENDING_GROUP_KEY) ?? 'null'
		) as PendingGroup | null;
		const payload = stored?.payload;
		if (
			!stored ||
			!/^[a-f0-9-]{36}$/.test(stored.key) ||
			!payload ||
			!isValidOutletId(payload.outletId) ||
			typeof payload.name !== 'string' ||
			typeof payload.group?.whatsapp !== 'string' ||
			!Number.isSafeInteger(payload.group.pickupAt) ||
			!Array.isArray(payload.items) ||
			!payload.items.length ||
			payload.items.some(
				(item) =>
					!item ||
					typeof item.posProductId !== 'string' ||
					(item.slug !== undefined && typeof item.slug !== 'string') ||
					!Number.isSafeInteger(item.qty) ||
					!Number.isSafeInteger(item.expectedUnitPrice)
			)
		)
			return null;
		return stored;
	} catch {
		return null;
	}
}

export function clearPendingGroupStorage(): void {
	sessionStorage.removeItem(PENDING_GROUP_KEY);
}

export interface GroupFormFields {
	name: string;
	whatsapp: string;
	pickupDate: string;
	pickupTime: string;
}

export interface HydratedGroupState {
	outletId: OutletId | '';
	pending: PendingGroup | null;
	form: GroupFormFields;
	qty: Record<string, number>;
	selectedNames: Record<string, string>;
	error: string;
	notice: string;
}

export function emptyGroupForm(): GroupFormFields {
	return { name: '', whatsapp: '', pickupDate: '', pickupTime: '' };
}

export function deriveGroupLines(
	qty: Record<string, number>,
	byId: Map<string, GroupMenuItem>,
	selectedNames: Record<string, string>,
	getFallbackName: (id: string) => string | undefined
): GroupLine[] {
	return Object.entries(qty)
		.filter(([, q]) => q > 0)
		.map(([menuItemId, count]) => ({
			menuItemId,
			qty: count,
			name:
				byId.get(menuItemId)?.name ??
				selectedNames[menuItemId] ??
				getFallbackName(menuItemId) ??
				'Minuman',
			item: byId.get(menuItemId)
		}));
}

export function computeGroupAmount(
	pending: PendingGroup | null,
	lines: GroupLine[],
	cups: number,
	menuReady: boolean,
	needsReview: boolean
): number | null {
	if (pending) {
		return pending.payload.items.reduce((sum, item) => sum + item.qty * item.expectedUnitPrice, 0);
	}
	if (cups && (!menuReady || needsReview)) return null;
	return lines.reduce((sum, line) => sum + line.qty * (line.item?.price ?? 0), 0);
}

export function hydrateGroupPageState(
	savedDrafts: GroupRequest[],
	searchParams: URLSearchParams,
	now: number
): HydratedGroupState {
	const requestedOutlet = searchParams.get('outlet');
	const baseOutlet: OutletId | '' =
		requestedOutlet && isValidOutletId(requestedOutlet)
			? requestedOutlet
			: (readRememberedOutlet().outlet?.id ?? '');

	const saved = readPendingGroup();
	if (saved) {
		const pickup = formatPickupFields(saved.payload.group.pickupAt);
		return {
			outletId: saved.payload.outletId,
			pending: saved,
			form: {
				name: saved.payload.name,
				whatsapp: saved.payload.group.whatsapp,
				pickupDate: pickup.date,
				pickupTime: pickup.time
			},
			qty: Object.fromEntries(
				saved.payload.items.map((item) => [item.slug ?? posLineId(item.posProductId), item.qty])
			),
			selectedNames: {},
			error: RETRY_MESSAGE,
			notice: ''
		};
	}

	const draft = savedDrafts.find((entry) => entry.id === searchParams.get('draft'));
	if (draft && isValidOutletId(draft.outletId)) {
		const pickup =
			draft.pickupAt && draft.pickupAt > now ? formatPickupFields(draft.pickupAt) : null;
		return {
			outletId: draft.outletId,
			pending: null,
			form: {
				name: draft.name,
				whatsapp: draft.whatsapp,
				pickupDate: pickup?.date ?? '',
				pickupTime: pickup?.time ?? ''
			},
			qty: Object.fromEntries(draft.lines.map((line) => [line.menuItemId, line.qty])),
			selectedNames: Object.fromEntries(
				draft.lines.flatMap((line) => (line.name ? [[line.menuItemId, line.name]] : []))
			),
			error: '',
			notice: 'Draf siap dilanjutkan. Periksa pilihan, harga, dan jadwal sebelum mengirim.'
		};
	}

	return {
		outletId: baseOutlet,
		pending: null,
		form: emptyGroupForm(),
		qty: {},
		selectedNames: {},
		error: '',
		notice: ''
	};
}
