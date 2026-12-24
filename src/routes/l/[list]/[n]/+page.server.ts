import { error, redirect } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { modeOf, type Artist, type Crew, type Film, type FullList, type Speaker } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const { list: id, n } = event.params;
	if (!/^\d{1,15}$/.test(id) || !/^\d{1,6}$/.test(n)) throw error(404, 'No such card.');
	const [list, { crew }] = await Promise.all([
		get<FullList>(event, `/me/lists/${id}`),
		get<{ crew: Crew | null }>(event, '/me/crew')
	]);
	// The list may have become shorter since the link was made.
	const item = list.items[Number(n) - 1];
	if (!item) throw redirect(303, `/l/${id}`);
	const card = await get<Artist | Film | Speaker>(event, `/${modeOf(list.mode).path}/${item.id}`);
	return { list, index: Number(n) - 1, card, crew };
};
