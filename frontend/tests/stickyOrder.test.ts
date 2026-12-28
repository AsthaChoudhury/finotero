import { expect, it } from 'vitest';
import { keepOrder } from '../src/lib/stickyOrder';

it('uses the sorted order when nothing is pinned', () => {
  expect(keepOrder(null, ['b', 'a'])).toEqual(['b', 'a']);
});

it('holds rows in place, including one that no longer matches, and puts new ones last', () => {
  expect(keepOrder(['a', 'b', 'c'], ['c', 'new', 'a'])).toEqual(['a', 'b', 'c', 'new']);
});
