import { expect, test } from 'vitest';
import { moveBefore, moveShown } from './order.js';

test('moves an item before another, to the end, or nowhere', () => {
	expect(moveBefore([1, 2, 3, 4], 4, 1)).toEqual([4, 1, 2, 3]);
	expect(moveBefore([1, 2, 3, 4], 1, 3)).toEqual([2, 1, 3, 4]);
	expect(moveBefore([1, 2, 3, 4], 2, null)).toEqual([1, 3, 4, 2]);
	expect(moveBefore([1, 2, 3], 2, 2)).toEqual([1, 2, 3]);
	expect(moveBefore([1, 2, 3], 9, 1)).toEqual([1, 2, 3]);
	expect(moveBefore([1, 2, 3], 1, 9)).toEqual([1, 2, 3]);
});

test('with hidden items, the end is after the last shown one', () => {
	expect(moveShown([1, 2, 3, 4, 5], [1, 3], 1, null)).toEqual([2, 3, 1, 4, 5]);
	expect(moveShown([1, 2, 3, 4, 5], [1, 3, 5], 3, 1)).toEqual([3, 1, 2, 4, 5]);
	expect(moveShown([1, 2, 3], [2], 2, null)).toEqual([1, 2, 3]);
});
