import { describe, expect, it } from 'vitest';
import { canStartFile, formerHit, formerLine, formerNameProblem, loggedProspect, prospectProblem } from '../src/lib/companyNames';
import { duplicateText, findDuplicate } from '../src/lib/customerMatch';
import type { ApiCompany } from '../src/lib/queries';

const company = (id: string, name: string, formerNames: string[] = []): ApiCompany => ({
  id, name, formerNames, organizationId: 'o', entityType: 'PRIVATE_LIMITED_COMPANY', businessType: null, establishedYear: null, creditRating: null, contactEmail: null, contactPhone: null,
  createdAt: '2026-12-28T10:00:00Z', updatedAt: '2026-12-28T10:00:00Z',
});

describe('former names', () => {
  const acme = company('1', 'Acme Mills', ['Bharat Knits', 'Old Loom']);

  it('finds a customer by a former name only when the current one does not match', () => {
    expect(formerHit(acme, 'KNIT')).toBe('Bharat Knits');
    expect(formerHit(acme, 'mill')).toBeUndefined();
    expect(formerHit(acme, ' ')).toBeUndefined();
  });

  it('lists them after "formerly"', () => {
    expect(formerLine(acme)).toBe('formerly Bharat Knits, Old Loom');
    expect(formerLine(company('2', 'New'))).toBe('');
  });

  it('refuses blanks, the current name and repeats', () => {
    expect(formerNameProblem(acme, '  ')).toBeTruthy();
    expect(formerNameProblem(acme, 'acme  MILLS')).toBe('That is the current name');
    expect(formerNameProblem(acme, 'old loom')).toBe('Already on the list');
    expect(formerNameProblem(acme, 'Older Loom')).toBeNull();
  });
});

describe('duplicate check', () => {
  const find = (name: string, companies: ApiCompany[]) => findDuplicate({ name }, { companies, deals: [], isAdmin: true });

  it('catches a former name and says so', () => {
    const d = find('Bharat Knits Pvt Ltd', [company('1', 'Acme Mills', ['Bharat Knits'])]);
    expect(d).toMatchObject({ by: 'former', company: { id: '1' } });
    expect(duplicateText(d!)).toContain('formerly Bharat Knits');
  });

  it('prefers a current name', () => {
    expect(find('Bharat Knits', [company('1', 'Acme', ['Bharat Knits']), company('2', 'Bharat Knits')]))
      .toMatchObject({ by: 'name', company: { id: '2' } });
  });
});

describe('prospects', () => {
  it('refuses names already listed or already with a file', () => {
    const files = [{ lenderName: 'Axis Bank' }, { lenderName: null }];
    expect(prospectProblem(' JUNGLE ', [{ name: 'Jungle' }], files)).toContain('already on this list');
    expect(prospectProblem('axis  bank', [], files)).toContain('already has a lender file');
    expect(prospectProblem('Kotak', [{ name: 'Jungle' }], files)).toBeNull();
  });

  it('offers a lender file to lenders, investors and untyped names', () => {
    expect([null, 'lender', 'investor', 'buyer', 'partner'].map((kind) => canStartFile({ kind } as Parameters<typeof canStartFile>[0])))
      .toEqual([true, true, true, false, false]);
  });

  it('knows whether the logged lender is the one that was noted', () => {
    expect(loggedProspect('HDFC', ['Axis Bank', 'HDFC Bank'])).toBe(true);
    expect(loggedProspect('HDFC Bank Ltd', ['HDFC'])).toBe(true);
    expect(loggedProspect('Jungle', ['Axis Bank'])).toBe(false);
    expect(loggedProspect('Axis', ['Praxis Finance'])).toBe(false);
  });
});
