import { expect, test } from 'vitest';
import { rated } from './rating.js';

test('stars and a note stand by themselves; with nothing left there is no rating', () => {
	const four = rated(null, { stars: 4 });
	expect(four).toEqual({ triage: null, stars: 4, note: null, note_shared: false });
	expect(rated(four, { triage: 'must' })).toMatchObject({ triage: 'must', stars: 4 });
	expect(rated(four, { stars: null })).toBeNull();
	expect(rated(null, { note: 'hm' })).toMatchObject({ triage: null, note: 'hm' });
	expect(rated(null, { note_shared: true })).toBeNull();
});
