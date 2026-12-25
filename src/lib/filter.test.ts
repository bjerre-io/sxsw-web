import { expect, test } from 'vitest';
import { listOf, query, readChoice, toggle, toggleStyle } from './filter.js';

const read = (q: string) => readChoice(new URLSearchParams(q), [2027, 2026]);

test('nothing chosen: music of the newest year', () => {
	expect(read('')).toEqual({ mode: 'music', year: 2027, filter: {} });
	expect(read('mode=parties&year=1999')).toEqual({ mode: 'music', year: 2027, filter: {} });
});

test('the URL and the choice go back and forth', () => {
	for (const q of [
		'mode=music&year=2026&genre=Rock&style=Rock%3APost-Punk&q=ireland',
		'mode=music&year=2027&genre=Rock&genre=Electronic&style=Rock%3ANoise&style=Rock%3APunk&style=Electronic%3ANoise&listed=soul&listed=dream+pop&none=1',
		'mode=films&year=2027&genre=Shorts&none=1&q=a+%26+b'
	])
		expect(query(read(q))).toBe(q);
	expect(read('genre=Rock&genre=Electronic&style=Electronic:Noise').filter.picks).toEqual([{ genre: 'Rock' }, { genre: 'Electronic', styles: ['Noise'] }]);
});

test('an address of the form with one choice still works', () => {
	expect(read('genre=Rock&style=Post-Punk').filter).toEqual({ picks: [{ genre: 'Rock', styles: ['Post-Punk'] }] });
	expect(read('genre=post-punk&listed=1&q=uk').filter).toEqual({ picks: [{ listed: 'post-punk' }], q: 'uk' });
	expect(read('none=1').filter).toEqual({ picks: [{ none: true }] });
});

test('what the API would refuse is left out', () => {
	expect(read('style=Ambient&listed=1').filter).toEqual({}); // a style without its genre
	expect(read('genre=Rock&genre=Pop&style=Punk&style=Folk:x').filter).toEqual({ picks: [{ genre: 'Rock' }, { genre: 'Pop' }] });
	expect(read('mode=films&genre=Shorts&style=x&listed=1').filter).toEqual({ picks: [{ genre: 'Shorts' }] });
	expect(read('q=++&genre=&genre=Pop&genre=Pop').filter).toEqual({ picks: [{ genre: 'Pop' }] });
});

test('choices switch on and off', () => {
	let p = toggle(toggle([], { genre: 'Rock' }), { listed: 'soul' });
	p = toggleStyle(toggleStyle(p, 'Rock', 'Punk'), 'Rock', 'Noise');
	expect(p).toEqual([{ genre: 'Rock', styles: ['Punk', 'Noise'] }, { listed: 'soul' }]);
	expect(toggleStyle(toggleStyle(p, 'Rock', 'Punk'), 'Rock', 'Noise')).toEqual([{ genre: 'Rock' }, { listed: 'soul' }]);
	expect(toggle(p, { genre: 'Rock' })).toEqual([{ listed: 'soul' }]);
});

test("the person's list of a choice", () => {
	const l = (filter: object, more: object = {}) => ({ mine: true, fixed: false, mode: 'music' as const, year: 2027, filter, ...more });
	const rock = l({ picks: [{ listed: 'soul' }, { genre: 'Rock', styles: ['Punk', 'Noise'] }], q: 'Austin' });
	const c = read('genre=Rock&style=Rock:Noise&style=Rock:Punk&listed=soul&q=austin');
	expect(listOf([l({}), rock], c)).toBe(rock);
	for (const other of [l({}), l(rock.filter, { mine: false }), l(rock.filter, { year: 2026 }), l({ picks: [{ genre: 'Rock' }, { listed: 'soul' }], q: 'austin' })])
		expect(listOf([other], c)).toBeUndefined();
	expect(listOf([l({}, { fixed: true })], read(''))).toBeUndefined(); // "Waiting for me" is not all the music
});
