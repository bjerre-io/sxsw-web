import { fail, redirect } from '@sveltejs/kit';
import { api, ApiError, load as get } from '#lib/server/api.js';
import { query, readChoice } from '#lib/filter.js';
import type { Crew, Facets, Item, List } from '#lib/types.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const lists = get<{ lists: List[] }>(event, '/me/lists');
	lists.catch(() => {}); // awaited below
	const crew = get<{ crew: Crew | null }>(event, '/me/crew');
	crew.catch(() => {});
	const { years } = await get<{ years: number[] }>(event, '/years');
	const choice = readChoice(event.url.searchParams, years);
	const [facets, items, mine] = await Promise.all([
		get<Facets>(event, `/facets?year=${choice.year}&mode=${choice.mode}`),
		get<{ items: Item[] }>(event, '/items?' + query(choice)),
		lists
	]);
	return { years, choice, facets, items: items.items, lists: mine.lists, crew: (await crew).crew };
};

export const actions: Actions = {
	/** Saves what matches the filter as a list, and opens it. */
	start: async (event) => {
		const form = await event.request.formData();
		const c = readChoice(form, [Number(form.get('year'))]);
		let id: number;
		try {
			({ id } = await api<{ id: number }>(event, '/me/lists', { method: 'POST', body: JSON.stringify(c) }));
		} catch (e) {
			if (e instanceof ApiError) return fail(e.status, { error: e.message });
			throw e;
		}
		throw redirect(303, `/l/${id}`);
	}
};
