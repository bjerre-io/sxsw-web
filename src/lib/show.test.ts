import { expect, test } from 'vitest';
import { day, join, num, tabs } from './show.js';

test('dates, numbers and joined parts', () => {
	expect(day('2027-03-13')).toBe('Sat 13 March');
	expect(day('spring')).toBe('spring');
	expect(day('2027-13-45')).toBe('2027-13-45');
	expect(num(1234567)).toBe('1,234,567');
	expect(join('a', null, '', 'b')).toBe('a · b');
});

test('tabs: SXSW, Popular up to 3, Live up to 2, in that order', () => {
	const v = (kind: 'sxsw' | 'popular' | 'live', n: number) => ({ kind, video_id: `${kind}0000000`.slice(0, 10) + n, title: null });
	const t = tabs([v('live', 1), v('popular', 1), v('live', 2), v('live', 3), v('popular', 2), v('popular', 3), v('popular', 4), v('sxsw', 1)]);
	expect(t.map((x) => x.label)).toEqual(['SXSW', 'Popular', 'Popular 2', 'Popular 3', 'Live', 'Live 2']);
	expect(tabs(null)).toEqual([]);
	expect(tabs([{ kind: 'sxsw', video_id: '"><script>x', title: null }])).toEqual([]);
});
