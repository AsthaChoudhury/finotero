import { describe, expect, it } from 'vitest';
import { mandateEvents } from '../src/lib/mandateHistory';

const deal = (id: string) => ({
  id, mandateApprovedAt: null, mandateSentAt: '2026-12-01', mandateDate: null, mandateFwdAt: '2026-12-05',
});

describe('mandateEvents', () => {
  it("does not let one deal's mandate emails hide another deal's events", () => {
    const messages = [{ dealId: 'a', kind: 'mandate' }, { dealId: 'a', kind: 'mandate_forward' }];
    expect(mandateEvents([deal('a'), deal('b')], messages)).toEqual([
      ['2026-12-01', 'Mandate sent to customer'],
      ['2026-12-05', 'Mandate forwarded to lender'],
    ]);
  });

  it('shows both steps when nothing was logged, and leaves out dates that are not set', () => {
    expect(mandateEvents([deal('a')], [])).toHaveLength(2);
  });
});
