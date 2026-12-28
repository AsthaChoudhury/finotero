import { describe, expect, it } from 'vitest';
import { businessType } from '../src/lib/businessTypes';
import { creditNoteDoc, creditNoteText, noteTable, snapshotDoc, type DocFacts } from '../src/lib/creditDocs';
import { bankFinance, creditNote, crossChecks, fundingGap, growthRate, isWorkingCapital, signals, whatMatters, type CreditFile } from '../src/lib/creditRead';
import { buildFinancials, type Figures, type FinancialBasis, type FinancialYearInput } from '../src/lib/financials';
import { judge, ratioSheet } from '../src/lib/ratioSheet';
import { creditTab } from '../src/lib/recordTabs';

const year = (y: number, figures: Figures, basis: FinancialBasis = 'AUDITED'): FinancialYearInput => ({ year: y, basis, source: null, figures });
const build = (years: FinancialYearInput[], type = 'mfg_metal', emi = 0) => buildFinancials(years, businessType(type), 'PRIVATE_LIMITED_COMPANY', emi);
const FULL: Figures = {
  revenue: 80, otherIncome: 2, cogs: 60, purchases: 50, depreciation: 4, financeCost: 5, pbt: 11, pat: 8, netWorth: 40, intangibles: 4,
  ltDebt: 20, cmltd: 3, stDebt: 15, tradePayables: 10, otherCL: 5, otherNCL: 0, inventory: 12, receivables: 25, cash: 6, otherCA: 7, fixedAssets: 46, totalAssets: 100,
};
const loan = (over: Partial<CreditFile['loans'][number]> = {}) => ({ type: 'Term loan', sanctioned: 40, outstanding: 38, emi: null, ...over });
const file = (over: Partial<CreditFile> = {}): CreditFile => ({
  type: businessType('mfg_metal'), fin: build([year(2026, FULL)]), loans: [], ask: { amount: 8, products: ['TL'] }, files: { sanctioned: 0, declined: 0 }, pendingDocs: [], ...over,
});
const row = (fin: ReturnType<typeof build>, id: string, type = 'mfg_metal') => ratioSheet(fin, businessType(type))!.rows.find((r) => r.id === id)!;

describe('ratio sheet', () => {
  it('works out the rows the Financials tab does not have', () => {
    const fin = build([year(2026, FULL)]);
    const at = (id: string) => row(fin, id).cells[0].value;
    expect(at('tnw')).toBe(36);
    expect(at('nwc')).toBe(17);
    expect(at('quick')).toBeCloseTo(38 / 33);
    expect(at('mpbf')).toBe(22.5);
    expect(at('stockPower')).toBeCloseTo(0.75 * 2 + 0.75 * 25);
    expect(at('nayak')).toBe(16);
  });
  it('gives the same ratios as the rest of the app', () => {
    const fin = build([year(2026, FULL)]);
    (['tol', 'de', 'icr', 'dscr', 'cr', 'dso', 'dio', 'dpo', 'ccc'] as const).forEach((id) => expect(row(fin, id).cells[0].value).toBe(fin.latest!.row[id]));
  });
  it('says what is missing and what was left out, and never shows zero for it', () => {
    const fin = build([year(2026, { revenue: 80, receivables: 25, netWorth: 40, stDebt: 15 })]);
    expect(row(fin, 'dscr').cells[0]).toEqual({ value: null, missing: ['PAT', 'depreciation', 'finance cost'], partial: [] });
    expect(row(fin, 'de').cells[0].partial).toEqual(['without long-term borrowings']);
    expect(row(fin, 'cr').cells[0].partial).toContain('without trade payables');
    expect(row(fin, 'opEbitda').cells[0].missing).toEqual(['PBT', 'finance cost', 'depreciation']);
  });
  it('names a negative base instead of asking for the figure', () => {
    const fin = build([year(2026, { ...FULL, netWorth: -5 })]);
    expect(row(fin, 'de').cells[0].missing).toEqual(['positive net worth (it is not)']);
  });
  it('judges the latest actual year, not a projection', () => {
    const fin = build([year(2026, FULL), year(2027, { ...FULL, ltDebt: 400 }, 'PROJECTED')]);
    const sheet = ratioSheet(fin, businessType('mfg_metal'))!;
    expect(sheet.years.map((y) => y.year)).toEqual([2026, 2027]);
    expect(sheet.at).toBe(0);
    expect(sheet.rows.find((r) => r.id === 'de')!.tone).toBe('ok');
    expect(ratioSheet(build([year(2027, FULL, 'PROJECTED')]), businessType(''))).toBeNull();
  });
  it('works out 3-year growth only from the year three back', () => {
    expect(row(build([year(2023, { revenue: 10 }), year(2026, FULL)]), 'cagr3').cells.at(-1)!.value).toBeCloseTo(1);
    expect(row(build([year(2024, { revenue: 10 }), year(2026, FULL)]), 'cagr3').cells.at(-1)!.missing).toEqual(['turnover 3 years earlier']);
  });
  it('fits the kind of borrower', () => {
    const ids = (type: string) => ratioSheet(build([year(2026, FULL)], type), businessType(type))!.rows.map((r) => r.id);
    expect(ids('nbfc')).toContain('room');
    expect(ids('nbfc')).not.toContain('mpbf');
    expect(ids('epc_civil')).toContain('orderCover');
    expect(ids('realty')).not.toContain('ccc');
    expect(judge('dso', 100, 'mfg')).toBe('warn');
    expect(judge('dso', 100, 'epc')).toBe('ok');
    expect(judge('icr', 1.4, 'mfg')).toBe('bad');
    expect(judge('de', null, 'mfg')).toBeNull();
  });
  it('leaves the turnover method out above ₹100 Cr', () => {
    const fin = build([year(2026, { ...FULL, revenue: 101 })]);
    expect(ratioSheet(fin, businessType('mfg_metal'))!.rows.some((r) => r.id === 'nayak')).toBe(false);
  });
});

