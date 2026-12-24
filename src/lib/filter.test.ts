import { expect, test } from 'vitest';
import { pick, query, readChoice } from './filter.js';

const read = (q: string) => readChoice(new URLSearchParams(q), [2027, 2026]);

test('nothing chosen: music of the newest year', () => {
	expect(read('')).toEqual({ mode: 'music', year: 2027, filter: {} });
	expect(read('mode=parties&year=1999')).toEqual({ mode: 'music', year: 2027, filter: {} });
});

test('the URL and the choice go back and forth', () => {
	for (const q of [
		'mode=music&year=2026&genre=Rock&style=Post-Punk&q=ireland',
		'mode=music&year=2027&genre=post-punk&listed=1',
		'mode=films&year=2027&none=1&q=a+%26+b'
	])
		expect(query(read(q))).toBe(q);
});

test('what the API would refuse is left out', () => {
	expect(read('style=Ambient').filter).toEqual({}); // a style without its genre
	expect(read('mode=films&genre=Shorts&style=x&listed=1').filter).toEqual({ genre: 'Shorts' });
	expect(read('none=1&genre=Rock').filter).toEqual({ none: true });
	expect(read('q=++').filter).toEqual({});
});

test('another genre keeps the keyword', () => {
	expect(pick(read('genre=Rock&style=Punk&q=noisy'), { genre: 'Folk' })).toBe('/?mode=music&year=2027&genre=Folk&q=noisy');
	expect(pick(read('genre=Rock'), {})).toBe('/?mode=music&year=2027');
});
