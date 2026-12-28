import type { BusinessType, Family } from './businessTypes';
import { total } from './debt';
import { analyse, BLANK, type Diagnosis } from './diagnostic';
import { BASES, fmtAmount, fmtValue, fyLabel, type Figures, type Financials } from './financials';
import type { ApiCompanyFacility } from './queries';
import { costOfDebt, judge, norm, type Tone } from './ratioSheet';
import type { ParsedReport } from '../types/creditAnalysis';

type N = number | null;
type Loan = Pick<ApiCompanyFacility, 'type' | 'sanctioned' | 'outstanding' | 'emi'>;

const cr = (v: N) => fmtAmount(v, 'auto');
const x = (v: N) => fmtValue(v, 'x', 'Cr');
const pct = (v: N) => (v == null ? '—' : `${v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(1)}%`);
const days = (v: N) => (v == null ? '—' : `${Math.round(v)} days`);

/** What a deal asks for, read from its product name. */
export const isWorkingCapital = (product: string) =>
  /^(cc|od|wcdl|wc|cp|cp\/ncd|trade|treds|nf|vfs|b\.?g|b\.?l|lc|i\/e|export financing|import financing|pid|sid|pid\/sid|b2s2)$/i.test(product.trim())
  || /cash credit|overdraft|working capital/i.test(product);
const isTermLoan = (product: string) => /\btl\b|term|capex|project|\blap\b|ncd|leasing|equipment|venture debt/i.test(product) && !isWorkingCapital(product);

// ---- what a bank would lend against the balance sheet ----

export interface BankFinance { assets: number; otherLiabilities: number; gap: number; margin: number; method2: number; method1: number; shortTerm: N; headroom: N }

/** Tandon on the latest actual year. Null when current assets or liabilities are missing. */
export const bankFinance = (fin: Financials): BankFinance | null => {
  if (!fin.latest) return null;
  const { row: r, year: { figures: f } } = fin.latest;
  if (r.ca == null || r.drawingPower == null) return null;
  const otherLiabilities = (f.tradePayables ?? 0) + (f.otherCL ?? 0);
  const gap = r.ca - otherLiabilities;
  return {
    assets: r.ca, otherLiabilities, gap, margin: 0.25 * r.ca, method2: r.drawingPower, method1: Math.max(0, 0.75 * gap),
    shortTerm: r.debtWC, headroom: r.debtWC == null ? null : r.drawingPower - r.debtWC,
  };
};

/** Growth a year from the first actual year with turnover to the latest. */
export const growthRate = (fin: Financials): { rate: number; years: number; from: number } | null => {
  const first = fin.actual.find(({ row }) => (row.revenue ?? 0) > 0);
  const last = fin.latest;
  if (!first || !last || !last.row.revenue || last.row.revenue < 0) return null;
  const years = last.year.year - first.year.year;
  return years < 1 ? null : { rate: (last.row.revenue / first.row.revenue!) ** (1 / years) - 1, years, from: first.year.year };
};

// ---- signals ----

export interface Signal { tone: Tone; text: string; ask: string }
const ORDER: Record<Tone, number> = { bad: 0, warn: 1, ok: 2 };

