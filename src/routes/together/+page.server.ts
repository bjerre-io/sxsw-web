import { redirect } from '@sveltejs/kit';
import { load as get } from '#lib/server/api.js';
import { readChoice } from '#lib/filter.js';
import type { Crew, Shared } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const [{ crew }, { years }] = await Promise.all([
		get<{ crew: Crew | null }>(event, '/me/crew'),
		get<{ years: number[] }>(event, '/years')
	]);
	if (!crew) throw redirect(303, '/crew');
	const { year, mode } = readChoice(event.url.searchParams, years);
	const { items } = await get<{ items: Shared[] }>(event, `/me/together?year=${year}&mode=${mode}`);
	return { crew, years, year, mode, items, plan: event.url.searchParams.get('view') === 'plan' };
};
