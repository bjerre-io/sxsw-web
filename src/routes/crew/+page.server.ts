import { load as get } from '#lib/server/api.js';
import type { Crew, ForMe, List, OpenInvite } from '#lib/types.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async (event) => {
	const [{ crew }, { lists }, { invites: open }, { invites }] = await Promise.all([
		get<{ crew: Crew | null }>(event, '/me/crew'),
		get<{ lists: List[] }>(event, '/me/lists'),
		get<{ invites: OpenInvite[] }>(event, '/me/crew/invites'),
		get<{ invites: ForMe[] }>(event, '/me/invites')
	]);
	return { crew, lists: lists.filter((l) => l.count), open, invites };
};
