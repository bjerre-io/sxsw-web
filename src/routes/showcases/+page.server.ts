import { load as get } from '#lib/server/api.js';
import { readChoice } from '#lib/filter.js';
import type { Crew, Showcase } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const [{ crew }, { years }] = await Promise.all([get<{ crew: Crew | null }>(event, '/me/crew'), get<{ years: number[] }>(event, '/years')]);
	const { year } = readChoice(event.url.searchParams, years);
	const together = crew !== null && crew.members.length > 1;
	const of = together && event.url.searchParams.get('of') === 'crew' ? 'crew' : 'me';
	const { showcases } = await get<{ showcases: Showcase[] }>(event, `/me/showcases?year=${year}&of=${of}`);
	return { crew: together ? crew : null, years, year, of, showcases };
};
