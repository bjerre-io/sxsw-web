import { load as get } from '#lib/server/api.js';
import type { Crew, List } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const [{ crew }, { lists }] = await Promise.all([get<{ crew: Crew | null }>(event, '/me/crew'), get<{ lists: List[] }>(event, '/me/lists')]);
	return { crew, lists: lists.filter((l) => l.count) };
};
