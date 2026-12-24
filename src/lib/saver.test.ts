import { expect, test, vi } from 'vitest';
import { Saver } from './saver.js';
import type { Rating } from './types.js';

const r = (triage: Rating['triage'], stars: number | null = null): Rating => ({ triage, stars, note: null });

/** A put whose calls are answered by hand. */
function slow() {
	const calls: { r: Rating | null; ok: () => void; fail: () => void }[] = [];
	const put = (r: Rating | null) => new Promise<void>((ok, no) => calls.push({ r, ok, fail: () => no(new Error('down')) }));
	return { calls, put };
}
const tick = () => new Promise((r) => setTimeout(r));

test('one at a time, and only the last of those that waited', async () => {
	const { calls, put } = slow();
	const back = vi.fn();
	const s = new Saver(null, put, back);
	const done = s.set(r('must'));
	s.set(r('maybe'));
	s.set(r('skip', 2));
	expect(calls.map((c) => c.r)).toEqual([r('must')]);
	calls[0].ok();
	await tick();
	expect(calls.map((c) => c.r)).toEqual([r('must'), r('skip', 2)]);
	calls[1].ok();
	await done;
	expect(back).not.toHaveBeenCalled();
});

test('a failure goes back to what the server has', async () => {
	const { calls, put } = slow();
	const back = vi.fn();
	const s = new Saver(r('maybe'), put, back);
	const done = s.set(r('must'));
	calls[0].fail();
	await done;
	expect(back).toHaveBeenCalledWith(r('maybe'), new Error('down'));
	// and the next one is tried again
	const again = s.set(null);
	expect(calls[1].r).toBeNull();
	calls[1].ok();
	await again;
	expect(back).toHaveBeenCalledTimes(1);
});

test('a failure with a newer rating waiting tries that one', async () => {
	const { calls, put } = slow();
	const back = vi.fn();
	const s = new Saver(null, put, back);
	const done = s.set(r('must'));
	s.set(r('skip'));
	calls[0].fail();
	await tick();
	expect(calls[1].r).toEqual(r('skip'));
	calls[1].fail();
	await done;
	expect(back).toHaveBeenCalledTimes(1);
	expect(back.mock.calls[0][0]).toBeNull();
});