/** What stands out in the latest year, worst first, with what a lender will ask for. */
export const signals = (fin: Financials, family: Family): Signal[] => {
  if (!fin.latest) return [];
  const { row: r, year } = fin.latest;
  const before = fin.actual.find((p) => p.year.year === year.year - 1)?.row;
  const out: Signal[] = [];
  const add = (tone: Tone, text: string, ask = '') => out.push({ tone, text, ask });
  const lender = family === 'nbfc';

  if (r.pat != null && r.pat < 0) add('bad', `Loss-making in the latest year (PAT ${cr(r.pat)})`, 'Why the loss, and the plan to return to profit');
  if (r.nw != null && r.nw <= 0) add('bad', `Net worth is not positive (${cr(r.nw)}), so leverage ratios mean nothing`, 'Plan to restore net worth: fresh equity, or promoter loans converted');
  if (r.opEbitda != null && r.opEbitda <= 0) add('bad', `Operating EBITDA is not positive (${cr(r.opEbitda)}), so debt cannot be measured against it`, 'Path to positive EBITDA, and how debt is serviced meanwhile');

  const de = judge('de', r.de, family);
  if (de === 'bad') add('bad', `High leverage: debt is ${x(r.de)} net worth`, 'How new debt is serviced, and whether promoters will put in equity');
  else if (de === 'warn') add('warn', `Leverage on the high side: debt is ${x(r.de)} net worth`, 'Debt repayment schedule and sanctioned limits');
  else if (r.de != null && r.de < 1) add('ok', `Low leverage: debt is ${x(r.de)} net worth`);
  if (!lender) {
    const icr = r.opEbitda != null && r.opEbitda > 0 ? judge('icr', r.icr, family) : null;
    if (icr === 'bad') add('bad', `Thin interest cover: operating EBITDA is ${x(r.icr)} finance cost`, 'Cash flow statement, and any interest restructuring');
    else if (icr === 'warn') add('warn', `Interest cover of ${x(r.icr)} is adequate, not comfortable`, 'Expected covenant level');
    else if (r.icr != null && r.icr > 4) add('ok', `Comfortable interest cover: ${x(r.icr)}`);
    const current = judge('cr', r.cr, family);
    if (current === 'bad') add('bad', `Current ratio is below 1 (${x(r.cr)})`, 'Working capital gap, and stock and debtor ageing');
    else if (current === 'warn') add('warn', `Current ratio of ${x(r.cr)} is under the usual ${norm('cr', family).warn}×`, 'Stock and debtor statements for drawing power');
    const dEb = judge('dEb', r.dEb, family);
    if (dEb === 'bad' || dEb === 'warn') add(dEb, `Debt is ${x(r.dEb)} operating EBITDA`, 'Repayment capacity over the tenor');
  }
  if (r.revG != null && r.revG < 0) add('warn', `Turnover fell ${pct(-r.revG)} in the latest year`, 'Order book, and the reason for the fall');
  else if (r.revG != null && r.revG > 0.2) add('ok', `Turnover grew ${pct(r.revG)} in the latest year`);
  if (before) {
    if (r.ebM != null && before.ebM != null && r.ebM < before.ebM - 0.02) add('warn', `Operating EBITDA margin fell from ${pct(before.ebM)} to ${pct(r.ebM)}`, 'What squeezed the margin');
    if (!lender && r.dso != null && before.dso != null && r.dso - before.dso > 15) add('warn', `Customers are paying slower: debtor days went from ${Math.round(before.dso)} to ${Math.round(r.dso)}`, 'Debtor ageing with the top 10 customers');
    if (r.nw != null && before.nw != null && r.nw < before.nw) add('warn', `Net worth fell from ${cr(before.nw)} to ${cr(r.nw)}`, 'Losses, dividends or write-offs behind the fall');
  }
  return out.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]);
};

// ---- cross-checks ----

/** Null tone: there is only one source, so nothing to compare. */
export interface CrossCheck { label: string; sources: [string, number][]; gap: N; tone: Tone | null; note: string }
const gapTone = (gap: number, warn: number, bad: number): Tone => (Math.abs(gap) > bad ? 'bad' : Math.abs(gap) > warn ? 'warn' : 'ok');

/** The same figure from two places. A saved credit report does not say its year, so it never counts as a mismatch, only as a question. */
export const crossChecks = (fin: Financials | undefined, loans: Loan[], report?: ParsedReport): CrossCheck[] => {
  const out: CrossCheck[] = [];
  const latest = fin?.latest;
  const fy = latest ? fyLabel(latest.year.year) : '';
  const listed = total(loans, 'outstanding');
  const whole = loans.length > 0 && loans.every((l) => l.outstanding != null);
  const booked = latest?.row.debt == null ? null : latest.row.debt - (latest.row.debtPromoter ?? 0);
  if (booked != null && booked > 0 && listed != null) {
    const gap = (listed - booked) / booked;
    const tone = whole ? gapTone(gap, 0.1, 0.25) : null;
    out.push({
      label: 'Borrowings', sources: [[`${fy} balance sheet`, booked], ['Debt schedule', listed]], gap, tone,
      note: !whole ? 'Some loans in the debt schedule have no outstanding amount, so the two cannot be compared yet.'
        : tone === 'ok' ? 'Within 10%. Promoter loans are left out.' : 'The dates differ, or a loan is missing from one of them. Get a lender-wise schedule as on the latest date. Promoter loans are left out.',
    });
  }
  if (latest && report && latest.year.basis !== 'CREDIT_REPORT') {
    const { row: r } = latest;
    const pairs: [string, N, number | undefined][] = [
      ['Turnover', r.revenue, report.revenue], ['PAT', r.pat, report.pat], ['Net worth', r.nw, report.netWorth], ['Total debt', r.debt, report.totalDebt],
    ];
    for (const [label, ours, theirs] of pairs) {
      if (!ours || theirs == null || !Number.isFinite(theirs)) continue;
      const gap = (theirs - ours) / Math.abs(ours);
      const same = Math.abs(gap) <= 0.05;
      out.push({
        label, sources: [[`${fy} accounts`, ours], ['Credit report', theirs]], gap, tone: same ? 'ok' : 'warn',
        note: same ? 'Within 5%.' : 'The report does not state its year. Check it is the same year, and in the same unit, before reading this as a mismatch.',
      });
    }
  }
  return out;
};

