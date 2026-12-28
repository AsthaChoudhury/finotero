import { describe, expect, it } from 'vitest';
import { dealRemarks, headerPins } from '../src/lib/notes';
import type { ApiCompanyNote } from '../src/lib/queries';

const note = (id: string, pinned: boolean, text = id): ApiCompanyNote =>
  ({ id, text, pinned, authorName: 'Asha', createdAt: '2026-12-28T10:00:00Z', canDelete: true });

describe('headerPins', () => {
  it('shows only pinned notes, two at most, in the order they came', () => {
    expect(headerPins([note('a', true), note('b', false), note('c', true), note('d', true)]).map((p) => p.id)).toEqual(['a', 'c']);
  });

  it('is empty while notes load', () => {
    expect(headerPins(undefined)).toEqual([]);
  });

  it('puts a note on one line and cuts a long one at 160 characters', () => {
    expect(headerPins([note('a', true, 'one\n\ntwo')])[0].text).toBe('one two');
    expect(headerPins([note('a', true, 'x'.repeat(160))])[0].text).toBe('x'.repeat(160));
    expect(headerPins([note('a', true, 'x'.repeat(161))])[0].text).toBe(`${'x'.repeat(159)}…`);
  });
});

describe('dealRemarks', () => {
  it('leaves out deals with no remarks and labels the rest', () => {
    const deals = [{ id: '1', remarks: ' call first ' }, { id: '2', remarks: '  ' }, { id: '3', remarks: null }];
    expect(dealRemarks(deals, (d) => `Deal ${d.id}`)).toEqual([{ id: '1', label: 'Deal 1', text: 'call first' }]);
  });
});
