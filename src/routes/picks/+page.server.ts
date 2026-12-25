import { load as get } from '#lib/server/api.js';
import { picksOf } from '#lib/server/picks.js';
import { modeOf } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// The filters are the page's own: they need no new answer.
export const load: PageServerLoad = async (event) => {
	const p = event.url.searchParams;
	const { years } = await get<{ years: number[] }>(event, '/years');
	const asked = Number(p.get('year'));
	const year = years.includes(asked) ? asked : (years[0] ?? new Date().getFullYear());
	return { years, ...(await picksOf(event, { mode: modeOf(p.get('mode')).mode, year, crew: p.get('of') === 'crew' })) };
};
