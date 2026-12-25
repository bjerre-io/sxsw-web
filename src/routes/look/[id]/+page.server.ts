import { error } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { start } from '#lib/server/start.js';
import { listOf, query, readChoice } from '#lib/filter.js';
import { local } from '#lib/show.js';
import { modeOf, type Artist, type Crew, type Film, type Item, type List, type Speaker } from '#lib/types.js';
import type { Actions, PageServerLoad } from './$types';

const choice = (p: URLSearchParams) => readChoice(p, [Number(p.get('year'))]);

// The card of one item, from the filter page (whose choice the address has), or ?from=
// another card on which it was named.
export const load: PageServerLoad = async (event) => {
	const id = Number(event.params.id);
	const p = event.url.searchParams;
	if (!/^\d{1,15}$/.test(event.params.id) || !/^\d{4}$/.test(p.get('year') ?? '')) throw error(404, 'No such card.');
	const c = choice(p);
	const from = local(p.get('from'));
	const [found, { lists }, { crew }, card] = await Promise.all([
		get<{ items: Item[]; name: string }>(event, '/items?' + query(c)), // with the person's ratings
		get<{ lists: List[] }>(event, '/me/lists'),
		get<{ crew: Crew | null }>(event, '/me/crew'),
		get<Artist | Film | Speaker>(event, `/${modeOf(c.mode).path}/${id}`)
	]);
	const fits = found.items.find((x) => x.id === id);
	const item = fits ?? (await get<{ items: Item[] }>(event, '/items?' + query({ ...c, filter: {} }))).items.find((x) => x.id === id);
	if (!item) throw error(404, 'No such card.');
	return {
		list: { name: found.name, year: c.year, mode: c.mode, items: [item] },
		index: 0,
		card,
		crew,
		from,
		back: from ?? `/explore?${query(c)}${p.get('all') === '1' ? '&all=1' : ''}`,
		/** How many a list started here has; 0 where this isn't one of them. */
		count: fits && !from ? found.items.length : 0,
		own: !!listOf(lists, c)
	};
};

export const actions: Actions = {
	/** Opens the list of what was chosen at this item. */
	start: (event) => start(event, choice(event.url.searchParams), Number(event.params.id))
};
