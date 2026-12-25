// The filter page's state, which is its URL:
// /explore?mode=&year=&genre=Rock&genre=Pop&style=Rock:Post-Punk&listed=soul&none=1&q=
import { modeOf, type Filter, type List, type Mode, type Pick } from './types.js';

export interface Choice {
	mode: Mode;
	year: number;
	filter: Filter;
}

/** Reads a choice from a query or a form; anything the API would refuse is left out. The
 * form with one genre (genre=Rock&style=Punk, genre=soul&listed=1) is in old bookmarks. */
export function readChoice(p: { get(name: string): unknown; getAll(name: string): unknown[] }, years: number[]): Choice {
	const s = (n: string) => String(p.get(n) ?? '').trim();
	const all = (n: string) => [...new Set(p.getAll(n).map((x) => String(x).trim()))].filter(Boolean);
	const mode = modeOf(s('mode')).mode;
	const year = Number(s('year'));
	const music = mode === 'music';
	let genres = all('genre');
	let listed = music ? all('listed') : [];
	const styles = music ? all('style') : [];
	if (listed.length === 1 && listed[0] === '1') [genres, listed] = [[], genres.slice(0, 1)];
	const within = (genre: string) => styles.flatMap((x) => (x.startsWith(genre + ':') ? x.slice(genre.length + 1) : genres.length === 1 ? x : []));
	const picks: Pick[] = [
		...genres.map((genre) => ({ genre, ...(within(genre).length ? { styles: within(genre) } : {}) })),
		...listed.map((listed) => ({ listed })),
		...(s('none') === '1' ? [{ none: true }] : [])
	].slice(0, 50);
	const filter: Filter = {};
	if (picks.length) filter.picks = picks;
	if (s('q')) filter.q = s('q');
	return { mode, year: years.includes(year) ? year : (years[0] ?? new Date().getFullYear()), filter };
}

/** The choice as form fields or query parameters, for this app's URL and the API's. A
 * style says its genre, since some are in two. */
export function fields(c: Choice): [string, string][] {
	const picks = c.filter.picks ?? [];
	return [
		['mode', c.mode],
		['year', String(c.year)],
		...picks.flatMap((p): [string, string][] => (p.genre ? [['genre', p.genre]] : [])),
		...picks.flatMap((p) => (p.styles ?? []).map((s): [string, string] => ['style', `${p.genre}:${s}`])),
		...picks.flatMap((p): [string, string][] => (p.listed ? [['listed', p.listed]] : [])),
		...picks.flatMap((p): [string, string][] => (p.none ? [['none', '1']] : [])),
		...(c.filter.q ? [['q', c.filter.q] as [string, string]] : [])
	];
}

export const query = (c: Choice) => new URLSearchParams(fields(c)).toString();

const isPick = (a: Pick, b: Pick) => a.genre === b.genre && a.listed === b.listed && !a.none === !b.none;
export const has = (picks: Pick[], p: Pick) => picks.some((x) => isPick(x, p));

/** A genre, one of SXSW's words or "no genre", on or off. */
export const toggle = (picks: Pick[], p: Pick): Pick[] => (has(picks, p) ? picks.filter((x) => !isPick(x, p)) : [...picks, p]);

/** A style of a chosen genre, on or off. Without any the whole genre counts. */
export const toggleStyle = (picks: Pick[], genre: string, style: string): Pick[] =>
	picks.map((p) => {
		if (p.genre !== genre) return p;
		const styles = p.styles?.includes(style) ? p.styles.filter((s) => s !== style) : [...(p.styles ?? []), style];
		return styles.length ? { genre, styles } : { genre };
	});

/** The person's own list that was made from this choice, however it was put together. */
export function listOf<L extends Made>(lists: L[], c: Choice): L | undefined {
	const key = (f: Filter) =>
		JSON.stringify([(f.picks ?? []).map((p) => JSON.stringify([p.genre, p.listed, !!p.none, [...(p.styles ?? [])].sort()])).sort(), (f.q ?? '').trim().toLowerCase()]);
	return lists.find((l) => l.mine && !l.fixed && l.mode === c.mode && l.year === c.year && key(l.filter) === key(c.filter));
}
type Made = { [K in 'mine' | 'fixed' | 'mode' | 'year' | 'filter']: List[K] };
