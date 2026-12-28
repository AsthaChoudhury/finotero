import type { EntityType } from '../types/company';
import { traitRows, typeAsks, typeRows, type Ask, type BusinessType, type Family } from './businessTypes';

export type FinancialBasis = 'AUDITED' | 'FILED' | 'TAX_AUDIT' | 'ITR' | 'PROVISIONAL' | 'CREDIT_REPORT' | 'PROJECTED';

/** The most reliable first. The second text is the short one, for table headings. */
export const BASES: Record<FinancialBasis, readonly [string, string]> = {
  AUDITED: ['Audited accounts', 'Audited'], FILED: ['Filed with MCA', 'Filed'], TAX_AUDIT: ['Tax audit report', 'Tax audit'],
  ITR: ['Income-tax return', 'ITR'], PROVISIONAL: ['Provisional / unaudited', 'Provisional'],
  CREDIT_REPORT: ['Credit report', 'Credit report'], PROJECTED: ['Projected / CMA', 'Projected'],
};

type FigureKind = 'amount' | 'signed' | 'count' | 'percent';
type Section = 'pl' | 'bs' | 'business';

/** Every figure a year can hold. Amounts are in crore. Keep in step with FinancialFigures.java. */
const FIGURE_LIST = [
  ['revenue', 'pl', 'amount', 'Turnover (revenue from operations)'], ['otherIncome', 'pl', 'amount', 'Other income'],
  ['cogs', 'pl', 'amount', 'Cost of goods sold / materials consumed'], ['purchases', 'pl', 'amount', 'Purchases'],
  ['employeeCost', 'pl', 'amount', 'Employee cost'], ['rent', 'pl', 'amount', 'Rent'],
  ['jobWork', 'pl', 'amount', 'Job-work / conversion charges'], ['ebitda', 'pl', 'signed', 'EBITDA as printed'],
  ['depreciation', 'pl', 'amount', 'Depreciation'], ['financeCost', 'pl', 'amount', 'Finance cost (interest)'],
  ['exceptional', 'pl', 'signed', 'Exceptional items (gain +, loss −)'], ['pbt', 'pl', 'signed', 'Profit before tax'],
  ['tax', 'pl', 'signed', 'Tax'], ['pat', 'pl', 'signed', 'Profit after tax (PAT)'],

  ['shareCapital', 'bs', 'amount', "Share / partners' capital"], ['netWorth', 'bs', 'signed', 'Net worth'],
  ['unsecuredPromoter', 'bs', 'amount', 'Unsecured loans from promoters (part of borrowings)'],
  ['ltDebt', 'bs', 'amount', 'Long-term borrowings'],
  ['cmltd', 'bs', 'amount', 'Current maturities of long-term debt, if not in short-term borrowings'],
  ['stDebt', 'bs', 'amount', 'Short-term borrowings (incl. CC / OD)'], ['tradePayables', 'bs', 'amount', 'Trade payables'],
  ['otherCL', 'bs', 'amount', 'Other current liabilities and provisions'], ['otherNCL', 'bs', 'amount', 'Other non-current liabilities'],
  ['grossBlock', 'bs', 'amount', 'Gross block (fixed assets at cost)'], ['fixedAssets', 'bs', 'amount', 'Net fixed assets'],
  ['cwip', 'bs', 'amount', 'Capital work in progress'], ['intangibles', 'bs', 'amount', 'Intangibles / goodwill'],
  ['investments', 'bs', 'amount', 'Investments'], ['inventory', 'bs', 'amount', 'Inventory'],
  ['receivables', 'bs', 'amount', 'Trade receivables'], ['cash', 'bs', 'amount', 'Cash and bank'],
  ['otherCA', 'bs', 'amount', 'Other current assets / loans and advances'], ['totalAssets', 'bs', 'amount', 'Total assets'],

  ['cfo', 'business', 'signed', 'Cash from operations'], ['capex', 'business', 'amount', 'Capex (cash spent on fixed assets)'],
  ['orderBook', 'business', 'amount', 'Order book (unexecuted)'], ['unbilled', 'business', 'amount', 'Unbilled revenue / WIP'],
  ['retention', 'business', 'amount', 'Retention money'], ['bgOut', 'business', 'amount', 'Bank guarantees outstanding'],
  ['bgLimit', 'business', 'amount', 'Bank-guarantee limit'], ['contingent', 'business', 'amount', 'Contingent liabilities'],
  ['exportRevenue', 'business', 'amount', 'Export turnover'], ['serviceRevenue', 'business', 'amount', 'Service / spares revenue'],
  ['employees', 'business', 'count', 'Employees (number)'], ['unitsSold', 'business', 'count', 'Units sold (number)'],
  ['stores', 'business', 'count', 'Stores / showrooms (number)'], ['capacityUtil', 'business', 'percent', 'Capacity utilisation (%)'],
  ['loanBook', 'business', 'amount', 'Loan book / AUM'], ['gnpa', 'business', 'percent', 'Gross NPA (%)'],
  ['nnpa', 'business', 'percent', 'Net NPA (%)'], ['crar', 'business', 'percent', 'Capital adequacy, CRAR (%)'],
  ['guaranteeBook', 'business', 'amount', 'Guarantees outstanding (guarantee company)'], ['clientFunds', 'business', 'amount', 'Client funds held'],
  ['projectCost', 'business', 'amount', 'Project cost'], ['salesBooked', 'business', 'amount', 'Sales booked'],
  ['collections', 'business', 'amount', 'Collections received'], ['unsoldStock', 'business', 'amount', 'Unsold inventory'],
  ['costIncurred', 'business', 'amount', 'Cost incurred to date'], ['burnMonthly', 'business', 'amount', 'Monthly cash burn'],
] as const satisfies readonly (readonly [string, Section, FigureKind, string])[];

