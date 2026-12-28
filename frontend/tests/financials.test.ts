import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BUSINESS_TYPES, businessType, traitRows, typeAsks, typeRows } from '../src/lib/businessTypes';
import { axisTicks, filesByStage, limitsByLender } from '../src/lib/charts';
import { debtTiles } from '../src/lib/debt';
import {
  FIGURES, buildFinancials, changeUnit, emiRunway, fmtAmount, lenderLens, nextYear, readYear, yearForm,
  type Figures, type FinancialBasis, type FinancialYearInput, type YearForm,
} from '../src/lib/financials';
import { STAGES } from '../src/types/pipeline';

const year = (y: number, figures: Figures, basis: FinancialBasis = 'AUDITED'): FinancialYearInput => ({ year: y, basis, source: null, figures });
const build = (years: FinancialYearInput[], type = '', emi = 0) => buildFinancials(years, businessType(type), 'PRIVATE_LIMITED_COMPANY', emi);
const latest = (figures: Figures, type = '', emi = 0) => build([year(2026, figures)], type, emi).latest!.row;
const texts = (years: FinancialYearInput[], type = '') => build(years, type).checks.map((c) => c.text).join('\n');

const FULL: Figures = {
  revenue: 100, otherIncome: 2, cogs: 60, purchases: 50, depreciation: 4, financeCost: 5, pbt: 11, pat: 8, netWorth: 40, unsecuredPromoter: 10,
  ltDebt: 20, cmltd: 3, stDebt: 15, tradePayables: 10, otherCL: 5, inventory: 12, receivables: 25, cash: 6, otherCA: 7, fixedAssets: 50, totalAssets: 100,
};

describe('ratios', () => {
  it('are worked out from the figures', () => {
    const r = latest(FULL);
    expect(r.opEbitda).toBe(18);
    expect(r.cashProfit).toBe(12);
    expect(r.debt).toBe(38);
    expect(r.debtTerm).toBe(13);
    expect(r.tol).toBe(1.5);
    expect(r.tolAdj).toBe(1);
    expect(r.de).toBe(0.95);
    expect(r.deAdj).toBeCloseTo(28 / 50);
    expect(r.icr).toBe(3.6);
    expect(r.dscr).toBeCloseTo(17 / 8);
    expect(r.dscrCore).toBeCloseTo(15 / 8);
    expect(r.ca).toBe(50);
    expect(r.cl).toBe(33);
    expect(r.drawingPower).toBe(22.5);
    expect(r.dso).toBeCloseTo(91.25);
    expect(r.dio).toBeCloseTo(73);
    expect(r.dpo).toBeCloseTo(73);
    expect(r.ccc).toBeCloseTo(91.25);
  });
  it('are blank, not zero, when a figure is missing', () => {
    const r = latest({ revenue: 100, inventory: 5 });
    [r.opEbitda, r.cashProfit, r.debt, r.tol, r.de, r.dscr, r.cr, r.dso, r.ccc, r.drawingPower].forEach((v) => expect(v).toBeNull());
    expect(r.dio).toBeCloseTo(18.25);
  });
  it('do not divide by a negative or empty net worth', () => {
    const r = latest({ ...FULL, netWorth: -5 });
    [r.tol, r.de, r.roe, r.lev, r.roce].forEach((v) => expect(v).toBeNull());
    expect(latest({ ...FULL, revenue: 0 }).ebM).toBeNull();
    expect(latest({ ...FULL, financeCost: 0 }).icr).toBeNull();
  });
  it('take exceptional items out, and fall back to the printed EBITDA', () => {
    expect(latest({ ...FULL, exceptional: -3 }).opEbitda).toBe(21);
    const printed = latest({ ebitda: 10, otherIncome: 1, revenue: 50 });
    expect([printed.opEbitda, printed.ebitdaPrinted]).toEqual([9, true]);
  });
  it('use EMIs for DSCR only in the latest year and without current maturities', () => {
    const { cmltd: _, ...without } = FULL;
    const fin = build([year(2025, without), year(2026, without)], '', 0.5);
    expect(fin.rows[0].dscr).toBeNull();
    expect(fin.rows[1].dscr).toBeCloseTo(17 / 11);
    expect(latest(FULL, '', 0.5).dscrHow).toBe('maturities');
  });
  it('work out creditor days on cost when purchases are a small part of it', () => {
    expect(latest({ revenue: 100, cogs: 73, purchases: 10, tradePayables: 7.3 }).dpo).toBeCloseTo(36.5);
  });
});

