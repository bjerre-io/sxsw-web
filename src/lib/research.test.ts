import { expect, test } from 'vitest';
import { pieces } from './research.js';
import type { Research } from './types.js';

const page = (n: number, url = `https://${n}.example/`) => ({ n, doc_id: n, url, kind: 'review', outlet: `Paper ${n}`, title: null, published: null, rating: null, match: 'confirmed' as const });
const summary = (text: string | null, ...citations: ReturnType<typeof page>[]): Research['summary'] => ({ text, status: 'ok', citations });

test('a summary in pieces', () => {
	const got = pieces(summary('Loud [1]. Late, in [brackets] [2][1].', page(1), page(2)));
	expect(got.map((x) => (typeof x === 'string' ? x : x.n))).toEqual(['Loud', 1, '. Late, in [brackets]', 2, 1, '.']);
});

test('no page, no link; nothing to show', () => {
	expect(pieces(summary('Loud [1][3].', page(1, 'javascript:alert(1)')))).toEqual(['Loud', '.']);
	expect(pieces(summary(null))).toEqual([]);
	expect(pieces(null)).toEqual([]);
});
