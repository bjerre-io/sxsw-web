import { redirect } from '@sveltejs/kit';
import { api, load as get } from '#lib/server/api.js';
import { MODES, type Crew, type Facets, type ForMe, type Kind, type List, type Mode, type Triage } from '#lib/types.js';
import type { PageServerLoad } from './$types';

/** The home page does without them when they can't be had. */
const invitations = async (event: Parameters<PageServerLoad>[0]) =>
	(await api<{ invites: ForMe[] }>(event, '/me/invites').catch(() => ({ invites: [] }))).invites;

export const load: PageServerLoad = async (event) => {
	// The filter was here once: its addresses are in bookmarks.
	const p = event.url.searchParams;
	if (['mode', 'year', 'genre', 'listed', 'none', 'q'].some((k) => p.has(k))) throw redirect(307, '/explore?' + p);

	const mine = Promise.all([get<{ lists: List[] }>(event, '/me/lists'), get<{ crew: Crew | null }>(event, '/me/crew'), invitations(event)]);
	mine.catch(() => {}); // awaited below
	const { years } = await get<{ years: number[] }>(event, '/years');
	const year = years[0] ?? new Date().getFullYear();
	const [facets, { ratings }, [{ lists }, { crew }, invites]] = await Promise.all([
		Promise.all(MODES.map((m) => get<Facets>(event, `/facets?year=${year}&mode=${m.mode}`))),
		get<{ ratings: { kind: Kind; triage: Triage | null }[] }>(event, `/me/ratings?year=${year}`),
		mine
	]);
	const finds = MODES.map((m) => {
		const of = (t: Triage) => ratings.filter((r) => r.kind === m.kind && r.triage === t).length;
		return { mode: m.mode, must: of('must'), maybe: of('maybe'), rated: of('must') + of('maybe') + of('skip') };
	});
	return {
		year,
		lists,
		crew,
		invites,
		counts: Object.fromEntries(MODES.map((m, i) => [m.mode, facets[i].items])) as Record<Mode, number>,
		showcases: facets[0].showcases ?? 0,
		finds
	};
};