export type FigureKey = (typeof FIGURE_LIST)[number][0];
export interface Figure { key: FigureKey; section: Section; kind: FigureKind; label: string }
export const FIGURES: readonly Figure[] = FIGURE_LIST.map(([key, section, kind, label]) => ({ key, section, kind, label }));
const FIGURE = Object.fromEntries(FIGURES.map((f) => [f.key, f])) as Record<FigureKey, Figure>;
export const SECTIONS: readonly (readonly [Section, string])[] = [['pl', 'Profit and loss'], ['bs', 'Balance sheet'], ['business', 'Business figures']];

export type Figures = Partial<Record<FigureKey, number>>;
export interface FinancialYearInput {
  /** The year it ends in: 2026 is FY26. */
  year: number;
  basis: FinancialBasis; source: string | null; figures: Figures;
}

export const fyLabel = (year: number) => `FY${String(year % 100).padStart(2, '0')}`;

// ---- formatting ----

/** Small companies are shown in lakh, the rest in crore. */
export type Scale = 'L' | 'Cr';
/** Below this, in crore, a company is small. */
const SMALL = 10;
export type Format = 'amt' | 'pct' | 'pctv' | 'x' | 'd' | 'n';
type N = number | null;

export const fmtAmount = (v: N, scale: Scale | 'auto'): string => {
  if (v == null) return '—';
  const lakh = scale === 'L' || (scale === 'auto' && Math.abs(v) < 1);
  const n = Math.abs(v) * (lakh ? 100 : 1);
  const digits = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  const text = n.toLocaleString('en-IN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${v < 0 && Number(n.toFixed(digits)) ? '−' : ''}₹${text} ${lakh ? 'L' : 'Cr'}`;
};
const months = (v: number) => (v >= 120 ? '10+ yrs' : `${v.toFixed(v < 10 ? 1 : 0)} mo`);
export const fmtValue = (v: N, format: Format, scale: Scale): string => {
  if (v == null) return '—';
  switch (format) {
    case 'amt': return fmtAmount(v, scale);
    case 'pct': return `${(v * 100).toFixed(Math.abs(v) < 0.1 ? 1 : 0)}%`;
    case 'pctv': return `${v.toFixed(1)}%`;
    case 'x': return `${v.toFixed(2)}×`;
    case 'd': return `${Math.round(v)} d`;
    case 'n': return Math.round(v).toLocaleString('en-IN');
  }
};
const KIND_FORMAT: Record<FigureKind, Format> = { amount: 'amt', signed: 'amt', count: 'n', percent: 'pctv' };
export const fmtFigure = (key: FigureKey, v: N, scale: Scale) => fmtValue(v, KIND_FORMAT[FIGURE[key].kind], scale);

// ---- ratios ----

const over = (a: N, b: N): N => (a != null && b != null && b !== 0 ? a / b : null);
const sum = (...vs: N[]): N => (vs.every((v) => v == null) ? null : vs.reduce<number>((s, v) => s + (v ?? 0), 0));

export type YearRow = ReturnType<typeof derive>;

/** One year's worked-out figures. A ratio is null when a figure it needs is missing, never zero. */
const derive = (f: Figures, prev: Figures | undefined, emi: number) => {
  const g = (k: FigureKey): N => f[k] ?? null;
  const [rev, oi, dep, fin, pbt, pat] = [g('revenue'), g('otherIncome'), g('depreciation'), g('financeCost'), g('pbt'), g('pat')];
  const [nw, inv, recv, cash, std, cm, promo] = [g('netWorth'), g('inventory'), g('receivables'), g('cash'), g('stDebt'), g('cmltd'), g('unsecuredPromoter')];
  const [tp, ocl, ta, cogs, pur, oca] = [g('tradePayables'), g('otherCL'), g('totalAssets'), g('cogs'), g('purchases'), g('otherCA')];
  const oneOffs = (oi ?? 0) + (g('exceptional') ?? 0);
  const printed = g('ebitda');

  const fromPbt = pbt != null && fin != null && dep != null;
  const opEbitda = fromPbt ? pbt + fin + dep - oneOffs : printed != null ? printed - (oi ?? 0) : null;
  const cashProfit = pat != null && dep != null ? pat + dep : null;

  const borrowings = sum(g('ltDebt'), std);
  const debt = borrowings == null ? null : borrowings + (cm ?? 0);
  const nwAdj = nw != null && promo ? nw + promo : null;
  const outside = ta != null && nw != null ? ta - nw : sum(debt, tp, ocl, g('otherNCL'));
  const positive = nw != null && nw > 0 ? nw : null;
  const positiveAdj = nwAdj != null && nwAdj > 0 ? nwAdj : null;

  // Without receivables the total would read far too low, so it is left blank.
  const ca = recv == null ? null : (inv ?? 0) + recv + (cash ?? 0) + (oca ?? 0);
  const operatingCl = sum(tp, ocl);
  const cl = sum(std, operatingCl) == null ? null : (std ?? 0) + (operatingCl ?? 0) + (cm ?? 0);

  // Debt service: interest and principal due. Without current maturities, a year of EMIs stands in for principal.
  // EMIs already hold interest, so that counts some of it twice and reads low.
  const dscrHow = fin == null ? null : cm ? 'maturities' as const : emi > 0 ? 'emi' as const : null;
  const service = dscrHow === 'maturities' ? fin! + cm! : dscrHow === 'emi' ? fin! + emi * 12 : null;
  const available = cashProfit != null && fin != null ? cashProfit + fin : null;

  const dso = rev && recv != null ? (recv / rev) * 365 : null;
  const dio = inv == null ? null : cogs ? (inv / cogs) * 365 : rev ? (inv / rev) * 365 : null;
  // Purchases, unless they are a small part of cost, as in services.
  const payBase = pur && (!cogs || pur >= 0.5 * cogs) ? pur : cogs || rev;
  const dpo = tp != null && payBase ? (tp / payBase) * 365 : null;

  const prevRev = prev?.revenue;
  const [blockBefore, blockNow] = [prev?.fixedAssets, f.fixedAssets];
  const assetTurn = over(rev, g('fixedAssets'));

  return {
    revenue: rev, revG: prevRev && rev != null ? (rev - prevRev) / prevRev : null, grossM: cogs != null && rev ? (rev - cogs) / rev : null, otherIncome: oi,
    opEbitda, ebitdaPrinted: !fromPbt && printed != null, ebM: over(opEbitda, rev), pat, patM: over(pat, rev), cashProfit,
    nw, nwAdj, debt, debtTerm: g('ltDebt') == null && cm == null ? null : (g('ltDebt') ?? 0) + (cm ?? 0) - (promo ?? 0), debtWC: std, debtPromoter: promo,
    tol: over(outside, positive), tolAdj: outside == null ? null : over(outside - (promo ?? 0), positiveAdj),
    de: over(debt, positive), deAdj: debt == null ? null : over(debt - (promo ?? 0), positiveAdj),
    dEb: opEbitda != null && opEbitda > 0 ? over(debt, opEbitda) : null, icr: over(opEbitda, fin),
    dscr: over(available, service), dscrCore: available == null ? null : over(available - oneOffs, service), dscrHow,
    ca, cl, cr: over(ca, cl), cash, dso, dio, dpo, ccc: dso != null && dpo != null ? dso + (dio ?? 0) - dpo : null,
    /** Tandon Method II: 75% of current assets less current liabilities other than bank borrowings. */
    drawingPower: ca != null && operatingCl != null ? Math.max(0, 0.75 * ca - operatingCl) : null,
    invTurns: dio ? 365 / dio : null, invFunding: over(std, inv),
    // Above 50 times the business owns almost no plant, and the ratio says nothing.
    fixedTurn: assetTurn != null && assetTurn > 50 ? null : assetTurn,
    capex: g('capex') ?? (blockBefore != null && blockNow != null && dep != null ? blockNow - blockBefore + dep : null),
    orderCover: over(g('orderBook'), rev), exportShare: over(g('exportRevenue'), rev), empShare: over(g('employeeCost'), rev), rentShare: over(g('rent'), rev),
    gcaDays: rev && (inv != null || recv != null) ? (((inv ?? 0) + (recv ?? 0) + (oca ?? 0)) / rev) * 365 : null,
    roce: pbt != null && fin != null && debt != null && positive != null ? over(pbt + fin, positive + debt) : null,
    lev: over(debt, positive), roa: over(pat, ta), roe: over(pat, positive),
    liquidCover: over(sum(cash, g('investments')), positive), guaranteeLev: over(g('guaranteeBook'), positive),
  };
};

interface RowDef { group: string; label: string; hint: string; format: Format; hideFor?: readonly Family[] }
const TYPE_GROUP = 'For this type';
const row = (group: string, label: string, format: Format, hint: string, hideFor?: readonly Family[]): RowDef => ({ group, label, format, hint, hideFor });
const typeRow = (label: string, format: Format, hint = ''): RowDef => row(TYPE_GROUP, label, format, hint);

const CORE: Partial<Record<keyof YearRow, RowDef>> = {
  revenue: row('Scale', 'Turnover', 'amt', 'Revenue from operations, from the books.'),
  revG: row('Scale', 'Turnover growth', 'pct', 'Change over the year before, only between back-to-back years.'),
  grossM: row('Scale', 'Gross margin', 'pct', '(Turnover − cost of goods) ÷ turnover.', ['nbfc', 'realty']),
  otherIncome: row('Scale', 'Other income', 'amt', 'Income outside the main business. Kept out of operating EBITDA.'),
  opEbitda: row('Profit', 'Operating EBITDA', 'amt', 'PBT + interest + depreciation − other income − exceptional items. If those are not on file: EBITDA as printed, less other income.'),
  ebM: row('Profit', 'Operating EBITDA margin', 'pct', 'Operating EBITDA ÷ turnover.'),
  pat: row('Profit', 'PAT', 'amt', 'Profit after tax.'),
  patM: row('Profit', 'PAT margin', 'pct', 'PAT ÷ turnover.'),
  cashProfit: row('Profit', 'Cash profit', 'amt', 'PAT + depreciation.'),
  nw: row('Net worth and debt', 'Net worth (reported)', 'amt', "Share capital + reserves. For a firm, partners' capital."),
  nwAdj: row('Net worth and debt', 'Net worth, adjusted', 'amt', 'Reported net worth + unsecured loans from promoters, which lenders may count as equity once subordinated.'),
  debt: row('Net worth and debt', 'Total debt', 'amt', 'Long-term + short-term borrowings + current maturities.'),
  debtTerm: row('Net worth and debt', '· term loans', 'amt', 'Long-term borrowings + current maturities, without promoter loans.'),
  debtWC: row('Net worth and debt', '· working-capital loans', 'amt', 'Short-term borrowings: cash credit, overdraft, WCDL.'),
  debtPromoter: row('Net worth and debt', '· unsecured, from promoters', 'amt', 'Unsecured loans from promoters, directors and relatives.'),
  tol: row('Net worth and debt', 'TOL / TNW', 'x', 'Total outside liabilities ÷ net worth. Blank when net worth is negative.'),
  tolAdj: row('Net worth and debt', 'TOL / TNW, adjusted', 'x', 'The same with promoter loans moved into net worth.'),
  de: row('Net worth and debt', 'Debt / equity', 'x', 'Total debt ÷ net worth. Blank when net worth is negative.'),
  deAdj: row('Net worth and debt', 'Debt / equity, adjusted', 'x', '(Debt − promoter loans) ÷ (net worth + promoter loans).'),
  dEb: row('Net worth and debt', 'Debt / operating EBITDA', 'x', 'Years of operating EBITDA it would take to repay all debt.', ['nbfc']),
  icr: row('Repayment', 'Interest cover', 'x', 'Operating EBITDA ÷ finance cost.'),
  dscr: row('Repayment', 'DSCR', 'x', '(PAT + depreciation + interest) ÷ (interest + principal due). Principal is current maturities; for the latest year, when those are not on file, 12 × the EMIs in the debt schedule.'),
  dscrCore: row('Repayment', 'DSCR without other income', 'x', 'DSCR with other income and exceptional items taken out.'),
  cr: row('Repayment', 'Current ratio', 'x', 'Current assets ÷ current liabilities.', ['nbfc']),
  cash: row('Repayment', 'Cash and bank', 'amt', 'At year end, including fixed deposits held as margin.'),
  dso: row('Working capital', 'Debtor days', 'd', 'Trade receivables ÷ turnover × 365.', ['nbfc']),
  dio: row('Working capital', 'Inventory days', 'd', 'Inventory ÷ cost of goods × 365, or on turnover without cost of goods.', ['nbfc', 'realty']),
  dpo: row('Working capital', 'Creditor days', 'd', 'Trade payables ÷ purchases × 365, or on cost of goods or turnover without purchases.', ['nbfc', 'realty']),
  ccc: row('Working capital', 'Cash cycle', 'd', 'Debtor days + inventory days − creditor days.', ['nbfc', 'realty']),
};
const EXTRA: Record<string, RowDef> = {
  invTurns: typeRow('Inventory turns', 'x', '365 ÷ inventory days.'), invFunding: typeRow('Short-term debt ÷ inventory', 'pct', 'How much of the stock is funded by borrowings.'),
  grossBlock: typeRow('Gross block', 'amt', 'Fixed assets at cost.'), fixedAssets: typeRow('Net block', 'amt', 'Fixed assets after depreciation.'),
  fixedTurn: typeRow('Asset turnover', 'x', 'Turnover ÷ net block. Blank above 50×.'),
  capex: typeRow('Capex in the year', 'amt', 'As typed in; otherwise the rise in net block plus depreciation.'),
  capacityUtil: typeRow('Capacity utilisation', 'pctv'), jobWork: typeRow('Job-work / conversion charges', 'amt', 'Paid to outside plants.'), rent: typeRow('Rent', 'amt'),
  rentShare: typeRow('Rent ÷ turnover', 'pct'), stores: typeRow('Stores / showrooms', 'n'), unitsSold: typeRow('Units sold', 'n'), serviceRevenue: typeRow('Service / spares revenue', 'amt'),
  orderBook: typeRow('Order book', 'amt', 'Unexecuted value of orders in hand.'), orderCover: typeRow('Order book ÷ turnover', 'x', "Years of work in hand at the year's turnover."),
  unbilled: typeRow('Unbilled revenue / WIP', 'amt', 'Work done, not yet billed.'), retention: typeRow('Retention money', 'amt', 'Held back by clients until the defect period ends.'),
  bgOut: typeRow('Bank guarantees outstanding', 'amt', 'Non-fund exposure.'), exportShare: typeRow('Export share', 'pct', 'Export turnover ÷ turnover.'),
  empShare: typeRow('Employee cost ÷ turnover', 'pct'), unsecuredPromoter: typeRow('Promoter / director loans', 'amt'), burnMonthly: typeRow('Monthly cash burn', 'amt'),
  gcaDays: typeRow('Gross current asset days', 'd', '(Stock + debtors + other current assets) ÷ turnover × 365.'),
  roce: typeRow('Return on capital employed', 'pct', '(PBT + finance cost) ÷ (net worth + debt).'),
  loanBook: typeRow('Loan book / AUM', 'amt'), gnpa: typeRow('Gross NPA', 'pctv'), nnpa: typeRow('Net NPA', 'pctv'), crar: typeRow('CRAR', 'pctv', 'Capital adequacy.'),
  lev: typeRow('Borrowings ÷ net worth', 'x'), roa: typeRow('Return on assets', 'pct', 'PAT ÷ total assets.'), roe: typeRow('Return on equity', 'pct', 'PAT ÷ net worth.'),
  liquidCover: typeRow('(Cash + investments) ÷ net worth', 'x'), guaranteeBook: typeRow('Guarantees outstanding', 'amt'), guaranteeLev: typeRow('Guarantees ÷ net worth', 'x'),
  clientFunds: typeRow('Client funds held', 'amt'), projectCost: typeRow('Project cost', 'amt'), salesBooked: typeRow('Sales booked', 'amt'),
  collections: typeRow('Collections received', 'amt'), unsoldStock: typeRow('Unsold inventory', 'amt'), costIncurred: typeRow('Cost incurred to date', 'amt'),
};

// ---- the whole picture ----

export interface TableRow { id: string; group: string; label: string; hint: string; format: Format; values: N[] }
export interface Check { severity: 'bad' | 'warn' | 'info'; text: string; why: string }
export type Runway =
  | { kind: 'none'; note: string } | { kind: 'profit'; note: string }
  | { kind: 'burn' | 'emi'; months: number; text: string; note: string };

export interface Financials {
  /** Oldest first, projections included. */
  years: FinancialYearInput[];
  rows: YearRow[];
  /** Years that are not projections, with their worked-out figures. */
  actual: { year: FinancialYearInput; row: YearRow }[];
  /** The last actual year with turnover, net worth or profit. */
  latest: { year: FinancialYearInput; row: YearRow } | null;
  scale: Scale;
  table: TableRow[];
  checks: Check[];
  missing: Ask[];
  runway: Runway;
}

export const buildFinancials = (input: FinancialYearInput[], type: BusinessType, entity: EntityType, emi: number): Financials => {
  const years = [...input].sort((a, b) => a.year - b.year);
  const isActual = (y: FinancialYearInput) => y.basis !== 'PROJECTED';
  const latestYear = years.filter((y) => isActual(y) && [y.figures.revenue, y.figures.netWorth, y.figures.pat].some((v) => v != null)).at(-1);
  // A projection is compared with the year before it, but an actual year is never compared with a projection.
  const before = (y: FinancialYearInput) => years.find((p) => p.year === y.year - 1 && (isActual(p) || !isActual(y)))?.figures;
  const rows = years.map((y) => derive(y.figures, before(y), y === latestYear ? emi : 0));
  const paired = years.map((year, i) => ({ year, row: rows[i] }));
  const actual = paired.filter((p) => isActual(p.year));
  const latest = paired.find((p) => p.year === latestYear) ?? null;

  const own = new Set(typeRows(type));
  const ids = [...new Set([...Object.keys(CORE), ...own, ...traitRows(type)])];
  const table = ids.flatMap((id): TableRow[] => {
    const { hideFor, ...def } = CORE[id as keyof YearRow] ?? EXTRA[id];
    if (hideFor?.includes(type.family)) return [];
    const values = years.map((y, i) => (id in rows[i] ? rows[i][id as keyof YearRow] as N : y.figures[id as FigureKey] ?? null));
    return values.some((v) => v != null) || (own.has(id) && id in FIGURE) ? [{ id, ...def, values }] : [];
  });

  const sizes = latest ? [latest.row.revenue, latest.year.figures.totalAssets ?? null, latest.row.nw] : [];
  const scale: Scale = sizes.some((v) => v != null) && sizes.every((v) => v == null || Math.abs(v) < SMALL) ? 'L' : 'Cr';
  const lossMaking = (latest?.row.pat ?? 0) < 0;
  return {
    years, rows, actual, latest, scale, table,
    checks: runChecks(actual, type.family),
    missing: typeAsks(type, entity, lossMaking).filter(([key]) => latest?.year.figures[key] == null),
    runway: runwayOf(latest, emi),
  };
};

/** Cash ÷ monthly burn. A company that isn't burning cash gets the months of EMIs its cash covers instead. */
const runwayOf = (latest: Financials['latest'], emi: number): Runway => {
  if (!latest) return { kind: 'none', note: 'no balance sheet on file' };
  const { cash, cashProfit, pat } = latest.row;
  const fy = fyLabel(latest.year.year);
  if (cash == null) return { kind: 'none', note: `cash not on file for ${fy}` };
  const stated = latest.year.figures.burnMonthly;
  if (stated) return { kind: 'burn', months: cash / stated, text: months(cash / stated), note: `cash ÷ the monthly burn on file for ${fy}` };
  const loss = -(cashProfit ?? pat ?? 0);
  if (loss > 0) {
    return { kind: 'burn', months: (cash * 12) / loss, text: months((cash * 12) / loss), note: `cash ÷ (${fy} cash loss ÷ 12)` };
  }
  if (emi > 0) return { kind: 'emi', months: cash / emi, text: `${months(cash / emi)} of EMIs`, note: 'cash ÷ monthly EMIs in the debt schedule' };
  if (pat == null) return { kind: 'none', note: 'needs profit, or EMIs in the debt schedule' };
  return { kind: 'profit', note: `profitable in ${fy}` };
};

/** Cash in the latest balance sheet ÷ monthly EMIs. A stress figure, not a forecast. */
export const emiRunway = (fin: Financials, emi: number | null): { text: string; note: string } => {
  const cash = fin.latest?.row.cash ?? null;
  if (cash == null) return { text: '—', note: fin.latest ? `cash not on file for ${fyLabel(fin.latest.year.year)}` : 'no balance sheet on file' };
  if (!emi) return { text: '—', note: 'no EMI on file' };
  return { text: months(cash / emi), note: `cash ${fmtAmount(cash, 'auto')} (${fyLabel(fin.latest!.year.year)}) ÷ EMI ${fmtAmount(emi, 'auto')} a month, ignoring other cash flow` };
};

/** A figure that moves more than this many times in a year may be typed in the wrong unit. */
const SPIKE = 8;

/** Figures that are probably wrong, or need a second look. Worst first. */
const runChecks = (actual: Financials['actual'], family: Family): Check[] => {
  const out: Check[] = [];
  const cr = (v: N) => fmtAmount(v, 'auto');
  actual.forEach(({ year: y, row: r }, i) => {
    const f = y.figures;
    const fy = fyLabel(y.year);
    const add = (severity: Check['severity'], text: string, why = '') => out.push({ severity, text: `${fy}: ${text}`, why });
    const lender = family === 'nbfc';

    const splitOut = (keys: FigureKey[], rest: FigureKey[], what: string) => {
      const ta = f.totalAssets;
      if (!ta || keys.some((k) => f[k] == null)) return;
      const total = [...keys, ...rest].reduce((s, k) => s + (f[k] ?? 0), 0);
      if (total > ta * 1.03 + 0.005) add('warn', `${what} add up to more than total assets`, `They come to ${cr(total)}; total assets are ${cr(ta)}. A line is counted twice or mistyped.`);
      else if (total < ta * 0.85) add('info', `only ${Math.round((total / ta) * 100)}% of the ${what} is split out`, 'Lines that are not on file are left out of the ratios that need them.');
    };
    splitOut(['netWorth', 'ltDebt', 'stDebt', 'tradePayables', 'otherCL'], ['otherNCL', 'cmltd'], 'liabilities');
    splitOut(['fixedAssets', 'investments', 'inventory', 'receivables', 'cash', 'otherCA'], ['intangibles', 'cwip'], 'assets');

    if (f.revenue != null && f.netWorth == null && f.totalAssets == null) add('warn', 'profit and loss only, no balance sheet', 'Net worth, debt and working-capital figures cannot be worked out.');
    if (f.pat != null && f.pbt != null && f.pbt > 0.05 && f.pat > f.pbt * 1.001) add('info', 'PAT is higher than PBT', 'Usually a deferred-tax credit; check it is not mistyped.');
    if (f.unsecuredPromoter != null && r.debt != null && f.unsecuredPromoter > r.debt * 1.001) {
      add('warn', 'promoter loans are larger than total borrowings', 'They should be part of long-term or short-term borrowings. Until then the adjusted ratios are off.');
    }
    const other = f.otherIncome ?? 0;
    if (!lender && other > 0 && f.revenue) {
      const share = other / f.revenue;
      if (share > 0.15 && f.pat != null && other > Math.max(Math.abs(f.pat) * 2, 0.1)) {
        add('bad', 'other income looks wrong', `It is ${cr(other)}, ${Math.round(share * 100)}% of turnover and far above PAT of ${cr(f.pat)}. It is kept out of operating EBITDA either way.`);
      } else if (share > 0.1) add('warn', 'profit leans on other income', `Other income is ${Math.round(share * 100)}% of turnover.`);
    }
    if (r.ebitdaPrinted) add('info', 'operating EBITDA comes from the printed EBITDA', 'PBT, finance cost or depreciation is not on file, so the printed figure less other income is shown.');
    else if (f.ebitda != null && r.opEbitda != null) {
      const gap = (v: number) => Math.abs(f.ebitda! - v) > Math.max(0.05 * Math.abs(f.ebitda!), 0.01);
      if (gap(r.opEbitda) && gap(r.opEbitda + other)) add('info', 'printed EBITDA differs from the worked-out figure', `Printed ${cr(f.ebitda)}; worked out from PBT, ${cr(r.opEbitda)}. The worked-out figure is used.`);
    }
    if (!lender && r.opEbitda != null && f.financeCost && r.opEbitda < f.financeCost) {
      add('bad', 'operating profit does not cover interest', `Operating EBITDA ${cr(r.opEbitda)} against finance cost ${cr(f.financeCost)}.${
        r.opEbitda + other >= f.financeCost ? ` It is covered once other income of ${cr(other)} is added; ask what that income is.` : ''}`);
    }
    if (!lender && r.dscr != null && r.dscrCore != null && Math.abs(r.dscr - r.dscrCore) >= 0.05) {
      add('info', `DSCR ${r.dscr.toFixed(2)}× includes other income or exceptional items`, `Without them it is about ${r.dscrCore.toFixed(2)}×, before tax effect. Ask the lender which it uses.`);
    }
    if (f.netWorth != null && f.netWorth < 0) add('bad', 'negative net worth', 'Accumulated losses are larger than the capital put in.');
    if (!lender && r.ebM != null && r.ebM > 0.6) add('warn', 'operating margin above 60%', 'Unusual for an operating business; check turnover and costs.');
    if (f.depreciation === 0 && (f.fixedAssets ?? 0) > 0.5) add('warn', 'no depreciation charged', `Fixed assets are ${cr(f.fixedAssets!)} but depreciation is nil.`);

    const prev = actual[i - 1]?.year;
    if (prev && y.year - prev.year > 1) {
      const [from, to] = [fyLabel(prev.year + 1), fyLabel(y.year - 1)];
      out.push({ severity: 'info', text: `No figures for ${from === to ? from : `${from} to ${to}`}`, why: 'Growth is not worked out across the gap.' });
    } else if (prev) {
      const p = prev.figures;
      const moved = (k: FigureKey) => { const [a, b] = [p[k], f[k]]; return a && b ? Math.abs(b / a) : null; };
      const debtBefore = (p.ltDebt ?? 0) + (p.stDebt ?? 0);
      const debtNow = (f.ltDebt ?? 0) + (f.stDebt ?? 0);
      // A wrong unit moves one line on its own; real growth moves the business around it too.
      ([['revenue', [moved('totalAssets'), moved('netWorth')]], ['depreciation', [moved('fixedAssets')]],
        ['financeCost', [moved('revenue'), debtBefore && debtNow ? debtNow / debtBefore : null]]] as [FigureKey, N[]][]).forEach(([k, around]) => {
        const x = moved(k);
        if (x == null || (x <= SPIKE && x >= 1 / SPIKE) || around.some((m) => m != null && (m > 2 || m < 0.5))) return;
        const label = FIGURE[k].label.toLowerCase();
        add('warn', `${label} is ${x > 1 ? `${Math.round(x)} times` : `1/${Math.round(1 / x)} of`} ${fyLabel(prev.year)}`, 'Check the unit it was typed in (lakh, crore, rupees).');
      });
      (['inventory', 'receivables', 'tradePayables', 'fixedAssets'] as const).forEach((k) => {
        if ((f[k] ?? 0) > 0.05 && f[k] === p[k]) add('warn', `${FIGURE[k].label.toLowerCase()} is exactly the same as ${fyLabel(prev.year)}`, 'It may be carried over rather than counted.');
      });
    }
    if (y.basis === 'PROVISIONAL') add('info', 'provisional figures', 'Edit the year once the audited accounts are in.');
    if (y.basis === 'CREDIT_REPORT') add('info', 'figures come from a credit report', "Not from the company's own statements.");
  });
  const order = { bad: 0, warn: 1, info: 2 };
  return out.sort((a, b) => order[a.severity] - order[b.severity]);
};

// ---- "What a lender will look at" ----

export interface LensTile { key: string; label: string; value: string; note: string; warn: boolean }

export const lenderLens = (fin: Financials, emi: number | null): LensTile[] => {
  if (!fin.latest) return [];
  const { row: r, year } = fin.latest;
  const amt = (v: N) => fmtAmount(v, fin.scale);
  const x = (v: N) => fmtValue(v, 'x', fin.scale);
  const tile = (key: string, label: string, value: string, note: string, warn = false): LensTile => ({ key, label, value, note, warn });
  const headroom = r.drawingPower != null && r.debtWC != null ? r.drawingPower - r.debtWC : null;
  const runway = emiRunway(fin, emi);
  return [
    tile('nw', 'Equity (net worth)', amt(r.nw), `${fyLabel(year.year)}, ${BASES[year.basis][1].toLowerCase()}`, r.nw != null && r.nw < 0),
    tile('mpbf', 'Drawing power (MPBF, Method II)', amt(r.drawingPower), r.drawingPower == null ? 'needs receivables and current liabilities'
      : `75% of current assets less other current liabilities${headroom == null ? '' : ` · ${headroom < 0 ? 'short of' : 'headroom over'} current short-term debt ${amt(Math.abs(headroom))}`}`, headroom != null && headroom < 0),
    tile('runway', 'Cash runway at current EMI', runway.text, runway.note),
    tile('dEb', 'Debt / EBITDA', x(r.dEb), r.dEb == null && r.opEbitda != null && r.opEbitda <= 0 ? 'no operating profit' : 'comfort is usually under 3.5×', r.dEb != null && r.dEb > 3.5),
    tile('de', 'Debt / equity', x(r.de), 'lenders usually want under 2–3×', r.de != null && r.de > 3),
    tile('icr', 'Interest cover', x(r.icr), 'EBITDA ÷ finance cost, usually 2× or more', r.icr != null && r.icr < 1.5),
    tile('cr', 'Current ratio', x(r.cr), 'bank benchmark 1.33×', r.cr != null && r.cr < 1),
  ];
};

// ---- the form ----

export type Unit = 'crore' | 'lakh' | 'thousand' | 'rupees';
/** How many decimal places of a crore one of these is. */
const UNIT_POWER: Record<Unit, number> = { crore: 0, lakh: 2, thousand: 4, rupees: 7 };
export const UNITS: readonly (readonly [Unit, string])[] = [['crore', '₹ crore'], ['lakh', '₹ lakh'], ['thousand', "₹ '000"], ['rupees', '₹ rupees']];

export type FigureForm = Partial<Record<FigureKey, string>>;
export interface YearForm { year: string; basis: FinancialBasis | ''; source: string; unit: Unit; figures: FigureForm }

const isAmount = (key: FigureKey) => FIGURE[key].kind === 'amount' || FIGURE[key].kind === 'signed';
/** Text for a saved figure, without rounding or an exponent. */
const inUnit = (key: FigureKey, v: number, unit: Unit): string => {
  if (!isAmount(key)) return String(v);
  const text = (v * 10 ** UNIT_POWER[unit]).toFixed(7 - UNIT_POWER[unit]);
  return text.includes('.') ? text.replace(/\.?0+$/, '') : text;
};
const figureTexts = (figures: Figures, unit: Unit): FigureForm =>
  Object.fromEntries((Object.entries(figures) as [FigureKey, number][]).map(([k, v]) => [k, inUnit(k, v, unit)]));

export const yearForm = (saved: FinancialYearInput | undefined, nextYear: number): YearForm => ({
  year: String(saved?.year ?? nextYear), basis: saved?.basis ?? '', source: saved?.source ?? '', unit: 'crore', figures: figureTexts(saved?.figures ?? {}, 'crore'),
});

/** Saved figures nobody has touched are rewritten in the new unit. Typed ones stay as they are. */
export const changeUnit = (form: YearForm, unit: Unit, saved: Figures = {}): YearForm => {
  const [before, after] = [figureTexts(saved, form.unit), figureTexts(saved, unit)];
  const figures = Object.fromEntries((Object.entries(form.figures) as [FigureKey, string][])
    .map(([k, text]) => [k, saved[k] != null && text === before[k] ? after[k]! : text]));
  return { ...form, unit, figures };
};

/** The typed form as the server wants it, or why it can't be saved. */
export const readYear = (form: YearForm, takenYears: number[]): { input: FinancialYearInput } | { problem: string } => {
  const year = Number(form.year);
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return { problem: 'Choose the financial year' };
  if (takenYears.includes(year)) return { problem: `${fyLabel(year)} is already on file. Edit that year instead.` };
  if (!form.basis) return { problem: 'Choose what the figures are based on' };
  const figures: Figures = {};
  for (const { key, kind, label } of FIGURES) {
    // Statements write 1,23,456 and show a loss in brackets.
    const typed = (form.figures[key] ?? '').replace(/[,\s₹]/g, '').replace(/−/g, '-').replace(/^\((.+)\)$/, '-$1');
    if (!typed) continue;
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(typed)) return { problem: `${label}: "${form.figures[key]!.trim()}" is not a number` };
    const n = Number(typed);
    if (n < 0 && kind !== 'signed') return { problem: `${label} cannot be below zero` };
    if (kind === 'count' && !Number.isInteger(n)) return { problem: `${label} must be a whole number` };
    if (kind === 'percent' && n > 1000) return { problem: `${label} is too large` };
    // Rounded to the rupee, which is what the server keeps.
    const value = isAmount(key) ? Number((n / 10 ** UNIT_POWER[form.unit]).toFixed(7)) : kind === 'percent' ? Number(n.toFixed(2)) : n;
    if (isAmount(key) && Math.abs(value) > 1e7) return { problem: `${label} is too large. Check the unit.` };
    if (kind === 'count' && value > 1e9) return { problem: `${label} is too large` };
    figures[key] = value === 0 ? 0 : value;
  }
  if (!Object.keys(figures).length) return { problem: 'Enter at least one figure' };
  return { input: { year, basis: form.basis, source: form.source.trim() || null, figures } };
};

/** Financial years to offer, newest first. India's year ends in March. */
export const yearChoices = (today: string): number[] => {
  const [y, m] = today.split('-').map(Number);
  const running = m > 3 ? y + 1 : y;
  return Array.from({ length: 16 }, (_, i) => running + 5 - i);
};
/** The latest finished year without figures, to start the form on. */
export const nextYear = (today: string, taken: number[]): number => {
  const finished = yearChoices(today).slice(6);
  return finished.find((y) => !taken.includes(y)) ?? finished[0];
};
