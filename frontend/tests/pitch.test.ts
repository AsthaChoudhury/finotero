import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { businessType } from '../src/lib/businessTypes';
import { buildFinancials, type Figures, type FinancialBasis } from '../src/lib/financials';
import { esc, isIdentityDoc, maskIds, pdfName } from '../src/lib/pdfPages';
import {
  FACTS, MAX_CONTACTS, allItems, amountOnFile, askForm, askLine, chosen, clearFact, croreText, figureItems, readAmount, readAsk, readSections, saveFact,
  toggleItem, toggleTop, type Ask, type Highlights,
} from '../src/lib/pitch';
import { internalNote, onePager, type InternalNoteInput, type OnePagerInput } from '../src/lib/pitchDocs';
import type { ApiApplication, ApiCompanyFacility, ApiDeal } from '../src/lib/queries';

const NONE: Highlights = { picks: null, seen: [], facts: {}, others: [], sections: [], contacts: [], version: 0 };
const year = (y: number, figures: Figures, basis: FinancialBasis = 'AUDITED') => ({ year: y, basis, source: null, figures });
const build = (...years: ReturnType<typeof year>[]) => buildFinancials(years, businessType(''), 'PRIVATE_LIMITED_COMPANY', 0);
const FIN = build(
  year(2024, { revenue: 64, pat: 2, netWorth: 10, shareCapital: 1 }), year(2025, { revenue: 80, pat: 4, netWorth: 14, shareCapital: 1 }),
  year(2026, { revenue: 100, pat: 5, netWorth: 20, shareCapital: 3, ltDebt: 10, cash: 2 }), year(2027, { revenue: 900, pat: 90 }, 'PROJECTED'),
);
const loan = (lender: string, type: string | null, sanctioned: number | null, outstanding: number | null): ApiCompanyFacility =>
  ({ id: lender, lender, type, sanctioned, outstanding, emi: null, rate: null, tenorMonths: null, maturityDate: null, security: null });
const LOANS = [loan('Secret Bank', 'Term loan', 10, 6), loan('Hidden Finance', 'Term loan', 5, null)];
const ITEMS = figureItems(FIN, LOANS);
const keys = (list: { key: string }[]) => list.map((x) => x.key);
const line = (key: string, items = ITEMS) => items.find((x) => x.key === key)?.line;

describe('what the figures say', () => {
  it('uses the latest actual year, never a projection', () => {
    expect(line('rev')).toBe('FY26 revenue of ₹100 Cr (+25% over ₹80 Cr in FY25)');
    expect(line('cagr')).toBe('Revenue grew 25% a year over 2 years (FY24–FY26)');
    expect(line('patg')).toBe('PAT grew 25% in FY26, from ₹4 Cr to ₹5 Cr');
    expect(line('profitable')).toBe('Profitable in all 3 years on file (FY24–FY26)');
    expect(line('capinf')).toBe('Share capital rose from ₹1 Cr in FY24 to ₹3 Cr in FY26');
    expect(JSON.stringify(ITEMS)).not.toContain('900');
  });
  it('states losses and falls plainly', () => {
    const items = figureItems(build(year(2025, { revenue: 10, pat: 1 }), year(2026, { revenue: 8, pat: -2 })), []);
    expect(line('growth', items)).toBe('Revenue fell 20% in FY26 over FY25');
    expect(items.find((x) => x.key === 'pat')?.big).toBe('−₹2');
    expect(keys(items)).not.toContain('profitable');
    expect(keys(items)).not.toContain('patg');
  });
  it('offers nothing without figures, and never names lenders', () => {
    expect(figureItems(build(), [])).toEqual([]);
    expect(line('banking')).toBe('Existing loans: ₹15 Cr sanctioned, ₹6 Cr outstanding across 2 lenders');
  });
  it('writes amounts in crore', () => {
    expect([1234.5, 12.34, 1.234, 0.0123, 0, -4.5].map(croreText)).toEqual(['1,235', '12.3', '1.23', '0.0123', '0', '−4.5']);
  });
});

