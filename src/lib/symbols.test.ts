import { expect, test } from 'vitest';

// Symbols are drawn (Icon, Star): the font of the person's phone may not have them.
const sources = import.meta.glob(['/src/**/*.svelte', '/src/**/*.ts', '!/src/**/*.test.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

test('no symbol is written as a character', () => {
	expect(Object.keys(sources).length).toBeGreaterThan(20);
	const found = Object.entries(sources).flatMap(([file, text]) => (text.match(/[\u2190-\u2bff]|\p{Extended_Pictographic}/gu) ?? []).map((c) => `${file} ${c}`));
	expect(found).toEqual([]);
});
