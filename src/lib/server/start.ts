// Starting a list from what was chosen, on the filter page or on a card opened there.
import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { api, ApiError } from './api.js';
import { listOf, type Choice } from '#lib/filter.js';
import type { FullList, List } from '#lib/types.js';

/** Opens the person's list of this choice, made now if they have none: it would fill the
 * same way as a second one. at: the item to open it at. */
export async function start(event: RequestEvent, c: Choice, at?: number) {
	let to: string;
	try {
		const { lists } = await api<{ lists: List[] }>(event, '/me/lists');
		const id = listOf(lists, c)?.id ?? (await api<{ id: number }>(event, '/me/lists', { method: 'POST', body: JSON.stringify(c) })).id;
		const n = at ? (await api<FullList>(event, `/me/lists/${id}`)).items.findIndex((x) => x.id === at) + 1 : 0;
		to = `/l/${id}${n ? `/${n}` : ''}`; // without it, it was taken out of the list by hand
	} catch (e) {
		if (e instanceof ApiError) return fail(e.status, { error: e.message });
		throw e;
	}
	throw redirect(303, to);
}
