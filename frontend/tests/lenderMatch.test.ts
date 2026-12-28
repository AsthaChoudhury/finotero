import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FAMILIES, businessType } from '../src/lib/businessTypes';
import { buildFinancials, type Figures, type FinancialYearInput } from '../src/lib/financials';
import { checkPolicy, eligibility, gapPlan, loanFor, matchLenders, policyBand, type Evidence, type Facts } from '../src/lib/lenderMatch';
import {
  DECLINE_REASONS, NUMBER_RULES, RATINGS, TEXT_RULES, isStale, policyForm, readPolicy, ruleLines, rupees, type Criteria, type LenderPolicy,
} from '../src/lib/lenderPolicy';

const TODAY = '2026-12-28';
const java = (path: string) => readFileSync(`../backend/src/main/java/com/finotero/domain/${path}.java`, 'utf8');

const GOOD: Figures = {
  revenue: 100, otherIncome: 0, depreciation: 4, financeCost: 5, pbt: 11, pat: 8, netWorth: 40, ltDebt: 20, cmltd: 3, stDebt: 15,
  tradePayables: 10, otherCL: 5, inventory: 20, receivables: 25, cash: 6, otherCA: 7, totalAssets: 100, cfo: 6,
};
const year = (y: number, figures: Figures): FinancialYearInput => ({ year: y, basis: 'AUDITED', source: null, figures });
const facts = (over: Partial<Facts> & { years?: FinancialYearInput[]; type?: string } = {}): Facts => {
  const { years = [year(2025, { ...GOOD, revenue: 90 }), year(2026, GOOD)], type = 'mfg_food', ...rest } = over;
  const t = businessType(type);
  return {
    fin: buildFinancials(years, t, 'PRIVATE_LIMITED_COMPANY', 0), family: t.family, entityType: 'PRIVATE_LIMITED_COMPANY', establishedYear: 2010,
    creditRating: null, ask: 5, productIds: ['tl'], productName: (id) => id.toUpperCase(), emi: null, today: TODAY, ...rest,
  };
};
const policy = (criteria: Criteria, over: Partial<LenderPolicy> = {}): LenderPolicy => ({
  id: 'p', lenderId: 'l1', name: 'Term loan', kind: 'TERM', productIds: ['tl'], criteria, policyDate: '2026-11-01', source: null, notes: null, version: 1, updatedAt: '', ...over,
});
const status = (criteria: Criteria, f = facts(), over: Partial<LenderPolicy> = {}) =>
  Object.fromEntries(checkPolicy(policy(criteria, over), f).map((c) => [c.key, c.status]));
const one = (criteria: Criteria, key: string, f = facts(), over: Partial<LenderPolicy> = {}) => checkPolicy(policy(criteria, over), f).find((c) => c.key === key)!;