// ---- the funding gap ----

export interface FundingGap { result: Diagnosis; notes: string[] }

/** The financing diagnostic run on the figures on file, or what it still needs. */
export const fundingGap = (fin: Financials | undefined, loans: Loan[]): FundingGap | { missing: string[] } => {
  const latest = fin?.latest;
  if (!latest) return { missing: ['a financial year'] };
  const { row: r, year } = latest;
  const f = year.figures;
  const missing = ([['revenue', 'turnover'], ['receivables', 'receivables'], ['tradePayables', 'trade payables']] as const).flatMap(([k, n]) => (f[k] == null || (k === 'revenue' && !f[k]) ? [n] : []));
  if (missing.length || r.ccc == null || r.drawingPower == null) return { missing: missing.length ? missing : ['current assets and liabilities'] };
  const prev = fin.actual.find((p) => p.year.year === year.year - 1);
  const p: Figures = prev?.year.figures ?? {};
  const s = (v: N | undefined) => (v == null ? '' : String(v));
  const lines = loans.filter((l) => l.sanctioned != null && l.type && (isWorkingCapital(l.type) || /\b(cc|od|wcdl)\b/i.test(l.type)));
  const limits = lines.length ? total(lines, 'sanctioned') : null;
  const result = analyse({
    ...BLANK, rev: s(f.revenue), revPrior: s(p.revenue), cogs: s(f.cogs), cogsPrior: s(p.cogs), ebitda: s(r.opEbitda), finCost: s(f.financeCost),
    ar: s(f.receivables), arPrior: s(p.receivables), inv: s(f.inventory), invPrior: s(p.inventory), ap: s(f.tradePayables), apPrior: s(p.tradePayables),
    stDebt: s(f.stDebt), ltDebt: s(f.ltDebt), stDebtPrior: s(p.stDebt), ltDebtPrior: s(p.ltDebt), dirLoans: s(f.unsecuredPromoter),
    grossBlock: s(f.grossBlock), grossBlockPrior: s(p.grossBlock), cwip: s(f.cwip), netWorth: s(f.netWorth), cash: s(f.cash), sanctioned: s(limits),
    // Whether a charge was registered is not on file, so nothing is said about it.
    newCharge: 'yes',
  }, { dso: r.dso!, dio: r.dio ?? 0, dpo: r.dpo!, mpbf: r.drawingPower, currentRatio: r.cr, cof: costOfDebt(fin) == null ? null : costOfDebt(fin)! * 100 });
  if (!result) return { missing: ['turnover'] };
  return {
    result,
    notes: [
      `Worked out from ${fyLabel(year.year)}, ${BASES[year.basis][0].toLowerCase()}.`,
      result.growthAudit != null && result.growthAudit > 0 ? `Forward turnover takes last year's growth of ${Math.round(result.growthAudit)}% again.` : 'Forward turnover is taken as the same as the latest year.',
      limits == null ? (f.stDebt == null ? 'No working-capital limits or short-term borrowings are on file, so today\'s limits read as nil.' : 'No working-capital limits are in the debt schedule, so short-term borrowings stand in for them.')
        : 'Limits are the working-capital lines in the debt schedule.',
      f.inventory == null && 'Inventory is not on file and is taken as nil.',
      f.cogs == null && 'Cost of goods is not on file, so the cash a lever releases assumes it is 72% of turnover.',
    ].filter((n) => n !== false),
  };
};

// ---- what matters ----

