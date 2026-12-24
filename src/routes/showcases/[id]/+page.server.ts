import { error } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { local } from '#lib/show.js';
import type { Showcase } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (!/^\d{1,15}$/.test(event.params.id)) throw error(404, 'No such showcase.');
	const showcase = await get<Showcase>(event, `/me/showcases/${event.params.id}`);
	return { showcase, from: local(event.url.searchParams.get('from')) ?? `/showcases?year=${showcase.year}` };
};
