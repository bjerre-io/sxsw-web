import { error, redirect } from '@sveltejs/kit';
import { narrow, picksQuery, readNarrow } from '#lib/picks.js';
import { load as get } from '#lib/server/api.js';
import { picksOf } from '#lib/server/picks.js';
import { MODES, type Artist, type Film, type Speaker } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// The card of a pick, among the others the filter shows, in their order. The address has the
// item's id, not its place: a rating moves it.
export const load: PageServerLoad = async (event) => {
	const p = event.url.searchParams;
	const mode = MODES.find((m) => m.mode === event.params.mode);
	const year = p.get('year') ?? '';
	if (!mode || !/^\d{1,15}$/.test(event.params.id) || !/^\d{4}$/.test(year)) throw error(404, 'No such card.');
	const { crew, whose, picks } = await picksOf(event, { mode: mode.mode, year: Number(year), crew: p.get('of') === 'crew' });
	const n = readNarrow(p);
	const query = picksQuery(whose, n);
	const items = narrow(picks, n).map((x) => x.item);
	const index = items.findIndex((x) => x.id === Number(event.params.id));
	if (index < 0) throw redirect(303, `/picks?${query}`); // it is no such pick any more
	const card = await get<Artist | Film | Speaker>(event, `/${mode.path}/${event.params.id}`);
	return { list: { name: whose.crew ? `${crew!.name}: musts and maybes` : 'Musts and maybes', year: whose.year, mode: mode.mode, items }, index, card, crew, query };
};