export interface DealAsk { amount: N; products: string[] }
export interface Files { sanctioned: number; declined: number }
export interface CreditFile {
  type: BusinessType; fin?: Financials; loans: Loan[]; ask: DealAsk; files: Files;
  /** Documents still with the customer. */
  pendingDocs: string[];
  report?: ParsedReport;
}
export interface Matter { label: string; value: string; note: string; tone: Tone | null }

const CGTMSE_MAX = 10;
const isSmall = (fin?: Financials) => { const rev = fin?.latest?.row.revenue; return rev != null && rev <= 100; };
const CGTMSE_FAMILIES: Family[] = ['mfg', 'services', 'fmcg', 'trading', 'dealer'];
const canGuarantee = ({ type, fin, ask }: CreditFile) => ask.amount != null && ask.amount <= CGTMSE_MAX && isSmall(fin) && CGTMSE_FAMILIES.includes(type.family);
/** Debt after the ask ÷ operating EBITDA, if all of it is new debt. */
const debtAfter = ({ fin, ask }: CreditFile): N => {
  const r = fin?.latest?.row;
  return r?.opEbitda && r.opEbitda > 0 && r.debt != null && ask.amount ? (r.debt + ask.amount) / r.opEbitda : null;
};
const afterTone = (v: number): Tone => (v > 4 ? 'bad' : v > 3 ? 'warn' : 'ok');

/** The few facts a lender will decide on, most important first. */
export const whatMatters = (file: CreditFile): Matter[] => {
  const { type: { family, id: typeId }, fin, ask, files, report } = file;
  const out: (Matter & { rank: number })[] = [];
  const add = (rank: number, tone: Tone | null, label: string, value: string, note: string) => out.push({ rank, tone, label, value, note });
  const r = fin?.latest?.row;
  const [wc, term] = [ask.products.some(isWorkingCapital), ask.products.some(isTermLoan)];
  const [lender, realty] = [family === 'nbfc', family === 'realty'];
  const bank = fin && bankFinance(fin);

  if (files.sanctioned > 0) add(70, 'ok', 'Sanctioned so far', cr(files.sanctioned), 'across the lender files');
  if (files.declined >= 2) add(80 + files.declined, 'bad', 'Lenders declined', String(files.declined), 'fix the file before sending it to more');
  if (realty) add(72, null, 'Read on the project', 'not turnover', 'approvals, sales booked, collections, cost to complete');
  if (!r) add(90, 'warn', 'Yearly figures', 'none on file', 'add a year under Financials on the customer page');
  if (ask.amount && r?.revenue && !lender && !realty) {
    const share = ask.amount / r.revenue;
    if (wc) add(share > 0.25 ? 78 : 46, share > 0.3 ? 'bad' : share > 0.2 ? 'warn' : 'ok', 'Ask against turnover', pct(share), 'working-capital limits top out near 20–25%');
    else if (share > 1) add(88, 'bad', 'Ask against turnover', pct(share), "larger than a year's sales; needs a project or asset behind it");
  }
  if (r && !lender) {
    if (r.dscr != null) { const t = judge('dscr', r.dscr, family); add(t === 'ok' ? (term ? 68 : 40) : term ? 92 : 72, t, 'DSCR', x(r.dscr), t === 'ok' ? 'repayment capacity is there' : 'under 1.25×: longer tenor or a moratorium'); }
    else if (term) add(66, 'warn', 'DSCR', 'not on file', 'a term loan is sized on it; get the repayment schedule');
    if (r.icr != null) { const t = judge('icr', r.icr, family); add(t === 'ok' ? 38 : 84, t, 'Interest cover', x(r.icr), 'banks want 2× or more'); }
    if (r.tol != null) { const t = judge('tol', r.tol, family); add(t === 'ok' ? 40 : 82, t, 'TOL / TNW', x(r.tol), '3× is the usual ceiling'); }
    const after = debtAfter(file);
    if (after != null) add(after > 4 ? 86 : after > 3 ? 66 : 36, afterTone(after), 'Debt ÷ EBITDA after the ask', x(after), 'if all of it is new debt; banks stop near 4×');
    if (bank?.headroom != null && !realty && family !== 'services' && (wc || isSmall(fin))) {
      const short = bank.headroom < 0;
      add(short ? 85 : wc ? 60 : 34, short ? 'bad' : 'ok', short ? 'Drawn above permitted finance' : 'Working-capital headroom', cr(Math.abs(bank.headroom)), 'Tandon Method II');
    }
  }
  if (r && lender && typeId === 'nbfc') {
    const room = r.nw != null && r.debt != null ? 4 * r.nw - r.debt : null;
    if (room != null) add(90, judge('room', room, family), 'Borrowing room at 4×', cr(room), '4 × net worth less debt');
    if (r.roa != null) add(70, judge('roa', r.roa, family), 'Return on assets', pct(r.roa), '2% or more is what lenders want');
    const cof = costOfDebt(fin!);
    if (cof != null) add(60, judge('cof', cof, family), 'Cost of funds', pct(cof), 'a better rating or direct assignment is cheaper money');
    const f = fin!.latest!.year.figures;
    if (f.gnpa == null || f.crar == null) add(55, null, 'Asset quality', 'ask', 'CRAR, gross NPA and the ALM statement');
  }
  if (r && family === 'epc') {
    if (r.orderCover != null) add(82, judge('orderCover', r.orderCover, family), 'Order book', `${r.orderCover.toFixed(1)}× turnover`, '2–4× is what lenders like');
    else add(70, 'warn', 'Order book', 'not on file', 'opens every contractor file');
  }
  if (r?.dso != null && ['epc', 'services'].includes(family)) { const t = judge('dso', r.dso, family); add(t === 'ok' ? 44 : 79, t, 'Debtor days', days(r.dso), norm('dso', family).text); }
  if (r?.dio != null && ['dealer', 'trading', 'jewel', 'fmcg', 'mfg'].includes(family)) { const t = judge('dio', r.dio, family); add(t === 'ok' ? 42 : 80, t, 'Inventory days', days(r.dio), norm('dio', family).text); }
  if (r?.ebM != null && ['dealer', 'trading'].includes(family)) { const t = judge('ebM', r.ebM, family); add(t === 'ok' ? 36 : 70, t, 'Operating EBITDA margin', pct(r.ebM), norm('ebM', family).text); }
  if (r?.pat != null && r.pat < 0) add(87, 'bad', 'Profit after tax', cr(r.pat), 'loss-making in the latest year');
  if (r?.revG != null && !realty) add(Math.abs(r.revG) > 0.2 ? 58 : 28, r.revG < 0 ? 'warn' : r.revG > 0.15 ? 'ok' : null, 'Turnover growth', `${r.revG >= 0 ? '+' : ''}${pct(r.revG)}`, `${fyLabel(fin!.latest!.year.year)} on the year before`);
  if (canGuarantee(file)) add(57, 'ok', 'CGTMSE cover', 'possible', 'the ask is within ₹10 Cr; check Udyam registration');
  const off = crossChecks(fin, file.loans, report).filter((c) => c.tone === 'bad');
  if (off.length) add(83, 'bad', 'Sources disagree', off.map((c) => c.label).join(', '), 'reconcile before a lender does');
  if (report?.rating) add(50, null, 'Rating', report.rating.trim(), 'as the credit report states it');
  if (file.pendingDocs.length >= 4) add(isSmall(fin) ? 56 : 46, 'warn', 'Documents', `${file.pendingDocs.length} pending`, 'still with the customer');
  return out.sort((a, b) => b.rank - a.rank).slice(0, 6).map(({ label, value, note, tone }) => ({ label, value, note, tone }));
};

