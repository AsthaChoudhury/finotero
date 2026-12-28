import { expect, it } from 'vitest';
import { appendRemark } from '../src/lib/remarks';

const now = new Date(2026, 0, 5);

it('adds a dated update after the old text', () => {
  expect(appendRemark('Asked for GST returns \n', ' sent today ', now)).toBe('Asked for GST returns 05/01: sent today');
});

it('starts the remarks when there are none', () => {
  expect(appendRemark(null, 'called', now)).toBe('05/01: called');
});

it('changes nothing for a blank update', () => {
  expect(appendRemark('kept', '  ', now)).toBe('kept');
});