describe('choosing', () => {
  const at = (h: Highlights) => chosen(allItems(ITEMS, h), h);
  it('starts from the main figures and keeps them on the first change', () => {
    const before = at(NONE);
    expect(before.mine).toBe(false);
    expect(keys(before.tiles)).toEqual(['rev', 'pat', 'nw', 'growth']);
    const h = toggleItem(ITEMS, NONE, 'cash');
    expect(keys(at(h).tiles)).toEqual(keys(before.tiles));
    expect(keys(at(h).points)).toEqual([...keys(before.points), 'cash']);
    expect(at(toggleItem(ITEMS, h, 'cash')).points).toHaveLength(before.points.length);
  });
  it('allows four on top', () => {
    expect(toggleTop(ITEMS, NONE, 'cash')).toBeNull();
    const h = toggleTop(ITEMS, NONE, 'rev')!;
    expect(keys(at(h).points)).toContain('rev');
    expect(keys(at(toggleTop(ITEMS, h, 'cash')!).tiles)).toEqual(['pat', 'nw', 'growth', 'cash']);
  });
  it('adds new figures by themselves and does not lose them on the next change', () => {
    const early = ITEMS.filter((x) => x.key !== 'cash' && x.key !== 'debt');
    const off = toggleItem(early, NONE, 'rev');
    const now = chosen(ITEMS, off);
    expect(now.fresh).toBe(2);
    expect(keys(now.points)).toEqual(expect.arrayContaining(['cash', 'debt']));
    expect(keys([...now.tiles, ...now.points])).not.toContain('rev');
    const next = toggleItem(ITEMS, off, 'debt');
    expect(keys(chosen(ITEMS, next).points)).toContain('cash');
    expect(keys(chosen(ITEMS, next).points)).not.toContain('debt');
    expect(chosen(ITEMS, next).fresh).toBe(0);
  });
  it('selects a typed fact, and forgets a removed one', () => {
    let h = saveFact(ITEMS, NONE, 'equity', { label: '', text: ' ₹12 Cr raised ', big: '₹12 Cr' });
    h = saveFact(allItems(ITEMS, h), h, 'o1', { label: 'Awards', text: 'Best SME', big: '' });
    expect(at(h).points.map((x) => x.line)).toEqual(expect.arrayContaining(['Capital infused / equity raised: ₹12 Cr raised', 'Awards: Best SME']));
    h = clearFact(allItems(ITEMS, h), clearFact(allItems(ITEMS, h), h, 'o1'), 'equity');
    expect([h.facts, h.others]).toEqual([{}, []]);
    expect(h.picks!.some((p) => p.key === 'o1' || p.key === 'equity')).toBe(false);
  });
  it('takes a fact off the top when its short figure is removed', () => {
    let h = saveFact(ITEMS, toggleTop(ITEMS, NONE, 'rev')!, 'equity', { label: '', text: 'raised', big: '₹12 Cr' });
    h = toggleTop(allItems(ITEMS, h), h, 'equity')!;
    expect(keys(at(h).tiles)).toContain('equity');
    h = saveFact(allItems(ITEMS, h), h, 'equity', { label: '', text: 'raised', big: '' });
    expect(keys(at(h).points)).toContain('equity');
    expect(h.picks!.filter((p) => p.key === 'equity')).toHaveLength(1);
  });
  it('checks sections', () => {
    expect(readSections([{ title: ' A ', lines: 'x ' }, { title: '', lines: ' ' }])).toEqual({ sections: [{ title: 'A', lines: 'x' }] });
    expect(readSections([{ title: '', lines: 'x' }])).toHaveProperty('problem');
    expect(readSections([{ title: 'A', lines: '' }])).toHaveProperty('problem');
  });
  it('has the same limits as the server', () => {
    const java = readFileSync(new URL('../../backend/src/main/java/com/finotero/domain/dto/pitch/Highlights.java', import.meta.url), 'utf8');
    expect(java.match(/regexp = "([a-z|]+)"/)![1].split('|')).toEqual(FACTS.map(([k]) => k));
    expect(java).toContain(`@Size(max = ${MAX_CONTACTS}) List<@NotNull @Valid Contact>`);
  });
});

