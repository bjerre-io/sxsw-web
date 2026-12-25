import { expect, test } from 'vitest';
import { genresOf, mine, narrow, NO_GENRE, ours, picksQuery, readNarrow, type Picked } from './picks.js';
import type { Item, Shared, Triage } from './types.js';

let id = 0;
const item = (name: string, triage?: Triage, stars: number | null = null, genres: string[] = []): Item => ({
	id: ++id, name, genre: null, genres, detail: null, country: null, thumbnail: null,
	rating: triage ? { triage, stars, note: null } : null
});
const names = (picks: Picked[]) => picks.map((p) => p.item.name);
const any = { show: null, stars: null, genre: null };

test('musts first, in each the most stars first, then by name; no skips', () => {
	const picks = mine([
		item('five maybe', 'maybe', 5), item('plain must', 'must'), item('b must 4', 'must', 4), item('skip', 'skip', 5),
		item('plain maybe', 'maybe'), item('A must 4', 'must', 4), item('must 5', 'must', 5), item('unrated')
	]);
	expect(names(picks)).toEqual(['must 5', 'A must 4', 'b must 4', 'plain must', 'five maybe', 'plain maybe']);
	expect(picks.map((p) => p.under)).toEqual(['must', 'must', 'must', 'must', 'maybe', 'maybe']);
});

/** What the crew gave it, as the server tells who has rated it; settled: its decision. */
function shared(name: string, given: [Triage, number?][], settled?: Triage): Shared {
	const points = given.map(([t]) => ({ must: 2, maybe: 1, skip: 0 })[t]);
	return {
		...item(name, given[0]?.[0]), group: 'close', for_you: false, result: null, stars: null,
		average: points.length > 1 ? points.reduce((a, b) => a + b) / points.length : null,
		ratings: given.map(([triage, stars]) => ({ name: '', you: false, rated: true, triage, stars: stars ?? null, note: null })),
		decision: settled ? { triage: settled, note: null, by: null, changed: false } : null
	};
}

test("the crew's: by the average, then the stars given; what is settled counts in its place", () => {
	const picks = ours([
		shared('must and skip', [['must', 5], ['skip']]), shared('must and maybe', [['must', 5], ['maybe', 5]]),
		shared('two musts', [['must'], ['must']]), shared('two musts, one with stars', [['must', 3], ['must']]),
		shared('two skips', [['skip'], ['skip']]), shared('one maybe of three', [['maybe'], ['skip'], ['skip']]),
		shared('only one', [['must', 5]]), shared('settled as must', [['maybe'], ['skip']], 'must'), shared('settled as skip', [['must'], ['skip']], 'skip'),
		{ ...shared('not rated by me', [['must'], ['must']]), for_you: true, average: null }
	]);
	expect(names(picks)).toEqual(['two musts, one with stars', 'settled as must', 'two musts', 'must and maybe', 'must and skip']);
	expect(picks.map((p) => p.under)).toEqual(['must', 'must', 'must', 'must', 'maybe']);
	expect(picks[3].stars).toBe(5);
});

test('filters narrow each other, and the genres are those that are there', () => {
	const picks = mine([item('a', 'must', 5, ['Rock']), item('b', 'must', null, ['soul', 'funk']), item('c', 'maybe', 4, ['Rock']), item('d', 'maybe', 3)]);
	const of = (n: object) => names(narrow(picks, { ...any, ...n }));
	expect(of({})).toEqual(['a', 'b', 'c', 'd']);
	expect(of({ stars: 4 })).toEqual(['a', 'c']);
	expect(of({ stars: 0 })).toEqual(['b']);
	expect(of({ genre: 'Rock', show: 'maybe' })).toEqual(['c']);
	expect(of({ genre: 'funk' })).toEqual(['b']);
	expect(of({ genre: NO_GENRE })).toEqual(['d']);
	expect(genresOf(picks)).toEqual([{ genre: 'Rock', count: 2 }, { genre: 'funk', count: 1 }, { genre: 'soul', count: 1 }, { genre: NO_GENRE, count: 1 }]);
});

test('the address holds it all, and what it does not know is left out', () => {
	const n = { show: 'must', stars: 0, genre: 'Folk, World, & Country' } as const;
	const q = picksQuery({ mode: 'music', year: 2027, crew: true }, n);
	expect(q).toBe('mode=music&year=2027&of=crew&show=must&stars=0&genre=Folk%2C+World%2C+%26+Country');
	expect(readNarrow(new URLSearchParams(q))).toEqual(n);
	expect(readNarrow(new URLSearchParams('show=skip&stars=9&genre='))).toEqual(any);
});