describe('years', () => {
  it('grow only between back-to-back actual years', () => {
    const fin = build([year(2026, { revenue: 15 }), year(2023, { revenue: 8 }), year(2025, { revenue: 10 }), year(2027, { revenue: 30 }, 'PROJECTED')]);
    expect(fin.years.map((y) => y.year)).toEqual([2023, 2025, 2026, 2027]);
    expect(fin.rows.map((r) => r.revG)).toEqual([null, null, 0.5, 1]);
    expect(build([year(2025, { revenue: 10 }, 'PROJECTED'), year(2026, { revenue: 15 })]).rows[1].revG).toBeNull();
  });
  it('never take a projection as the latest year', () => {
    const fin = build([year(2026, FULL), year(2027, FULL, 'PROJECTED')]);
    expect(fin.latest!.year.year).toBe(2026);
    expect(fin.actual).toHaveLength(1);
    expect(build([year(2027, FULL, 'PROJECTED')]).latest).toBeNull();
  });
  it('are shown in lakh for a small company', () => {
    expect(build([year(2026, { revenue: 9 })]).scale).toBe('L');
    expect(build([year(2026, { revenue: 9, totalAssets: 11 })]).scale).toBe('Cr');
    expect(build([]).scale).toBe('Cr');
    expect([fmtAmount(0.5, 'L'), fmtAmount(-12.34, 'Cr'), fmtAmount(12345, 'Cr'), fmtAmount(0.004, 'auto'), fmtAmount(null, 'Cr')])
      .toEqual(['₹50.0 L', '−₹12.3 Cr', '₹12,345 Cr', '₹0.40 L', '—']);
  });
});

describe('type of business', () => {
  const ids = (type: string, figures: Figures = FULL) => build([year(2026, figures)], type).table.map((r) => r.id);
  it('decides the rows shown', () => {
    expect(ids('epc_civil')).toContain('orderBook');
    expect(ids('')).not.toContain('orderBook');
    expect(ids('nbfc')).not.toContain('dio');
    expect(ids('mfg_metal')).toContain('fixedTurn');
    expect(ids('mfg_metal')).not.toContain('grossBlock');
  });
  it('lists what is missing until it is on file', () => {
    const missing = (figures: Figures) => build([year(2026, figures)], 'mfg_small').missing.map(([k]) => k);
    expect(missing({ revenue: 1 })).toEqual(['unsecuredPromoter', 'grossBlock', 'capacityUtil']);
    expect(missing({ revenue: 1, unsecuredPromoter: 0, grossBlock: 2 })).toEqual(['capacityUtil']);
  });
  it('asks a firm for partner loans and a loss-making company for its burn', () => {
    expect(typeAsks(businessType(null), 'PARTNERSHIP_FIRM_LLP', true).map(([k]) => k)).toEqual(['unsecuredPromoter', 'burnMonthly']);
  });
  it('only names rows that exist', () => {
    BUSINESS_TYPES.forEach((t) => {
      const fin = build([year(2026, Object.fromEntries(FIGURES.map((f) => [f.key, 1])))], t.id);
      const shown = fin.table.map((r) => r.id);
      [...typeRows(t), ...traitRows(t)].forEach((id) => expect(shown, `${t.id} ${id}`).toContain(id));
    });
  });
  it('matches what the server accepts', () => {
    const java = (path: string) => [...readFileSync(`../backend/src/main/java/com/finotero/domain/${path}`, 'utf8').matchAll(/"([a-zA-Z0-9_]+)"/g)].map((m) => m[1]);
    expect(BUSINESS_TYPES.map((t) => t.id).sort()).toEqual(java('enums/BusinessTypes.java').sort());
    const accepted = java('service/impl/FinancialFigures.java').filter((k) => !/^\d+$/.test(k));
    expect(FIGURES.map((f) => f.key as string).sort()).toEqual(accepted.sort());
  });
});

