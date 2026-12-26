import { redirect } from '@sveltejs/kit';
import { listens } from '#lib/server/listens.js';
import { load as get } from '#lib/server/api.js';
import { modeOf, type Artist, type Crew, type Film, type Session, type Speaker } from '#lib/types.js';
import type { PageServerLoad } from './$types';

// What the crew listens to together; the page goes on from here by itself.
export const load: PageServerLoad = async (event) => {
	if (!listens(event.locals)) throw redirect(303, '/crew');
	const [{ crew }, { session }] = await Promise.all([get<{ crew: Crew | null }>(event, '/me/crew'), get<{ session: Session | null }>(event, '/me/crew/session')]);
	if (!crew) throw redirect(303, '/crew');
	const card = session && (await get<Artist | Film | Speaker>(event, `/${modeOf(session.mode).path}/${session.item.id}`));
	return { crew, session, card };
};