describe('credit read', () => {
  it('runs Tandon on the latest year', () => {
    expect(bankFinance(build([year(2026, FULL)]))).toEqual({ assets: 50, otherLiabilities: 15, gap: 35, margin: 12.5, method2: 22.5, method1: 26.25, shortTerm: 15, headroom: 7.5 });
    expect(bankFinance(build([year(2026, { revenue: 5 })]))).toBeNull();
  });
  it('counts growth by the years between, not the years on file', () => {
    expect(growthRate(build([year(2022, { revenue: 5 }), year(2026, FULL)]))).toMatchObject({ rate: 1, years: 4, from: 2022 });
  });
  it('puts concerns first', () => {
    const list = signals(build([year(2025, FULL), year(2026, { ...FULL, revenue: 60, pbt: -6, pat: -6, netWorth: 30 })]), 'mfg');
    expect(list[0].tone).toBe('bad');
    expect(list.map((s) => s.text).join('\n')).toMatch(/Loss-making[\s\S]*Turnover fell 25\.0%[\s\S]*Net worth fell/);
  });
  it('reads products as working capital or not', () => {
    ['WCDL', 'NF', 'PID/SID', 'B.L', 'I/E', 'Import Financing', 'Cash credit'].forEach((p) => expect(isWorkingCapital(p)).toBe(true));
    ['TL', 'Leasing', 'Venture debt', 'Corporate Card'].forEach((p) => expect(isWorkingCapital(p)).toBe(false));
  });
  it('compares loans with the balance sheet only when every loan has an outstanding amount', () => {
    const fin = build([year(2026, FULL)]);
    expect(crossChecks(fin, [loan()])[0]).toMatchObject({ gap: 0, tone: 'ok' });
    expect(crossChecks(fin, [loan({ outstanding: 10 })])[0].tone).toBe('bad');
    expect(crossChecks(fin, [loan(), loan({ outstanding: null })])[0].tone).toBeNull();
    expect(crossChecks(fin, [])).toEqual([]);
  });
  it('never calls a credit report a mismatch, because its year is not known', () => {
    const [c] = crossChecks(build([year(2026, FULL)]), [], { company: '', revenue: 8 });
    expect(c).toMatchObject({ label: 'Turnover', tone: 'warn' });
    expect(crossChecks(build([year(2026, FULL, 'CREDIT_REPORT')]), [], { company: '', revenue: 8 })).toEqual([]);
  });
  it('sizes the gap on the same cycle and ceiling as the other tabs', () => {
    const fin = build([year(2026, FULL)]);
    const gap = fundingGap(fin, [loan({ type: 'Cash credit', sanctioned: 12 }), loan()]);
    if (!('result' in gap)) throw new Error('expected a gap');
    expect(gap.result.ccc).toBeCloseTo(fin.latest!.row.ccc!);
    expect(gap.result.mpbf).toBe(22.5);
    expect(gap.result.sanctioned).toBe(12);
    expect(gap.result.wcFwd).toBeCloseTo((80 / 365) * fin.latest!.row.ccc!);
    expect(gap.result.sig.some((s) => /charge/.test(s.head))).toBe(false);
    expect(fundingGap(build([year(2026, { revenue: 80 })]), [])).toEqual({ missing: ['receivables', 'trade payables'] });
  });
  it('picks at most six matters, worst first, and says when nothing is on file', () => {
    const list = whatMatters(file({ ask: { amount: 100, products: ['TL'] }, files: { sanctioned: 5, declined: 3 } }));
    expect(list).toHaveLength(6);
    expect(list[0]).toMatchObject({ label: 'Ask against turnover', tone: 'bad' });
    expect(whatMatters(file({ fin: undefined }))[0].label).toBe('Yearly figures');
  });
});

