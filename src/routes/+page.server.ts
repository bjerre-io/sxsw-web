import { load as get } from '#lib/server/api.js';
import { start } from '#lib/server/start.js';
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
	const [facets, found, mine] = await Promise.all([
		get<Facets>(event, `/facets?year=${choice.year}&mode=${choice.mode}`),
		get<{ items: Item[]; chosen: string }>(event, '/items?' + query(choice)),
		lists
	]);
	/** Whether the whole preview is shown: in the address, so that it is so on coming back. */
	const all = event.url.searchParams.get('all') === '1';
	return { years, choice, all, facets, items: found.items, chosen: found.chosen, lists: mine.lists, crew: (await crew).crew };
};

export const actions: Actions = {
	/** Saves what matches the filter as a list, if there is none of it yet, and opens it. */
	start: async (event) => {
		const form = await event.request.formData();
		return start(event, readChoice(form, [Number(form.get('year'))]));
	}
};
