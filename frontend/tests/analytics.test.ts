import { describe, expect, it } from 'vitest';
import { extractFigures } from '../src/lib/statementReader';
import { anlCompute, parseCredMatrix } from '../src/types/creditAnalysis';
import { analyse, BLANK, cr, DEMO, summarise } from '../src/lib/diagnostic';

describe('statementReader Schedule III extraction', () => {
  it('strips note numbers from single-year Schedule III statements with Note header', () => {
    const lines = [
      'Balance Sheet as at 31 March 2025',
      'Amounts in Rs. Crores',
      'Particulars  Note No.  As at 31 March 2025',
      'Current assets',
      'Inventories  7  26.40',
      'Trade receivables  8  31.50',
      'Cash and cash equivalents  9  1.80',
      'Total current assets  59.70',
      'Current liabilities',
      'Short-term borrowings  12  26.00',
      'Trade payables  13  14.00',
      'Statement of Profit and Loss',
      'Revenue from operations  18  142.00',
    ];
    const res = extractFigures(lines);
    expect(res.vals.rev).toBe('142');
    expect(res.vals.revPrior).toBeUndefined();
    expect(res.vals.inv).toBe('26.4');
    expect(res.vals.ar).toBe('31.5');
    expect(res.vals.cash).toBe('1.8');
    expect(res.vals.stDebt).toBe('26');
    expect(res.vals.ap).toBe('14');
    expect(res.meta.unit).toBe('crore');
  });

  it('strips note numbers from single-year tables without header text using subtotal structure', () => {
    const lines = [
      'Current assets',
      'Inventories  7  26,400',
      'Trade receivables  8  31,500',
      'Total current assets  57,900',
      'Current liabilities',
      'Trade payables  13  14,000',
    ];
    const res = extractFigures(lines, 'lakh');
    expect(res.vals.inv).toBe('264');
    expect(res.vals.ar).toBe('315');
    expect(res.vals.ap).toBe('140');
  });

  it('strips note numbers on both 3-col and single-year rows in two-year Schedule III statements', () => {
    const lines = [
      'Amounts in ₹ Lakhs',
      'Particulars  Note  2025  2024',
      'Current assets',
      'Inventories  7  2,600  1,900',
      'Trade receivables  8  3,100  2,200',
      'Capital work-in-progress  4  650',
    ];
    const res = extractFigures(lines);
    expect(res.vals.inv).toBe('26');
    expect(res.vals.invPrior).toBe('19');
    expect(res.vals.ar).toBe('31');
    expect(res.vals.arPrior).toBe('22');
    expect(res.vals.cwip).toBe('6.5');
  });

  it('does not strip small two-year ₹ Crore figures when no Note column is present', () => {
    const lines = [
      'Amounts in Rs. Crores',
      'Current assets',
      'Trade receivables  31  22',
      'Inventories  26  19',
      'Total current assets  57  41',
      'Statement of Profit and Loss',
      'Revenue from operations  142  108',
      'Finance costs  4  3',
    ];
    const res = extractFigures(lines);
    expect(res.vals.ar).toBe('31');
    expect(res.vals.arPrior).toBe('22');
    expect(res.vals.rev).toBe('142');
    expect(res.vals.revPrior).toBe('108');
    expect(res.vals.finCost).toBe('4');
  });
});

describe('creditAnalysis & diagnostic calculations', () => {
  it('aligns wcToRev with wcGap over revenue', () => {
    const c = anlCompute({
      company: 'ACME LTD',
      revenue: 100,
      ca: 50,
      cl: 40,
      stDebt: 15,
    });
    expect(c.ocl).toBe(25);
    expect(c.wcGap).toBe(25);
    expect(c.wcToRev).toBe(25);
    expect(c.stVsMpbf).toBeCloseTo(15 - (0.75 * 50 - 25), 5);
  });

  it('leaves stVsMpbf undefined when short-term borrowings are missing', () => {
    const c = anlCompute({ company: 'ACME LTD', revenue: 100, ca: 50, cl: 20 });
    expect(c.mpbf2).toBeCloseTo(17.5, 5);
    expect(c.stVsMpbf).toBeUndefined();
  });

  it('parses CredMatrix lines and leaves unrecognized prose empty', () => {
    const bad = parseCredMatrix('Just called the promoter about tomorrow meeting');
    expect(bad.revenue).toBeUndefined();
    expect(bad.ebitda).toBeUndefined();

    const good = parseCredMatrix('ACME STEELS LIMITED\nOperating Income 120.5 142.0\nEBITDA ₹ 11.2 13.4\nST Borrowings 20 24');
    expect(good.company).toBe('ACME STEELS LIMITED');
    expect(good.revenue).toBe(142);
    expect(good.ebitda).toBe(13.4);
    expect(good.stDebt).toBe(24);
  });

  it('computes diagnostic summary accurately in crores', () => {
    expect(analyse(BLANK)).toBeNull();
    const r = analyse(DEMO);
    const s = summarise(DEMO);
    expect(r).not.toBeNull();
    expect(s).not.toBeNull();
    expect(r!.sanctioned).toBe(28);
    expect(r!.fwdRev).toBe(186);
    expect(s!.gap).toBeCloseTo(r!.gapFwd, 5);
  });

  it('formats negative crores cleanly and guards blank prior-year & zero-day levers', () => {
    expect(cr(-22.8)).toBe('-₹22.8 Cr');
    expect(cr(-0.01)).toBe('₹0.0 Cr');
    const r = analyse({ ...BLANK, rev: '100', revPrior: '80', cogs: '70', ar: '0', inv: '0', ap: '25' });
    expect(r).not.toBeNull();
    expect(r!.dsoP).toBeNull();
    expect(r!.levers[0].from).toBe('0d');
    expect(r!.levers[0].to).toBe('0d');
    expect(r!.levers[0].amt).toBe(0);
    expect(r!.levers[2].to).toBe('0d');
    expect(r!.levers[2].amt).toBe(0);
  });
});
