// The picks of a mode's year, for the page and its cards.
import type { RequestEvent } from '@sveltejs/kit';
import { mine, ours, type Picked, type Whose } from '#lib/picks.js';
import type { Crew, Item, Shared } from '#lib/types.js';
import { load as get } from './api.js';

export interface Picks {
	crew: Crew | null;
	whose: Whose;
	picks: Picked<Item | Shared>[];
	/** The crew's: how many the person has not rated and somebody else has, and how many only they have. */
	waiting: number;
	alone: number;
}

export async function picksOf(event: RequestEvent, asked: Whose): Promise<Picks> {
	const { crew } = await get<{ crew: Crew | null }>(event, '/me/crew');
	const whose = { ...asked, crew: asked.crew && !!crew && crew.members.length > 1 };
	const q = `year=${whose.year}&mode=${whose.mode}`;
	if (!whose.crew) return { crew, whose, picks: mine((await get<{ items: Item[] }>(event, '/items?' + q)).items), waiting: 0, alone: 0 };
	const { items } = await get<{ items: Shared[] }>(event, '/me/together?' + q);
	const rated = items.filter((x) => !x.for_you);
	return { crew, whose, picks: ours(rated), waiting: items.length - rated.length, alone: rated.filter((x) => x.average === null && !x.decision).length };
}