describe('credit note and snapshot', () => {
  const info: DocFacts = { company: 'Test <Foods>', entity: 'Private Limited', type: businessType('mfg_metal'), facts: [['Promoters', 'Two, PAN ABCDE1234F']], today: '2026-12-28', author: 'A' };
  const deal = { live: ['Alpha Bank'], sanctioned: 0, disbursed: 0, mandate: 'signed' };
  const html = (d: { head: string; blocks: string[] }) => d.head + d.blocks.join('');

  it('lowers confidence for weak or single-source figures', () => {
    expect(creditNote(file({ fin: undefined })).confidence).toBe('Low');
    expect(creditNote(file({ loans: [loan()] })).confidence).toBe('High');
    expect(creditNote(file({ fin: build([year(2026, FULL, 'PROVISIONAL')]) })).confidence).toBe('Medium');
  });
  it('shapes a working-capital ask around the Tandon limit', () => {
    expect(creditNote(file({ ask: { amount: 5, products: ['WCDL'] } })).structure[0]).toMatch(/fits inside/);
    expect(creditNote(file({ ask: { amount: 20, products: ['WCDL'] } })).structure[0]).toMatch(/leaves room for ₹7\.50 Cr/);
    expect(creditNote(file({ ask: { amount: null, products: [] } })).structure.join()).not.toMatch(/ask/);
  });
  it('escapes names, hides ID numbers and names no lender in the note', () => {
    const page = html(creditNoteDoc({ file: file({ pendingDocs: ['PAN card', 'GST returns'] }), info }));
    expect(page).toContain('Test &lt;Foods&gt;');
    expect(page).not.toMatch(/ABCDE1234F|PAN card|Alpha Bank/);
    expect(page).toContain('1 identity document');
    const text = creditNoteText({ file: file(), info });
    expect(text).toContain('CREDIT NOTE: Test <Foods>');
    expect(text).not.toContain('ABCDE1234F');
  });
  it('does not say nothing is on file when the figures are', () => {
    const plain = { ...FULL, financeCost: 6, netWorth: 38 };
    const known = creditNoteText({ file: file({ fin: build([year(2026, plain)]) }), info });
    expect(known).toMatch(/STRENGTHS\n• Nothing stands out on these figures/);
    expect(creditNoteText({ file: file({ fin: undefined }), info })).toMatch(/STRENGTHS\n• Nothing on file/);
  });
  it('keeps projections out of the note and the snapshot', () => {
    const fin = build([year(2026, FULL), year(2027, { ...FULL, revenue: 999 }, 'PROJECTED')]);
    expect(noteTable(fin, businessType('mfg_metal'))!.heads.map(([fy]) => fy)).toEqual(['FY26']);
    const page = html(snapshotDoc({ file: file({ fin }), info, deal }));
    expect(page).not.toMatch(/999|FY27/);
    expect(page).toContain('Alpha Bank');
    expect(page).toMatch(/Tandon Method II<\/td><td>22\.5/);
  });
  it('still makes a snapshot with no figures', () => {
    const page = html(snapshotDoc({ file: file({ fin: undefined }), info, deal }));
    expect(page).toContain('No yearly figures are on file');
    expect(page).not.toMatch(/NaN|undefined|null/);
  });
  it('opens an unknown tab on Key numbers', () => {
    expect(creditTab('nope')).toBe('key');
    expect(creditTab('note')).toBe('note');
  });
});
