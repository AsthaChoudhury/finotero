import { describe, expect, it } from 'vitest';
import { companyKey, dealsWithoutAmount, placeholderFiles, similarCompanies } from '../src/lib/dataQuality';

const co = (...names: string[]) => names.map((name) => ({ id: name, name }));
const names = (groups: { name: string }[][]) => groups.map((g) => g.map((c) => c.name));
const file = (id: string, over = {}) => ({
  id, dealId: 'd1', companyId: 'c1', companyName: 'Acme', status: 'login', lenderId: null as string | null, lenderName: null as string | null,
  loggedAmount: null, sanctionedAmount: null, loginDate: null, outcomeDate: null, lenderRemarks: null, nextAction: null,
  nextActionDate: null, ...over,
});
const named = (id: string, over = {}) => file(id, { lenderId: 'l1', lenderName: 'Lender A', ...over });
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('similarCompanies', () => {
  it('ignores case, spacing, punctuation and legal words', () => {
    expect(companyKey('The Acme Knit-Mills Pvt. Ltd.')).toBe(companyKey('acme knitmills'));
    expect(companyKey('Acme & Co')).toBe(companyKey('ACME and Co.'));
    expect(companyKey('Acme & Sons')).toBe(companyKey('Acme and Sons'));
    expect(names(similarCompanies(co('Acme Infra', 'Zenith Foods', 'acme infra LLP')).same)).toEqual([['Acme Infra', 'acme infra LLP']]);
  });

  it('lists close names apart from exact ones', () => {
    const r = similarCompanies(co('Bluewave', 'Bluewave Land', 'Zenith Foods'));
    expect(r.same).toEqual([]);
    expect(names(r.alike)).toEqual([['Bluewave', 'Bluewave Land']]);
    expect(names(similarCompanies(co('Aradna Mills', 'Aradnaa Mill')).alike)).toHaveLength(1);
  });

  it('shows a repeated company once in a close pair', () => {
    expect(names(similarCompanies(co('Bluewave', 'Bluewave Ltd', 'Bluewave Land')).alike)).toEqual([['Bluewave', 'Bluewave Ltd', 'Bluewave Land']]);
  });

  it('does not match on very short or empty names', () => {
    expect(similarCompanies(co('AB', 'ab', 'Ltd', 'Pvt Ltd', 'Acme', 'Acme Land'))).toEqual({ same: [], alike: [] });
  });
});

describe('dealsWithoutAmount', () => {
  const deal = (id: string, amountRequested: number | null) => ({ id, companyId: 'c1', companyName: 'Acme', amountRequested });
  it('lists only deals with a live file, and treats zero as missing', () => {
    const deals = [deal('none', null), deal('zero', 0), deal('ok', 5), deal('settled', null), deal('nofile', null)];
    const files = [
      named('1', { dealId: 'none' }), named('2', { dealId: 'zero' }), named('3', { dealId: 'ok' }),
      named('4', { dealId: 'settled', status: 'rejected' }),
    ];
    expect(ids(dealsWithoutAmount(deals, files))).toEqual(['none', 'zero']);
  });
});

describe('placeholderFiles', () => {
  it('finds an empty file with no lender beside a real one', () => {
    expect(ids(placeholderFiles([file('p'), named('a')], []))).toEqual(['p']);
    expect(ids(placeholderFiles([file('p', { lenderId: 'x', lenderName: 'Unassigned' }), named('a')], []))).toEqual(['p']);
  });

  it('leaves alone a deal where no lender has been approached', () => {
    expect(placeholderFiles([file('p'), named('a', { dealId: 'd2' })], [])).toEqual([]);
  });

  it.each([
    ['loggedAmount', 0], ['sanctionedAmount', 2], ['loginDate', '2026-12-01'], ['outcomeDate', '2026-12-01'],
    ['lenderRemarks', 'called'], ['nextAction', 'call'], ['nextActionDate', '2026-12-30'],
  ])('leaves alone a file with %s', (field, value) => {
    expect(placeholderFiles([file('p', { [field]: value }), named('a')], [])).toEqual([]);
  });

  it('leaves alone a file with money released', () => {
    expect(placeholderFiles([file('p'), named('a')], [{ applicationId: 'p' }])).toEqual([]);
  });
});
