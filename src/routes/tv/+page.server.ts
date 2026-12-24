import { load as get } from '#lib/server/api.js';
import { local } from '#lib/show.js';
import type { TV } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => ({
	...(await get<{ tvs: TV[] }>(event, '/me/tvs')),
	from: local(event.url.searchParams.get('from')) ?? '/'
});
