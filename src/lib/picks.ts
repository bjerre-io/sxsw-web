// What is must or maybe, best first (docver sxsw-web, changes/picks.md): a person's own
// ratings, and their crew's by its average. And the filters on it, which are in the address:
// /picks?mode=&year=&of=crew&show=must&stars=4&genre=Rock
import type { Item, Mode, Shared, Triage } from './types.js';

export interface Picked<T extends Item = Item> {
	item: T;
	under: 'must' | 'maybe';
	/** Must 2 to skip 0; the crew's is an average. */
	value: number;
	/** The mean of those given; null without any. */
	stars: number | null;
}

const VALUE: Record<Triage, number> = { must: 2, maybe: 1, skip: 0 };

function sorted<T extends Item>(rated: { item: T; value: number; stars: number | null }[]): Picked<T>[] {
	return rated
		.filter((x) => x.value >= 0.5) // nearer to maybe than to skip
		.map((x) => ({ ...x, under: x.value >= 1.5 ? ('must' as const) : ('maybe' as const) }))
		.sort((a, b) => b.value - a.value || (b.stars ?? 0) - (a.stars ?? 0) || a.item.name.localeCompare(b.item.name, 'en'));
}

export const mine = (items: Item[]) => sorted(items.flatMap((item) => (item.rating?.triage ? [{ item, value: VALUE[item.rating.triage], stars: item.rating.stars }] : [])));

/** The crew's: what at least two rated, or what is settled. Nothing the person has not rated
 * themselves: of that the server only tells who has. */
export const ours = (items: Shared[]) =>
	sorted(
		items.flatMap((item) => {
			const value = item.decision ? VALUE[item.decision.triage] : item.average;
			if (item.for_you || value === null) return [];
			const stars = item.ratings.flatMap((r) => r.stars ?? []);
			return [{ item, value, stars: stars.length ? stars.reduce((a, b) => a + b) / stars.length : null }];
		})
	);

/** A filter; null: any. stars: at least so many, 0 for those without. genre: NO_GENRE for those without. */
export interface Narrow {
	show: 'must' | 'maybe' | null;
	stars: number | null;
	genre: string | null;
}
export const NO_GENRE = '-';

export function readNarrow(p: { get(name: string): string | null }): Narrow {
	const show = p.get('show');
	const stars = p.get('stars') ?? '';
	return { show: show === 'must' || show === 'maybe' ? show : null, stars: /^[0-5]$/.test(stars) ? Number(stars) : null, genre: p.get('genre') || null };
}

export const narrow = <T extends Item>(picks: Picked<T>[], n: Narrow): Picked<T>[] =>
	picks.filter(
		(p) =>
			(n.show === null || p.under === n.show) &&
			(n.stars === null || (n.stars === 0 ? p.stars === null : (p.stars ?? 0) >= n.stars)) &&
			(n.genre === null || (n.genre === NO_GENRE ? !p.item.genres.length : p.item.genres.includes(n.genre)))
	);

/** The genres of these with how many each has, the biggest first; those without come last. */
export function genresOf(picks: Picked[]): { genre: string; count: number }[] {
	const count = new Map<string, number>();
	for (const p of picks) for (const g of p.item.genres.length ? p.item.genres : [NO_GENRE]) count.set(g, (count.get(g) ?? 0) + 1);
	return [...count].map(([genre, count]) => ({ genre, count })).sort((a, b) => Number(a.genre === NO_GENRE) - Number(b.genre === NO_GENRE) || b.count - a.count || a.genre.localeCompare(b.genre, 'en'));
}

export interface Whose {
	mode: Mode;
	year: number;
	crew: boolean;
}

export function picksQuery(w: Whose, n: Narrow): string {
	const q = new URLSearchParams({ mode: w.mode, year: String(w.year) });
	if (w.crew) q.set('of', 'crew');
	if (n.show) q.set('show', n.show);
	if (n.stars !== null) q.set('stars', String(n.stars));
	if (n.genre) q.set('genre', n.genre);
	return q.toString();
}
