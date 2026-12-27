// FR-GROUP. Approval threshold belum dikonfigurasi; setiap request masuk REVIEWING.
import { browser } from '$app/environment';
import { makeGroupCode } from '$lib/core/order-code';
import type { GroupOrderState, OutletId } from '$lib/core/contracts';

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

export function listGroups(): GroupRequest[] {
	if (!browser) return [];
	try {
		return JSON.parse(localStorage.getItem(GKEY) ?? '[]');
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