const DEAL = { id: 'd1', amountRequested: 8, productId: 'p1' };
const FILE = { id: 'f1', dealId: 'd1', loggedAmount: 6, productName: 'WCDL' };
const PRODUCTS = [{ id: 'p1', name: 'Term Loan' }];
const ASK: Ask = { dealId: 'd1', applicationId: null, amount: 10, upTo: false, product: 'LAP', tenor: '36', purpose: 'Working capital', security: null };

describe('the ask', () => {
  it('reads amounts', () => {
    expect(['8', '₹7.5 Cr', '80 lakh', '1,200', ''].map(readAmount)).toEqual([8, 7.5, 0.8, 1200, null]);
    expect(['0', 'lots', '-3', '1.2.3', '8 million'].map(readAmount)).toEqual(Array(5).fill(undefined));
    expect(readAsk({ ...askForm([], DEAL, undefined, PRODUCTS), amount: 'x' }, 'd1', null)).toHaveProperty('problem');
  });
  it('starts from the deal, then the saved ask, then the one for that lender', () => {
    expect(askForm([], DEAL, undefined, PRODUCTS)).toMatchObject({ amount: '8', product: 'Term Loan', upTo: true, tenor: '' });
    expect(askForm([], DEAL, FILE, PRODUCTS)).toMatchObject({ amount: '6', product: 'WCDL' });
    expect(askForm([ASK], DEAL, undefined, PRODUCTS)).toMatchObject({ amount: '10', product: 'LAP', upTo: false, tenor: '36' });
    expect(askForm([ASK], DEAL, FILE, PRODUCTS)).toMatchObject({ amount: '6', product: 'WCDL', upTo: false, tenor: '36' });
    expect(askForm([ASK], DEAL, { ...FILE, loggedAmount: null, productName: null }, PRODUCTS)).toMatchObject({ amount: '10', product: 'LAP' });
    expect(askForm([ASK, { ...ASK, applicationId: 'f1', amount: 5, product: null }], DEAL, FILE, PRODUCTS)).toMatchObject({ amount: '5', product: '' });
    expect(askForm([{ ...ASK, amount: null }], DEAL, undefined, PRODUCTS).amount).toBe('');
  });
  it('points out an amount that differs from the deal', () => {
    expect(amountOnFile(askForm([ASK], DEAL, undefined, PRODUCTS), DEAL, undefined)).toBe(8);
    expect(amountOnFile(askForm([], DEAL, FILE, PRODUCTS), DEAL, FILE)).toBeNull();
  });
  it('is written on one line', () => {
    expect(askLine(ASK)).toBe('₹10 Cr · LAP · 36 months · Working capital');
    expect(askLine({ ...ASK, upTo: true, product: null, tenor: '3 years', purpose: null })).toBe('Up to ₹10 Cr · 3 years');
  });
});

const page = (d: { head: string; head2: string; foot: string; blocks: string[] }) => [d.head, d.head2, ...d.blocks, d.foot].join('\n');
const common = (h: Highlights) => ({
  company: 'Acme <Foods>', entity: 'Private Limited', businessType: 'Food processing', highlights: h, chosen: chosen(allItems(ITEMS, h), h), fin: FIN, loans: LOANS,
  docs: { inHand: ['GST returns', 'Aadhaar of directors'], pending: ['ITR'] }, today: '2026-12-28',
});
const lender = (h = NONE, extra: Partial<OnePagerInput> = {}) =>
  page(onePager({ ...common(h), ask: ASK, contacts: [{ name: 'Asha', phone: '9876543210', email: 'a@example.com' }], hasDrive: false, ...extra }));

