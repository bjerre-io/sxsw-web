import { error, redirect } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { MODES, type Artist, type Crew, type Film, type Shared, type Speaker } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// The card of something the crew rated, among the rest in the order of the together view.
// The address has the item's id, not its place: rating moves it to another group.
export const load: PageServerLoad = async (event) => {
	const mode = MODES.find((m) => m.mode === event.params.mode);
	const year = event.url.searchParams.get('year') ?? '';
	if (!mode || !/^\d{1,15}$/.test(event.params.id) || !/^\d{4}$/.test(year)) throw error(404, 'No such card.');
	const { crew } = await get<{ crew: Crew | null }>(event, '/me/crew');
	if (!crew) throw redirect(303, '/crew');
	const { items } = await get<{ items: Shared[] }>(event, `/me/together?year=${year}&mode=${mode.mode}`);
	const index = items.findIndex((x) => x.id === Number(event.params.id));
	if (index < 0) throw redirect(303, `/together?mode=${mode.mode}&year=${year}`); // nobody rates it any more
	const card = await get<Artist | Film | Speaker>(event, `/${mode.path}/${event.params.id}`);
	return { list: { name: `Together: ${mode.label} ${year}`, year: Number(year), mode: mode.mode, items }, index, card, crew };
};
