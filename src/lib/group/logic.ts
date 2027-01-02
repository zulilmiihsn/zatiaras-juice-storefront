// FR-GROUP. Approval threshold belum dikonfigurasi; setiap request masuk REVIEWING.
import { browser } from '$app/environment';
import { makeGroupCode } from '$lib/core/order-code';
import { GROUP_ORDER_STATES, type GroupOrderState, type OutletId } from '$lib/core/contracts';

const GROUP_STATE_SET = new Set<string>(GROUP_ORDER_STATES);

export interface GroupLine {
	menuItemId: string;
	name?: string;
	qty: number;
}

export interface GroupRequest {
	id: string;
	outletId: OutletId | string;
	name: string;
	whatsapp: string;
	schedule: string;
	pickupAt?: number;
	lines: GroupLine[];
	state: GroupOrderState;
	note?: string;
}

export function totalCups(lines: GroupLine[]): number {
	return lines.reduce((s, l) => s + l.qty, 0);
}

const GKEY = 'z-group';

function isValidGroupLine(value: unknown): value is GroupLine {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const line = value as Partial<GroupLine>;
	return (
		typeof line.menuItemId === 'string' &&
		line.menuItemId.length > 0 &&
		typeof line.qty === 'number' &&
		Number.isInteger(line.qty) &&
		line.qty > 0 &&
		(line.name === undefined || typeof line.name === 'string')
	);
}

function isValidGroupRequest(value: unknown): value is GroupRequest {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
	const group = value as Partial<GroupRequest>;
	return (
		typeof group.id === 'string' &&
		group.id.length > 0 &&
		typeof group.outletId === 'string' &&
		group.outletId.length > 0 &&
		typeof group.name === 'string' &&
		typeof group.whatsapp === 'string' &&
		typeof group.schedule === 'string' &&
		typeof group.state === 'string' &&
		GROUP_STATE_SET.has(group.state) &&
		(group.pickupAt === undefined ||
			(typeof group.pickupAt === 'number' && Number.isFinite(group.pickupAt))) &&
		(group.note === undefined || typeof group.note === 'string') &&
		Array.isArray(group.lines) &&
		group.lines.every(isValidGroupLine)
	);
}

export function listGroups(): GroupRequest[] {
	if (!browser) return [];
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(GKEY) ?? '[]');
		return Array.isArray(parsed) ? parsed.filter(isValidGroupRequest) : [];
	} catch {
		return [];
	}
}

export function getGroup(id: string): GroupRequest | undefined {
	return listGroups().find((g) => g.id === id);
}

export function isGroupDraft(group: GroupRequest): boolean {
	return group.state === 'REQUESTED' || group.state === 'REVIEWING';
}

export function deleteGroupDraft(id: string): void {
	// Baca ulang saat konfirmasi supaya perubahan dari tab lain tidak hilang.
	const groups = listGroups();
	const index = groups.findIndex((group) => group.id === id);
	if (index < 0 || !isGroupDraft(groups[index])) throw new Error('draft_unavailable');
	groups.splice(index, 1);
	persist(groups);
}

function persist(all: GroupRequest[]): void {
	if (browser) localStorage.setItem(GKEY, JSON.stringify(all));
}

export function submitGroupPure(
	all: GroupRequest[],
	input: Omit<GroupRequest, 'id' | 'state'>
): GroupRequest[] {
	return [...all, { ...input, id: makeGroupCode(all.map((g) => g.id)), state: 'REVIEWING' }];
}

export function submitGroup(input: Omit<GroupRequest, 'id' | 'state'>): GroupRequest {
	const next = submitGroupPure(listGroups(), input);
	persist(next);
	return next[next.length - 1];
}