describe('runway', () => {
  const run = (figures: Figures, emi = 0) => build([year(2026, figures)], '', emi).runway;
  it('uses the stated burn, then the cash loss, then EMIs', () => {
    expect(run({ pat: 1, cash: 6, burnMonthly: 2 })).toMatchObject({ kind: 'burn', months: 3 });
    expect(run({ pat: -5, depreciation: 2, cash: 6 })).toMatchObject({ kind: 'burn', months: 24 });
    expect(run({ pat: -1, depreciation: 2, cash: 6 }, 2)).toMatchObject({ kind: 'emi', months: 3 });
    expect(run({ pat: 1, cash: 6 }).kind).toBe('profit');
    expect(run({ pat: 1 }).kind).toBe('none');
    expect(run({ revenue: 1, cash: 6 }).kind).toBe('none');
  });
  it('at the current EMI needs both cash and an EMI', () => {
    const fin = build([year(2026, { pat: 1, cash: 6 })]);
    expect(emiRunway(fin, 0.5).text).toBe('12 mo');
    expect(emiRunway(fin, null).text).toBe('—');
    expect(emiRunway(build([]), 1).text).toBe('—');
  });
});

describe('checks', () => {
  it('find nothing wrong with clean accounts', () => {
    expect(build([year(2026, FULL)]).checks.filter((c) => c.severity !== 'info')).toEqual([]);
  });
  it('flag totals that do not add up', () => {
    expect(texts([year(2026, { ...FULL, tradePayables: 40 })])).toContain('liabilities add up to more');
  });
  it('flag a wrong unit, but not real growth', () => {
    const small = { revenue: 1, netWorth: 1, totalAssets: 2 };
    expect(texts([year(2025, small), year(2026, { ...small, revenue: 100 })])).toContain('is 100 times FY25');
    expect(texts([year(2025, small), year(2026, { revenue: 10, netWorth: 5, totalAssets: 20 })])).not.toContain('times');
  });
  it('flag uncovered interest, negative net worth and gaps, worst first', () => {
    const fin = build([year(2023, FULL), year(2026, { ...FULL, pbt: -10, pat: -10, netWorth: -1 })]);
    expect(fin.checks[0].severity).toBe('bad');
    const all = fin.checks.map((c) => c.text).join('\n');
    ['does not cover interest', 'negative net worth', 'No figures for FY24 to FY25'].forEach((t) => expect(all).toContain(t));
  });
  it('leave a projection out', () => {
    expect(texts([year(2027, { ...FULL, netWorth: -1 }, 'PROJECTED')])).toBe('');
  });
});

describe('what a lender will look at', () => {
  it('needs an actual year', () => expect(lenderLens(build([]), 1)).toEqual([]));
  it('marks weak figures and compares drawing power with short-term debt', () => {
    const tiles = lenderLens(build([year(2026, { ...FULL, ltDebt: 200 })]), null);
    expect(tiles.filter((t) => t.warn).map((t) => t.key)).toEqual(['dEb', 'de']);
    expect(tiles.find((t) => t.key === 'mpbf')!.note).toContain('headroom over current short-term debt ₹7.50 Cr');
  });
});

