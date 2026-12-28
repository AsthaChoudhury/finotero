import { describe, expect, it } from 'vitest';
import { suggestKeep } from '../src/lib/dataQuality';
import { averageRate, crore, debtTiles, facilityForm, maturingSoon, openAsk, readFacility, total } from '../src/lib/debt';
import type { ApiCompanyFacility } from '../src/lib/queries';

const loan = (o: Partial<ApiCompanyFacility> = {}): ApiCompanyFacility => ({
  id: 'f', lender: 'HDFC Bank', type: null, sanctioned: null, outstanding: null, emi: null, rate: null,
  tenorMonths: null, maturityDate: null, security: null, ...o,
});

describe('totals', () => {
  it('tells nothing on file from zero', () => {
    expect(total([loan()], 'outstanding')).toBeNull();
    expect(total([loan({ outstanding: 0 }), loan()], 'outstanding')).toBe(0);
    expect(total([loan({ outstanding: 2 }), loan({ outstanding: 1.5 })], 'outstanding')).toBe(3.5);
  });
  it('keeps small amounts readable', () => {
    expect(crore(0.0123)).toBe('0.0123');
    expect(crore(12.345)).toBe('12.35');
    expect(crore(0)).toBe('0');
    expect(crore(null)).toBe('—');
  });
});

describe('averageRate', () => {
  it('weighs by outstanding, then by the limit', () => {
    expect(averageRate([loan({ rate: 10, outstanding: 3, sanctioned: 100 }), loan({ rate: 14, sanctioned: 1 })])).toBe(11);
  });
  it('is a plain average without amounts, and null without rates', () => {
    expect(averageRate([loan({ rate: 10 }), loan({ rate: 12 })])).toBe(11);
    expect(averageRate([loan({ outstanding: 5 })])).toBeNull();
  });
});

describe('openAsk', () => {
  const deals = [{ id: 'a', amountRequested: 5 }, { id: 'b', amountRequested: 3 }, { id: 'c', amountRequested: null }];
  it('leaves out a deal that has paid out and has no live file', () => {
    expect(openAsk(deals, [{ dealId: 'a', status: 'disbursed' }, { dealId: 'a', status: 'rejected' }])).toBe(3);
  });
  it('counts one that still has a live file, or was only declined', () => {
    expect(openAsk(deals, [{ dealId: 'a', status: 'disbursed' }, { dealId: 'a', status: 'login' }, { dealId: 'b', status: 'rejected' }])).toBe(8);
    expect(openAsk([deals[2]], [])).toBeNull();
  });
});

describe('maturingSoon', () => {
  it('lists the next 12 months, soonest first', () => {
    const at = (maturityDate: string | null) => loan({ maturityDate });
    const list = [at('2027-12-29'), at('2027-12-28'), at('2026-12-28'), at('2026-12-27'), at(null)];
    expect(maturingSoon(list, '2026-12-28').map((f) => f.maturityDate)).toEqual(['2026-12-28', '2027-12-28']);
  });
});

describe('debtTiles', () => {
  const value = (tiles: ReturnType<typeof debtTiles>, key: string) => tiles.find((t) => t.key === key);
  it('says when some amounts are missing', () => {
    const tiles = debtTiles([loan({ outstanding: 4 }), loan()], 6);
    expect(value(tiles, 'debt')).toMatchObject({ value: '₹4 Cr', note: '1 of 2 facilities with outstanding' });
    expect(value(tiles, 'after')).toMatchObject({ value: '₹10 Cr', note: 'existing + new ask · 1 of 2 facilities with outstanding' });
  });
  it('does not show the new ask alone as debt after funding', () => {
    expect(value(debtTiles([loan()], 6), 'after')?.value).toBe('—');
  });
});

describe('readFacility', () => {
  const form = (o: object) => readFacility({ ...facilityForm(), lender: ' SBI ', ...o });
  it('turns blanks into nulls', () => {
    expect(form({ sanctioned: '5', emi: '0.0125' })).toEqual({
      input: { lender: 'SBI', type: null, sanctioned: 5, outstanding: null, emi: 0.0125, rate: null, tenorMonths: null, maturityDate: null, security: null },
    });
  });
  it('comes back unchanged when an existing loan is saved again', () => {
    const { id, ...saved } = loan({ rate: 9.5, tenorMonths: 60, maturityDate: '2029-03-31' });
    expect(readFacility(facilityForm({ id, ...saved }))).toEqual({ input: saved });
  });
  it.each([
    { lender: ' ' }, { sanctioned: '-1' }, { emi: '0.00001' }, { rate: '101' }, { rate: '9.555' }, { tenorMonths: '1.5' }, { tenorMonths: '0' },
  ])('refuses %o', (o) => expect(form(o)).toHaveProperty('problem'));
});

describe('suggestKeep', () => {
  const c = (id: string, createdAt: string) => ({ id, createdAt });
  it('keeps the one with most deals, then the oldest', () => {
    const list = [c('new', '2026-02-01'), c('old', '2026-01-01')];
    expect(suggestKeep(list, []).id).toBe('old');
    expect(suggestKeep(list, [{ companyId: 'new' }]).id).toBe('new');
  });
});
