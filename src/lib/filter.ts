// The filter page's state, which is its URL: /?mode=&year=&genre=&style=&listed=&none=&q=
import { modeOf, type Filter, type Mode } from './types.js';

export interface Choice {
	mode: Mode;
	year: number;
	filter: Filter;
}

/** Reads a choice from a query or a form; anything the API would refuse is left out. */
export function readChoice(p: { get(name: string): unknown }, years: number[]): Choice {
	const s = (n: string) => String(p.get(n) ?? '').trim();
	const mode = modeOf(s('mode')).mode;
	const year = Number(s('year'));
	const filter: Filter = {};
	const music = mode === 'music';
	if (s('none') === '1') filter.none = true;
	else if (s('genre')) {
		filter.genre = s('genre');
		if (music && s('listed') === '1') filter.listed = true;
		else if (music && s('style')) filter.style = s('style');
	}
	if (s('q')) filter.q = s('q');
	return { mode, year: years.includes(year) ? year : (years[0] ?? new Date().getFullYear()), filter };
}

/** The choice as form fields or query parameters, for this app's URL and the API's. */
export function fields(c: Choice): [string, string][] {
	const f = c.filter;
	const out: [string, string][] = [
		['mode', c.mode],
		['year', String(c.year)]
	];
	if (f.none) out.push(['none', '1']);
	if (f.genre) out.push(['genre', f.genre]);
	if (f.listed) out.push(['listed', '1']);
	if (f.style) out.push(['style', f.style]);
	if (f.q) out.push(['q', f.q]);
	return out;
}

export const query = (c: Choice) => new URLSearchParams(fields(c)).toString();

/** The page for the choice with another genre (and the same keyword). */
export const pick = (c: Choice, genre: Filter) =>
	'/?' + query({ ...c, filter: { ...genre, ...(c.filter.q ? { q: c.filter.q } : {}) } });