describe('lists shared with the backend', () => {
  it('match', () => {
    const rules = java('service/impl/PolicyCriteria');
    const numbers = [...rules.matchAll(/Map\.entry\("(\w+)"/g)].map((m) => m[1]);
    expect(numbers.sort()).toEqual(NUMBER_RULES.map(([k]) => k as string).sort());
    TEXT_RULES.forEach(([k]) => expect(rules).toContain(`"${k}"`));
    FAMILIES.forEach(([k]) => expect(rules).toContain(`"${k}"`));
    const quoted = (path: string) => [...java(path).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    expect(quoted('enums/CreditRatings')).toEqual([...RATINGS]);
    expect(quoted('enums/DeclineReasons').sort()).toEqual(DECLINE_REASONS.map(([k]) => k as string).sort());
  });
});

describe('policy form', () => {
  const filled = () => ({ ...policyForm(undefined, TODAY), name: ' Term loan ', kind: 'TERM' as const });
  const withNumbers = (n: Partial<Record<string, string>>) => { const f = filled(); return { ...f, numbers: { ...f.numbers, ...n } }; };
  const problem = (f: ReturnType<typeof filled>) => { const r = readPolicy(f, 'l1', TODAY); return 'problem' in r ? r.problem : ''; };

  it('reads what was typed and leaves out what was not', () => {
    expect(readPolicy(withNumbers({ ticketMin: '0.5', maxDe: '3' }), 'l1', TODAY)).toEqual({
      input: { lenderId: 'l1', name: 'Term loan', kind: 'TERM', productIds: [], criteria: { ticketMin: 0.5, maxDe: 3 }, policyDate: TODAY, source: null, notes: null },
    });
  });
  it('opens a saved policy unchanged', () => {
    const saved = policy({ ticketMax: 25, minRating: 'BBB-', unratedOk: true, familiesOut: ['realty'], bureau: '700+' });
    const { id: _id, version: _v, updatedAt: _u, ...input } = saved;
    expect(readPolicy(policyForm(saved, TODAY), 'l1', TODAY)).toEqual({ input });
  });
  it('says what is wrong', () => {
    expect(problem(filled())).toContain('at least one rule');
    expect(problem(withNumbers({ ticketMin: '5', ticketMax: '2' }))).toContain('larger');
    expect(problem(withNumbers({ tenorMonths: '1.5' }))).toContain('whole number');
    expect(problem(withNumbers({ maxDe: '-1' }))).toContain('Debt / equity');
    expect(problem({ ...withNumbers({ maxDe: '3' }), policyDate: '2027-01-01' })).toContain('future');
    expect(problem({ ...filled(), familiesOnly: ['mfg'], familiesOut: ['mfg'] })).toContain('both');
  });
  it('is stale after 180 days', () => {
    expect(isStale('2026-07-01', TODAY)).toBe(false);
    expect(isStale('2026-06-30', TODAY)).toBe(true);
  });
  it('reads back in words', () => {
    expect(ruleLines({ ticketMin: 0.5, maxDe: 3, minRating: 'BBB-', unratedOk: true })).toEqual([
      ['Smallest ticket', '₹50 lakh'], ['Debt / equity, at most', '3×'], ['External rating, at least', 'BBB-; unrated accepted'],
    ]);
    expect(rupees(-0.25)).toBe('−₹25 lakh');
  });
});

describe('policy checks', () => {
  it('pass, come close, or fail against the limit', () => {
    // Debt is 38 on a net worth of 40.
    expect(status({ maxDe: 1 }).de).toBe('pass');
    expect(status({ maxDe: 0.9 }).de).toBe('near');
    expect(status({ maxDe: 0.5 }).de).toBe('fail');
    expect(one({ maxDe: 0.5 }, 'de').fix).toBe('Add about ₹36 Cr of net worth, or repay about ₹18 Cr.');
    expect(status({ minTurnover: 100 }).turnover).toBe('pass');
    expect(status({ minTurnover: 105 }).turnover).toBe('near');
  });
  it('never read a missing figure as zero', () => {
    const none = facts({ years: [], establishedYear: null, ask: null, productIds: [], type: '' });
    const all: Criteria = {
      ticketMax: 5, minVintage: 3, minTurnover: 1, maxTurnoverDrop: 10, minNetWorth: 1, minEbitdaMargin: 5, patPositiveYears: 2, netWorthPositiveYears: 1, cfoPositiveYears: 1,
      minDscr: 1.2, minIcr: 2, minCurrentRatio: 1, maxDe: 3, maxTolTnw: 3, maxDebtEbitda: 4, maxDebtorDays: 90, maxWcToTurnover: 25, minRating: 'BBB', familiesOut: ['realty'],
    };
    const checks = checkPolicy(policy(all), none);
    expect(checks).toHaveLength(20);
    expect(checks.filter((c) => c.status !== 'unknown' || c.customer != null)).toEqual([]);
    expect(policyBand(checks, false).band).toBe('Not enough on file');
  });
  it('fail a ratio that a negative net worth or a loss leaves without meaning', () => {
    const f = facts({ years: [year(2026, { ...GOOD, netWorth: -5, pbt: -20, pat: -20 })] });
    expect(status({ maxDe: 3, maxTolTnw: 3, maxDebtEbitda: 4 }, f)).toMatchObject({ de: 'fail', tol: 'fail', debtEbitda: 'fail' });
  });
  it('knock out on product, industry, constitution and a small ask, but not on a large one', () => {
    const c: Criteria = { ticketMin: 6, familiesOut: ['fmcg', 'mfg'], entityTypes: ['PARTNERSHIP_FIRM_LLP'] };
    const checks = checkPolicy(policy(c, { productIds: ['cc'] }), facts());
    expect(checks.filter((x) => x.knockout).map((x) => x.key)).toEqual(['product', 'ticket', 'entity', 'sector']);
    expect(policyBand(checks, false)).toMatchObject({ band: 'Excluded' });
    expect(one({ ticketMax: 3 }, 'ticket')).toMatchObject({ status: 'fail', knockout: false, fix: 'Take up to ₹3 Cr here and place the rest elsewhere.' });
  });
  it('need every one of the last years, back to back', () => {
    expect(status({ patPositiveYears: 2 }).patYears).toBe('pass');
    expect(status({ patPositiveYears: 3 }).patYears).toBe('unknown');
    const gap = facts({ years: [year(2023, GOOD), year(2024, GOOD), year(2026, GOOD)] });
    expect(status({ patPositiveYears: 2 }, gap).patYears).toBe('unknown');
    const loss = facts({ years: [year(2025, { ...GOOD, pat: -1 }), year(2026, GOOD)] });
    expect(status({ patPositiveYears: 3 }, loss).patYears).toBe('fail');
  });
  it('use the trader limit for traders only', () => {
    const c: Criteria = { minTurnover: 50, minTurnoverTrader: 200 };
    expect(status(c).turnover).toBe('pass');
    expect(status(c, facts({ type: 'trader' })).turnover).toBe('fail');
  });
  it('compare ratings by grade', () => {
    expect(status({ minRating: 'BBB-' }, facts({ creditRating: 'A' })).rating).toBe('pass');
    expect(status({ minRating: 'BBB-' }, facts({ creditRating: 'BB+' })).rating).toBe('fail');
    expect(status({ minRating: 'BBB-' }).rating).toBe('unknown');
    expect(status({ minRating: 'BBB-', unratedOk: true }).rating).toBe('pass');
  });
  it('add the ask to working-capital limits only for a working-capital policy', () => {
    expect(status({ maxWcToTurnover: 15 }).wc).toBe('pass');
    expect(status({ maxWcToTurnover: 15 }, facts(), { kind: 'WORKING_CAPITAL' }).wc).toBe('fail');
  });
  it('pass interest cover when there is no interest', () => {
    expect(status({ minIcr: 2 }, facts({ years: [year(2026, { ...GOOD, financeCost: 0 })] })).icr).toBe('pass');
  });
});

describe('policy band', () => {
  const check = (s: 'pass' | 'fail' | 'near' | 'unknown', n: number) => Array.from({ length: n }, () => ({ key: 'k', label: '', status: s, customer: null, rule: '' }));
  it('follows the score', () => {
    expect(policyBand(check('pass', 4), false)).toEqual({ score: 72, band: 'Strong' });
    expect(policyBand(check('pass', 4), true)).toEqual({ score: 67, band: 'Possible' });
    expect(policyBand([...check('pass', 1), ...check('fail', 2)], false)).toEqual({ score: 13, band: 'Unlikely' });
  });
  it('does not punish a thin file', () => {
    expect(policyBand([...check('pass', 1), ...check('unknown', 9)], false).band).toBe('Not enough on file');
    expect(policyBand([...check('fail', 1), ...check('unknown', 9)], false)).toEqual({ score: 30, band: 'Stretch' });
  });
});

describe('eligibility', () => {
  const none = { rate: null, months: null };
  it('takes the lowest working-capital method', () => {
    // 20% of 100 less 15 is 5; 75% of 58 less 15 less 15 is 13.5.
    const r = eligibility(policy({ ticketMax: 8 }, { kind: 'WORKING_CAPITAL' }), facts(), none);
    expect(r.methods.map((m) => m.amount)).toEqual([8, 5, 13.5]);
    expect(r.lowest?.name).toBe('Turnover method');
  });
  it('works out what the spare cash repays, and asks for the terms first', () => {
    const p = policy({ minDscr: 1.25, tenorMonths: 60 });
    expect(eligibility(p, facts(), none)).toMatchObject({ lowest: null, methods: [{ amount: null, needs: ['the interest rate'] }] });
    // (12 + 5) ÷ 1.25 − 5 − 3 = 5.6 a year.
    expect(eligibility(p, facts(), { rate: 0, months: 120 }).lowest?.amount).toBeCloseTo(28);
    expect(eligibility(p, facts(), { rate: 12, months: 60 }).lowest?.amount).toBeCloseTo(20.98, 1);
  });
  it('is zero, not negative, when nothing is spare', () => {
    expect(loanFor(-3, 10, 60)).toBe(0);
  });
});

describe('ranking', () => {
  const ev = (over: Partial<Evidence>): Evidence => ({
    lenderId: 'l1', sameCustomer: false, customerName: null, businessType: 'mfg_food', productId: null, outcome: 'WON', pastLogin: true, declineReasons: [],
    decidedOn: null, ticketFrom: null, ticketTo: null, ...over,
  });
  const run = (evidence: Evidence[], policies: LenderPolicy[] = [], f = facts()) => {
    const groups = matchLenders([{ id: 'l1', name: 'Alpha' }], policies, evidence, f);
    const [group, [match]] = Object.entries(groups).find(([, l]) => l.length)!;
    return { group, match };
  };

  it('rewards the same industry more, twice at most', () => {
    expect(run([ev({})])).toMatchObject({ group: 'best', match: { points: 30 } });
    expect(run([ev({}), ev({}), ev({})]).match.points).toBe(60);
    expect(run([ev({ businessType: 'it_services' })])).toMatchObject({ group: 'worth', match: { points: 12 } });
  });
  it('compares no industries while the customer has none', () => {
    expect(run([ev({ businessType: null })], [], facts({ type: '' })).match.points).toBe(12);
  });
  it('gives the same points whether or not the name is shown', () => {
    const [hidden, shown] = [run([ev({})]), run([ev({ customerName: 'Acme' })])];
    expect(hidden.match.points).toBe(shown.match.points);
    expect(hidden.match.good[0]).toContain('a customer');
    expect(shown.match.good[0]).toContain('Acme');
  });
  it('weighs a decline by its reason', () => {
    const no = (declineReasons: string[], businessType = 'mfg_food') => run([ev({ outcome: 'DECLINED', declineReasons, businessType })]);
    expect(no([])).toMatchObject({ group: 'weak', match: { points: -6 } });
    expect(no(['leverage']).match.points).toBe(-5);
    expect(no(['collateral']).match.points).toBe(-4);
    expect(no(['bureau'])).toMatchObject({ group: 'noSignal', match: { points: 0 } });
    expect(no(['sector'])).toMatchObject({ group: 'ruledOut' });
    expect(no(['sector'], 'it_services')).toMatchObject({ group: 'noSignal' });
  });
  it('sorts this customer’s own files first', () => {
    const own = (over: Partial<Evidence>) => ev({ sameCustomer: true, ...over });
    expect(run([own({ outcome: 'LIVE' }), ev({})]).group).toBe('inPlay');
    expect(run([own({ outcome: 'DECLINED', decidedOn: '2026-06-01' }), ev({})]).group).toBe('ruledOut');
    expect(run([own({ outcome: 'DECLINED', decidedOn: '2025-06-01' }), ev({})]).group).toBe('best');
    expect(run([own({ outcome: 'DECLINED' })]).match.ruledOut).toContain('date not recorded');
    expect(run([own({ outcome: 'CUSTOMER_DROPPED' })]).group).toBe('parked');
  });
  it('adds the best policy, the product and the ticket', () => {
    const strong = policy({ maxDe: 3, minTurnover: 10, minNetWorth: 5 });
    const weak = policy({ maxDe: 0.1 }, { id: 'p2', name: 'Other', productIds: ['cc'] });
    const { match } = run([ev({ productId: 'tl', ticketFrom: 5, ticketTo: 10 })], [weak, strong]);
    expect(match.fits[0]).toMatchObject({ band: 'Strong', policy: { name: 'Term loan' } });
    expect(match.points).toBe(30 + 6 + 4 + 25);
    expect(match.math.reduce((s, p) => s + p.points, 0)).toBe(match.points);
    expect(run([], [weak]).group).toBe('ruledOut');
  });
  it('lists gaps that can be closed, once each', () => {
    const groups = matchLenders([{ id: 'l1', name: 'Alpha' }, { id: 'l2', name: 'Beta' }],
      [policy({ maxDe: 0.9, minTurnover: 500 }), policy({ maxDe: 0.9 }, { id: 'p2', lenderId: 'l2' })], [], facts());
    expect(gapPlan(Object.values(groups).flat())).toMatchObject([{ label: 'Debt / equity', lenders: ['Beta', 'Alpha'] }]);
  });
});