describe('the one-pager', () => {
  it('never names other lenders or identity documents', () => {
    const html = lender();
    expect(html).not.toMatch(/Secret Bank|Hidden Finance|Aadhaar/);
    expect(html).toContain('2 lenders');
    expect(html).toContain('GST returns');
    expect(html).toContain('Documents available');
  });
  it('escapes and masks what was typed', () => {
    const h = saveFact(ITEMS, { ...NONE, sections: [{ title: '<i>Why</i>', lines: 'PAN ABCDE1234F\nA/c 123456789012345' }] }, 'customers', { label: '', text: '<script>x</script>', big: '' });
    const html = lender(h);
    expect(html).not.toMatch(/<script|<i>Why|<Foods>|ABCDE1234F|123456789012345/);
    expect(html).toContain('[PAN]');
    expect(html).toContain('9876543210');
  });
  it('leaves projections out and marks a partly known total', () => {
    const html = lender();
    expect(html).not.toContain('FY27');
    expect(html).toContain('<td>6*</td>');
    expect(html).toContain('FY26<small>Audited</small>');
  });
  it('shows a fact once, and only when it is selected', () => {
    const h = saveFact(ITEMS, NONE, 'concentration', { label: '', text: 'Top customer 35%', big: '' });
    expect(lender(h).split('Top customer 35%')).toHaveLength(2);
    expect(lender(toggleItem(allItems(ITEMS, h), h, 'concentration'))).not.toContain('Top customer 35%');
  });
  it('says what every headline figure is', () => {
    const { tiles } = chosen(allItems(ITEMS, NONE), NONE);
    const html = lender();
    expect(tiles).toHaveLength(4);
    for (const t of tiles) expect(html).toContain(`<span>${t.label} · `);
  });
  it('holds up with nothing on file', () => {
    const html = lender(NONE, { fin: build(), loans: [], chosen: chosen([], NONE), docs: { inHand: [], pending: [] } });
    expect(html).toContain('FACILITY REQUESTED');
    expect(html).not.toMatch(/undefined|null|NaN/);
  });
});

describe('the internal note', () => {
  it('names lenders and holds notes, marked as internal', () => {
    const deal = { ...DEAL, mandateStatus: 'signed', remarks: null } as ApiDeal;
    const app = { ...FILE, lenderName: 'Secret Bank', status: 'login', stageAt: '2026-12-01T00:00:00Z', nextAction: 'Send CMA', nextActionDate: '2026-12-30', loginDate: null, outcomeDate: null, sanctionedAmount: null, lenderRemarks: null } as ApiApplication;
    const input: InternalNoteInput = {
      ...common(NONE), former: '', author: 'Asha', owner: 'Ravi', deals: [deal], applications: [app], dealLabel: () => undefined,
      notes: [{ id: 'n', text: 'Promoter is careful', pinned: true, authorName: 'Ravi', createdAt: '2026-12-02T00:00:00Z', canDelete: true }],
      remarks: [], prospects: [{ id: 'q', name: 'Big Fund', kind: 'investor', note: null }],
    };
    const doc = internalNote(input);
    const html = page(doc);
    expect(doc.internal).toBe(true);
    for (const t of ['NOT FOR LENDERS', 'Secret Bank', 'Send CMA, by 30 Dec 2026', 'Promoter is careful', 'Big Fund (Investor)', 'Signed', 'and 1 identity']) expect(html).toContain(t);
    expect(html).not.toMatch(/undefined|null|NaN|Aadhaar/);
  });
});

describe('page helpers', () => {
  it('escape, mask and name files safely', () => {
    expect(esc(`<a href="x">'&`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;');
    expect(maskIds('1234 5678 9012, ₹12,34,567 and FY26')).toBe('[ID], ₹12,34,567 and FY26');
    expect(isIdentityDoc('PAN of company')).toBe(true);
    expect(isIdentityDoc('Company profile')).toBe(false);
    expect(pdfName('A/B: Co', null, 'one-pager', '2026-12-28')).toBe('Finotero - A B Co - one-pager - 2026-12-28.pdf');
  });
});
