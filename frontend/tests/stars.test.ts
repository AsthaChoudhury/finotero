import { describe, expect, it } from 'vitest';
import { moveStar, placeStar, starredFirst } from '../src/lib/stars';

describe('starredFirst', () => {
  const rows = [['a', 1], ['b', 1], ['c', 1], ['b', 2]] as [string, number][];

  it('puts starred rows first in star order, keeps a customer\'s deals together and leaves the rest alone', () => {
    expect(starredFirst(rows, ['c', 'b'], (r) => r[0])).toEqual([['c', 1], ['b', 1], ['b', 2], ['a', 1]]);
    expect(rows[0]).toEqual(['a', 1]);
  });

  it('ignores stars with no row, such as filtered-out customers', () => {
    expect(starredFirst(rows, ['z'], (r) => r[0])).toEqual(rows);
  });
});

describe('placeStar', () => {
  it('moves a star before or after another', () => {
    expect(placeStar(['a', 'b', 'c'], 'c', 'a', false)).toEqual(['c', 'a', 'b']);
    expect(placeStar(['a', 'b', 'c'], 'a', 'b', true)).toEqual(['b', 'a', 'c']);
  });

  it('stars an unstarred card dropped beside a starred one', () => {
    expect(placeStar(['a', 'b'], 'x', 'a', true)).toEqual(['a', 'x', 'b']);
  });

  it('stars both when dropped beside an unstarred card', () => {
    expect(placeStar(['a', 'b'], 'a', 'x', false)).toEqual(['b', 'a', 'x']);
    expect(placeStar([], 'x', 'y', true)).toEqual(['y', 'x']);
  });

  it('returns the same list when nothing changes', () => {
    const stars = ['a', 'b'];
    expect(placeStar(stars, 'a', 'a', true)).toBe(stars);
    expect(placeStar(stars, 'a', 'b', false)).toBe(stars);
  });
});

describe('moveStar', () => {
  it('moves one place and stops at the ends', () => {
    const stars = ['a', 'b', 'c'];
    expect(moveStar(stars, 'b', -1, stars)).toEqual(['b', 'a', 'c']);
    expect(moveStar(stars, 'b', 1, stars)).toEqual(['a', 'c', 'b']);
    expect(moveStar(stars, 'a', -1, stars)).toBe(stars);
    expect(moveStar(stars, 'c', 1, stars)).toBe(stars);
  });

  it('steps over a star that is not on screen', () => {
    expect(moveStar(['a', 'hidden', 'b'], 'b', -1, ['a', 'b'])).toEqual(['b', 'a', 'hidden']);
  });
});
