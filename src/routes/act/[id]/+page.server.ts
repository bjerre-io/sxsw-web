import { error } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { local } from '#lib/show.js';
import type { Artist, Crew, Item, Look } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// One act with everything there is to hear of it. ?from= is the page it was opened from.
export const load: PageServerLoad = async (event) => {
	const { id } = event.params;
	if (!/^\d{1,15}$/.test(id)) throw error(404, 'No such act.');
	const [card, { crew }] = await Promise.all([get<Artist>(event, `/artists/${id}`), get<{ crew: Crew | null }>(event, '/me/crew')]);
	const [{ items }, look] = await Promise.all([
		get<{ items: Item[] }>(event, `/items?year=${card.year}&mode=music`), // with the person's ratings
		crew && crew.members.length > 1 ? get<{ crew: Look | null }>(event, `/me/crew/ratings/artist/${id}`) : { crew: null }
	]);
	const near = (ids: (number | null)[]) => ids.map((x) => items.find((it) => it.id === x)).filter((x) => x !== undefined);
	const listeners = near((card.similar_in_lineup ?? []).map((s) => s.artist_id)).slice(0, 8);
	const sound = near((card.sound_neighbours ?? []).map((s) => s.artist_id)).filter((x) => !listeners.includes(x)).slice(0, 8);
	return {
		card,
		rating: items.find((x) => x.id === card.id)?.rating ?? null,
		look: look.crew,
		listeners,
		sound,
		canWrite: event.locals.user?.canWrite ?? false,
		from: local(event.url.searchParams.get('from')) ?? '/'
	};
};
