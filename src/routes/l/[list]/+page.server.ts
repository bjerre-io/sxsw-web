import { load as get } from '#lib/server/api.js';
import { error } from '@sveltejs/kit';
import type { FullList } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	if (!/^\d{1,15}$/.test(event.params.list)) throw error(404, 'No such list.');
	return { list: await get<FullList>(event, `/me/lists/${event.params.list}`) };
};
