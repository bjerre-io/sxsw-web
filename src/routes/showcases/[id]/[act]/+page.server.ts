import { error, redirect } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { local } from '#lib/show.js';
import type { Artist, Crew, Showcase } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// The card of an act on a showcase, among the others in the order they play.
export const load: PageServerLoad = async (event) => {
	const { id, act } = event.params;
	if (!/^\d{1,15}$/.test(id) || !/^\d{1,15}$/.test(act)) throw error(404, 'No such card.');
	const from = local(event.url.searchParams.get('from'));
	const [showcase, { crew }] = await Promise.all([get<Showcase>(event, `/me/showcases/${id}`), get<{ crew: Crew | null }>(event, '/me/crew')]);
	const items = showcase.acts.flatMap((a) => a.item ?? []);
	const index = items.findIndex((x) => x.id === Number(act));
	if (index < 0) throw redirect(303, `/showcases/${id}`); // off the bill
	const card = await get<Artist>(event, `/artists/${act}`);
	return { list: { name: showcase.name, year: showcase.year, mode: 'music' as const, items }, index, card, crew, showcase: showcase.id, from: from ? `?from=${encodeURIComponent(from)}` : '' };
};
