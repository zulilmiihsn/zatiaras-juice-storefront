import { redirect } from '@sveltejs/kit';

export function load() {
	redirect(301, '/samarinda/wahid-hasyim');
}
