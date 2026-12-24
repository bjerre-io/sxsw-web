import { load as get } from '#lib/server/api.js';
import type { Crew } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => get<{ crew: Crew | null }>(event, '/me/crew');
