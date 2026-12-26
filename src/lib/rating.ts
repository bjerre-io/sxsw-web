import type { Rating } from './types.js';

/** A rating with a change made to it. Stars and a note may be there without must, maybe or
 * skip; with nothing left it is none. */
export function rated(before: Rating | null, change: Partial<Rating>): Rating | null {
	const r: Rating = { triage: null, stars: null, note: null, note_shared: false, ...before, ...change };
	return r.triage || r.stars || r.note ? r : null;
}
