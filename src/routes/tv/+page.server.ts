import { redirect } from '@sveltejs/kit';
import { listens } from '#lib/server/listens.js';
import { load as get } from '#lib/server/api.js';
import { local } from '#lib/show.js';
import type { TV } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const from = local(event.url.searchParams.get('from')) ?? '/';
	if (!listens(event.locals)) throw redirect(303, from);
	return { ...(await get<{ tvs: TV[] }>(event, '/me/tvs')), from };
};