// ---- the credit note ----

export interface Risk { tone: 'bad' | 'warn'; text: string; source: string }
export interface CreditNote {
  confidence: 'High' | 'Medium' | 'Low'; reasons: string[];
  strengths: string[]; risks: Risk[]; structure: string[];
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** Ways to shape the request, from the figures on file. For discussion, not advice to a lender. */
const structureOf = (file: CreditFile): string[] => {
  const { type, fin, ask, loans } = file;
  const { family } = type;
  const r = fin?.latest?.row;
  const out: string[] = [];
  if (family === 'realty') out.push('Project finance: sized on approvals, sales booked, collections and cost to complete, with an escrow on project receivables.');
  if (type.id === 'nbfc') out.push('Term loans or NCDs sized on net worth (about 4× gearing), loan-book growth and asset quality. Direct assignment of priority-sector pools is the cheaper alternative.');
  if (!ask.amount) return out;
  const bank = fin && bankFinance(fin);
  if (ask.products.some(isWorkingCapital) && bank && family !== 'nbfc' && family !== 'realty') {
    const room = Math.max(0, bank.headroom ?? bank.method2);
    out.push(room >= ask.amount ? `Working capital of ${cr(ask.amount)} fits inside the Tandon II limit (room ${cr(room)}).`
      : `Tandon II leaves room for ${cr(room)} against an ask of ${cr(ask.amount)}. Place that much as working capital and the rest as a term loan, or show a higher assessed turnover.`);
  }
  const after = family === 'nbfc' ? null : debtAfter(file);
  if (after != null) {
    out.push(`If all of the ask is new debt, debt would be ${x(after)} operating EBITDA. ${after > 4 ? 'That is above the 4× most banks stop at: bring in equity or promoter funds, or reduce the ask.'
      : after > 3 ? 'That is workable with tighter covenants.' : 'That is within comfort.'}`);
  }
  if (r?.dscr != null && r.dscr < 1.25 && family !== 'nbfc') out.push(`DSCR of ${x(r.dscr)} is below 1.25×. A longer tenor, or a 6–12 month moratorium, would fit repayment to the cash flow.`);
  if (canGuarantee(file)) out.push(`${cr(ask.amount)} is within the CGTMSE ceiling, so collateral-free cover is possible for an MSME. Check Udyam registration.`);
  const gap = NO_GAP.includes(family) ? null : fundingGap(fin, loans);
  if (gap && 'result' in gap && gap.result.wedge > 0.5) out.push(`About ${cr(gap.result.wedge)} of the working-capital need sits beyond what a bank will fund on these figures. That part suits an NBFC or invoice discounting.`);
  return out;
};
/** Not sized on a working-capital cycle. */
export const NO_GAP: Family[] = ['nbfc', 'realty'];

export const creditNote = (file: CreditFile): CreditNote => {
  const { fin, type, loans, report } = file;
  const found = fin ? signals(fin, type.family) : [];
  const checks = crossChecks(fin, loans, report);
  const fy = fin?.latest ? `${fyLabel(fin.latest.year.year)}:` : null;
  // The signals already say these two.
  const doubts = (fin?.checks ?? []).filter((c) => fy && c.text.startsWith(fy) && c.severity !== 'info' && !/negative net worth|does not cover interest/.test(c.text));
  const risks: Risk[] = [
    ...found.flatMap((s) => (s.tone === 'ok' ? [] : [{ tone: s.tone, text: s.text, source: 'accounts' }])),
    ...doubts.map((c) => ({ tone: c.severity as 'bad' | 'warn', text: c.text, source: 'check on the figures' })),
    ...checks.flatMap((c) => (c.tone === 'bad' || c.tone === 'warn'
      ? [{ tone: c.tone, text: `${c.label}: ${c.sources.map(([n, v]) => `${n} ${cr(v)}`).join(', ')}`, source: 'cross-check' }] : [])),
  ];

  const reasons: string[] = [];
  let score = 3;
  const mark = (cost: number, why: string) => { score -= cost; reasons.push(why); };
  const basis = fin?.latest?.year.basis;
  if (!basis) mark(2, 'no yearly figures on file');
  else if (basis === 'AUDITED') mark(0, 'latest year is audited');
  else if (basis === 'PROVISIONAL') mark(0.5, 'latest year is provisional');
  else if (basis === 'CREDIT_REPORT') mark(0.5, 'figures come from a credit report');
  else mark(0.25, `latest year is from the ${BASES[basis][0].toLowerCase()}`);
  if (doubts.length) mark(doubts.some((c) => c.severity === 'bad') ? 1 : 0.5, `${plural(doubts.length, 'figure')} need${doubts.length === 1 ? 's' : ''} a second look`);
  const [bad, warn, ok] = (['bad', 'warn', 'ok'] as const).map((t) => checks.filter((c) => c.tone === t).length);
  if (bad) mark(1, `${bad === 1 ? '1 mismatch' : `${bad} mismatches`} between sources`);
  if (warn) mark(0, `${plural(warn, 'difference')} to check between sources`);
  if (ok) mark(0, `${plural(ok, 'cross-check')} agree${ok === 1 ? 's' : ''}`);
  if (basis && !checks.some((c) => c.tone)) mark(0.5, 'figures come from one source only');

  return {
    confidence: score >= 2.5 ? 'High' : score >= 1.5 ? 'Medium' : 'Low', reasons,
    strengths: found.filter((s) => s.tone === 'ok').map((s) => s.text),
    risks: risks.sort((a, b) => ORDER[a.tone] - ORDER[b.tone]), structure: structureOf(file),
  };
};