describe('typing in a year', () => {
  const form = (figures: YearForm['figures'], o: Partial<YearForm> = {}): YearForm => ({ year: '2026', basis: 'AUDITED', source: ' ', unit: 'crore', figures, ...o });
  const read = (f: YearForm, taken: number[] = []) => { const r = readYear(f, taken); return 'input' in r ? r.input.figures : r.problem; };

  it('turns every unit into crore', () => {
    expect(read(form({ revenue: '1,23,45,678', employees: '40', gnpa: '2.5' }, { unit: 'rupees' }))).toEqual({ revenue: 1.2345678, employees: 40, gnpa: 2.5 });
    expect(read(form({ revenue: '12345.6' }, { unit: 'thousand' }))).toEqual({ revenue: 1.23456 });
    expect(read(form({ revenue: '250' }, { unit: 'lakh' }))).toEqual({ revenue: 2.5 });
  });
  it('reads losses, keeps nil apart from empty', () => {
    expect(read(form({ pat: '(5.5)', pbt: '-2', tax: '−1', cash: '0', rent: ' ' }))).toEqual({ pat: -5.5, pbt: -2, tax: -1, cash: 0 });
  });
  it('says what is wrong', () => {
    expect(read(form({ revenue: '(5)' }))).toContain('below zero');
    expect(read(form({ revenue: '5 crore' }))).toContain('is not a number');
    expect(read(form({ revenue: '1e5' }))).toContain('is not a number');
    expect(read(form({ employees: '1.5' }))).toContain('whole number');
    expect(read(form({ revenue: '99999999' }))).toContain('Check the unit');
    expect(read(form({}))).toContain('at least one');
    expect(read(form({ revenue: '1' }, { basis: '' }))).toContain('based on');
    expect(read(form({ revenue: '1' }), [2026])).toContain('already on file');
  });
  it('rewrites saved figures in a new unit, but not typed ones', () => {
    const saved = year(2026, { revenue: 1.2345678, pat: -0.0000001, employees: 40 });
    const start = yearForm(saved, 2026);
    expect(start.figures.pat).toBe('-0.0000001');
    const typed = { ...start, figures: { ...start.figures, cash: '7' } };
    const inRupees = changeUnit(typed, 'rupees', saved.figures);
    expect(inRupees.figures).toEqual({ revenue: '12345678', pat: '-1', employees: '40', cash: '7' });
    expect(read(changeUnit(inRupees, 'lakh', saved.figures))).toEqual({ ...saved.figures, cash: 0.07 });
  });
  it('starts on the latest finished year without figures', () => {
    expect(nextYear('2026-12-28', [])).toBe(2026);
    expect(nextYear('2026-03-31', [])).toBe(2025);
    expect(nextYear('2026-12-28', [2026, 2025])).toBe(2024);
  });
});

describe('debt tiles with a balance sheet', () => {
  const loan = { lender: 'HDFC', sanctioned: 5, outstanding: 2, emi: 0.5, rate: null, maturityDate: null };
  const fin = build([year(2026, FULL)]);
  const tile = (list: typeof loan[], key: string) => debtTiles(list as Parameters<typeof debtTiles>[0], 10, fin).find((t) => t.key === key)!;
  it('trust the loan list when every loan has its outstanding', () => {
    expect(tile([loan], 'debt').value).toBe('₹2 Cr');
    expect(tile([loan], 'runway').value).toBe('12 mo');
  });
  it('use the balance sheet while the list is incomplete', () => {
    const list = [loan, { ...loan, outstanding: null as unknown as number }];
    expect(tile(list, 'debt')).toMatchObject({ value: '₹38 Cr', note: 'from the FY26 balance sheet; loans listed so far, ₹2 Cr' });
    expect(tile(list, 'after').value).toBe('₹48 Cr');
  });
});

describe('charts', () => {
  it('uses round ticks that cover the values and zero', () => {
    expect(axisTicks([3, 97])).toEqual([0, 50, 100]);
    expect(axisTicks([-4, 10])).toEqual([-5, 0, 5, 10]);
    expect(axisTicks([0.03])).toEqual([0, 0.01, 0.02, 0.03]);
    expect(axisTicks([0])).toEqual([0, 1]);
  });
  it('adds limits up per lender', () => {
    expect(limitsByLender([
      { lender: 'SBI', sanctioned: null, outstanding: 1 }, { lender: 'HDFC', sanctioned: 3, outstanding: 9 },
      { lender: 'sbi', sanctioned: 4, outstanding: null }, { lender: 'Axis', sanctioned: null, outstanding: null },
    ])).toEqual([{ label: 'SBI', value: 5 }, { label: 'HDFC', value: 3 }]);
  });
  it('counts files by stage with parked ones together', () => {
    expect(filesByStage([{ status: 'login' }, { status: 'hold' }, { status: 'docs' }, { status: 'login' }, { status: 'rejected' }], STAGES)
      .map((s) => [s.label, s.value])).toEqual([['Docs', 1], ['Login', 2], ['Declined or on hold', 2]]);
  });
});
