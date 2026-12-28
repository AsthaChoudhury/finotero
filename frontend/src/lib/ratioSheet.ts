import type { BusinessType, Family } from './businessTypes';
import { BASES, fyLabel, type FigureKey, type Figures, type Financials, type FinancialYearInput, type Format, type YearRow } from './financials';

type N = number | null;
export type Tone = 'ok' | 'warn' | 'bad';

/** Past `bad` is a concern, past `warn` needs watching. `high` means more is better. Percentages are fractions. */
interface Norm { bad: number; warn: number; high?: boolean; text: string }
const low = (bad: number, warn: number, text: string): Norm => ({ bad, warn, text });
const high = (bad: number, warn: number, text: string): Norm => ({ bad, warn, high: true, text });

/** Common bank rules of thumb, not any one lender's policy. */
const NORMS = {
  revG: high(0, 0.1, 'growing, 10% or more'), ebM: high(0.05, 0.08, '8% or more; varies by industry'), patM: high(0, 0.03, '3% or more'),
  tnw: high(0, 0, 'positive'), tol: low(4, 3, 'up to 3×, 4× at most'), de: low(3, 2, 'up to 2×'), dEb: low(5, 3.5, 'up to 3.5×'),
  icr: high(1.5, 2, '2× or more'), dscr: high(1.1, 1.25, '1.25× or more'), nwc: high(0, 0, 'positive'),
  cr: high(1, 1.33, '1.33× or more'), quick: high(0.7, 1, '1× or more'),
  dso: low(120, 90, 'up to 90 days'), dio: low(120, 90, 'up to 90 days; varies by industry'), ccc: low(150, 100, 'shorter is better'),
  room: high(0, 0, 'positive'), roa: high(0.01, 0.02, '2% or more'), roe: high(0.08, 0.12, '12% or more'), cof: low(0.14, 0.12, '9–12% if rated'),
  orderCover: high(1, 1.5, '2–4×'),
} satisfies Record<string, Norm>;
export type NormKey = keyof typeof NORMS;

const FAMILY_NORMS: Partial<Record<Family, Partial<Record<NormKey, Norm>>>> = {
  epc: { dso: low(180, 120, 'up to 120 days with retention'), de: low(2, 1.5, 'up to 1.5×'), cr: high(1, 1.25, '1.25× or more'), dio: low(120, 60, 'work in progress up to 60 days') },
  dealer: { dio: low(60, 45, '30–45 days'), dso: low(60, 30, 'up to 30 days'), ebM: high(0.02, 0.035, '3–6% is normal for dealers') },
  trading: { dio: low(90, 60, 'up to 60 days'), dso: low(90, 60, 'up to 60 days'), ebM: high(0.015, 0.03, '2–5% is normal for traders') },
  jewel: { dio: low(300, 200, '150–200 days of gold stock'), ebM: high(0.02, 0.04, '4–8%') },
  services: { dso: low(120, 75, 'up to 75 days'), ebM: high(0.08, 0.12, '12% or more') },
  mfg: { ebM: high(0.06, 0.1, '10% or more') },
  fmcg: { dio: low(90, 60, 'up to 60 days'), ebM: high(0.05, 0.09, '9% or more') },
  realty: { de: low(2.5, 1.5, 'up to 1.5× at company level'), cr: high(1, 1.2, '1.2× or more') },
  nbfc: { de: low(6, 4, 'up to 4×, 6× at most') },
};

export const norm = (key: NormKey, family: Family): Norm => FAMILY_NORMS[family]?.[key] ?? NORMS[key];
export const judge = (key: NormKey, v: N, family: Family): Tone | null => {
  if (v == null) return null;
  const { bad, warn, high: up } = norm(key, family);
  if (up) return v < bad ? 'bad' : v < warn ? 'warn' : 'ok';
  return v > bad ? 'bad' : v > warn ? 'warn' : 'ok';
};

// ---- the sheet ----

/** `missing`: why there is no value. `partial`: what a shown value was worked out without. */
export interface SheetCell { value: N; missing: string[]; partial: string[] }
export interface SheetRow { id: string; group: string; label: string; formula: string; format: Format; norm: string; cells: SheetCell[]; tone: Tone | null }
export interface RatioSheet {
  years: FinancialYearInput[];
  /** The column that is judged: the latest year that is not a projection. */
  at: number;
  rows: SheetRow[];
  /** Rows whose latest value is missing or incomplete. */
  incomplete: number;
}

const NAMES: Partial<Record<FigureKey, string>> = {
  revenue: 'turnover', cogs: 'cost of goods', purchases: 'purchases', pbt: 'PBT', financeCost: 'finance cost', depreciation: 'depreciation', pat: 'PAT',
  netWorth: 'net worth', ltDebt: 'long-term borrowings', stDebt: 'short-term borrowings', tradePayables: 'trade payables', otherCL: 'other current liabilities',
  otherNCL: 'other non-current liabilities', inventory: 'inventory', receivables: 'receivables', cash: 'cash', otherCA: 'other current assets', totalAssets: 'total assets',
  crar: 'CRAR', gnpa: 'gross NPA', orderBook: 'the order book', salesBooked: 'sales booked', collections: 'collections', costIncurred: 'cost incurred',
};

interface Year { f: Figures; r: YearRow; prev: { f: Figures; r: YearRow } | null; back3: N; stock: boolean }
interface Def {
  id: string; group: string; label: string; formula: string; format: Format; norm?: NormKey;
  value: (y: Year) => N;
  /** Figures it cannot do without. */
  needs: FigureKey[];
  /** What else is in the way when every needed figure is there. */
  why?: (y: Year) => string[];
  partial?: (y: Year) => (string | false)[];
  hideFor?: Family[];
}

const absent = (f: Figures, keys: FigureKey[]) => keys.filter((k) => f[k] == null).map((k) => NAMES[k] ?? k);
const assets = (y: Year) => absent(y.f, y.stock ? ['inventory', 'cash', 'otherCA'] : ['cash', 'otherCA']);
const liabilities = (y: Year) => absent(y.f, ['stDebt', 'tradePayables', 'otherCL']);
const current = (y: Year) => [...assets(y), ...liabilities(y)];
const debtParts = (y: Year) => absent(y.f, ['ltDebt', 'stDebt']);
const noBorrowings = (y: Year) => (y.r.debt == null ? ['borrowings'] : []);
const negativeWorth = (y: Year) => (y.r.nw != null && y.r.nw <= 0 ? ['positive net worth (it is not)'] : []);
const negativeProfit = (y: Year) => (y.r.opEbitda != null && y.r.opEbitda <= 0 ? ['positive operating EBITDA (it is not)'] : []);
const noEbitda = (y: Year) => (y.r.opEbitda == null ? absent(y.f, ['pbt', 'financeCost', 'depreciation']) : []);
const printed = (y: Year) => (y.r.ebitdaPrinted ? ['taken from the printed EBITDA'] : []);
const noLiabilities = (y: Year) => (y.r.cl == null ? ['current liabilities'] : []);
const stockBase = (y: Year) => (y.f.inventory != null && y.f.cogs == null ? ['on turnover, as cost of goods is not on file'] : []);
const payBase = (y: Year) => (y.f.purchases == null ? [y.f.cogs == null ? 'on turnover, as purchases are not on file' : 'on cost of goods, as purchases are not on file'] : []);

export const tangibleWorth = (f: Figures): N => (f.netWorth == null ? null : f.netWorth - (f.intangibles ?? 0));
const averageDebt = (y: Year): N => (y.r.debt == null ? null : y.prev?.r.debt == null ? y.r.debt : (y.r.debt + y.prev.r.debt) / 2);
export const costOfDebt = (fin: Financials): N => {
  if (!fin.latest) return null;
  const { row, year } = fin.latest;
  const before = fin.actual.find((p) => p.year.year === year.year - 1)?.row.debt;
  const debt = row.debt == null ? null : before == null ? row.debt : (row.debt + before) / 2;
  return debt && year.figures.financeCost != null ? year.figures.financeCost / debt : null;
};

const [SCALE, PROFIT, LEVERAGE, REPAY, LIQUID, CYCLE, BANK] = ['Scale and growth', 'Profitability', 'Leverage', 'Repayment capacity', 'Liquidity', 'Working capital cycle', 'Bank finance'];
const NO_CYCLE: Family[] = ['nbfc', 'realty'];
/** The turnover method is for small limits, so it is left out above this turnover, in crore. */
const NAYAK_TURNOVER = 100;

const DEFS: Def[] = [
  { id: 'revenue', group: SCALE, label: 'Turnover', formula: 'Revenue from operations', format: 'amt', value: (y) => y.r.revenue, needs: ['revenue'] },
  {
    id: 'revG', group: SCALE, label: 'Turnover growth', formula: 'Turnover ÷ the year before − 1', format: 'pct', norm: 'revG', value: (y) => y.r.revG, needs: ['revenue'],
    why: (y) => (y.prev?.f.revenue ? [] : ["the year before's turnover"]),
  },
  {
    id: 'cagr3', group: SCALE, label: '3-year growth a year', formula: '(Turnover ÷ turnover 3 years earlier)^⅓ − 1', format: 'pct', needs: ['revenue'],
    value: (y) => (y.back3 && y.r.revenue != null && y.r.revenue > 0 ? Math.cbrt(y.r.revenue / y.back3) - 1 : null), why: (y) => (y.back3 ? [] : ['turnover 3 years earlier']),
  },
  { id: 'purchases', group: SCALE, label: 'Purchases', formula: 'Goods and raw material bought', format: 'amt', value: (y) => y.f.purchases ?? null, needs: ['purchases'], hideFor: ['nbfc', 'realty', 'services', 'epc'] },

  { id: 'grossM', group: PROFIT, label: 'Gross margin', formula: '(Turnover − cost of goods) ÷ turnover', format: 'pct', value: (y) => y.r.grossM, needs: ['cogs', 'revenue'], hideFor: NO_CYCLE },
  {
    id: 'opEbitda', group: PROFIT, label: 'Operating EBITDA', formula: 'PBT + finance cost + depreciation − other income − exceptional items', format: 'amt', value: (y) => y.r.opEbitda,
    needs: [], why: noEbitda, partial: printed,
  },
  { id: 'ebM', group: PROFIT, label: 'Operating EBITDA margin', formula: 'Operating EBITDA ÷ turnover', format: 'pct', norm: 'ebM', value: (y) => y.r.ebM, needs: ['revenue'], why: noEbitda, partial: printed },
  { id: 'pat', group: PROFIT, label: 'PAT', formula: 'Profit after tax', format: 'amt', value: (y) => y.r.pat, needs: ['pat'] },
  { id: 'patM', group: PROFIT, label: 'PAT margin', formula: 'PAT ÷ turnover', format: 'pct', norm: 'patM', value: (y) => y.r.patM, needs: ['pat', 'revenue'] },
  { id: 'cashProfit', group: PROFIT, label: 'Cash profit', formula: 'PAT + depreciation', format: 'amt', value: (y) => y.r.cashProfit, needs: ['pat', 'depreciation'] },

  {
    id: 'tnw', group: LEVERAGE, label: 'Tangible net worth', formula: 'Net worth − intangibles', format: 'amt', norm: 'tnw', value: (y) => tangibleWorth(y.f), needs: ['netWorth'],
    partial: (y) => [y.f.intangibles == null && 'intangibles are not on file, so none are taken off'],
  },
  {
    id: 'tol', group: LEVERAGE, label: 'TOL / TNW', formula: 'All outside liabilities ÷ net worth as reported', format: 'x', norm: 'tol', value: (y) => y.r.tol, needs: ['netWorth'],
    why: (y) => (negativeWorth(y).length ? negativeWorth(y) : ['total assets, or the liabilities']),
    partial: (y) => (y.f.totalAssets == null ? absent(y.f, ['ltDebt', 'stDebt', 'tradePayables', 'otherCL', 'otherNCL']).map((n) => `without ${n}`) : []),
  },
  {
    id: 'de', group: LEVERAGE, label: 'Debt / equity', formula: 'All borrowings ÷ net worth', format: 'x', norm: 'de', value: (y) => y.r.de, needs: ['netWorth'],
    why: (y) => [...noBorrowings(y), ...negativeWorth(y)], partial: (y) => debtParts(y).map((n) => `without ${n}`),
  },
  {
    id: 'dEb', group: LEVERAGE, label: 'Debt / operating EBITDA', formula: 'All borrowings ÷ operating EBITDA', format: 'x', norm: 'dEb', value: (y) => y.r.dEb, needs: [], hideFor: ['nbfc'],
    why: (y) => [...noBorrowings(y), ...noEbitda(y), ...negativeProfit(y)], partial: (y) => [...debtParts(y).map((n) => `without ${n}`), ...printed(y)],
  },

  {
    id: 'icr', group: REPAY, label: 'Interest cover', formula: 'Operating EBITDA ÷ finance cost', format: 'x', norm: 'icr', value: (y) => y.r.icr, needs: ['financeCost'],
    why: (y) => (y.f.financeCost === 0 ? ['a finance cost (it is nil)'] : noEbitda(y)), partial: printed,
  },
  {
    id: 'dscr', group: REPAY, label: 'DSCR', formula: '(PAT + depreciation + finance cost) ÷ (finance cost + principal due)', format: 'x', norm: 'dscr', value: (y) => y.r.dscr,
    needs: ['pat', 'depreciation', 'financeCost'], why: () => ['current maturities of long-term debt, or EMIs in the debt schedule'],
    partial: (y) => [y.r.dscrHow === 'emi' && 'principal taken as 12 × the EMIs, which already hold interest, so it reads low'],
  },
  {
    id: 'nwc', group: REPAY, label: 'Net working capital', formula: 'Current assets − current liabilities', format: 'amt', norm: 'nwc', hideFor: ['nbfc'],
    value: (y) => (y.r.ca == null || y.r.cl == null ? null : y.r.ca - y.r.cl), needs: ['receivables'], why: noLiabilities, partial: (y) => current(y).map((n) => `without ${n}`),
  },

  {
    id: 'cr', group: LIQUID, label: 'Current ratio', formula: 'Current assets ÷ current liabilities', format: 'x', norm: 'cr', value: (y) => y.r.cr, needs: ['receivables'], hideFor: ['nbfc'],
    why: noLiabilities, partial: (y) => current(y).map((n) => `without ${n}`),
  },
  {
    id: 'quick', group: LIQUID, label: 'Quick ratio', formula: '(Current assets − inventory) ÷ current liabilities', format: 'x', norm: 'quick', hideFor: NO_CYCLE,
    value: (y) => (y.r.ca == null || !y.r.cl ? null : (y.r.ca - (y.f.inventory ?? 0)) / y.r.cl), needs: ['receivables'], why: noLiabilities,
    partial: (y) => [...absent(y.f, ['cash', 'otherCA']), ...liabilities(y)].map((n) => `without ${n}`),
  },

  { id: 'dso', group: CYCLE, label: 'Debtor days', formula: 'Receivables ÷ turnover × 365', format: 'd', norm: 'dso', value: (y) => y.r.dso, needs: ['receivables', 'revenue'], hideFor: ['nbfc'] },
  { id: 'dio', group: CYCLE, label: 'Inventory days', formula: 'Inventory ÷ cost of goods × 365', format: 'd', norm: 'dio', value: (y) => y.r.dio, needs: ['inventory'], partial: stockBase, hideFor: ['nbfc', 'realty', 'services'] },
  { id: 'dpo', group: CYCLE, label: 'Creditor days', formula: 'Trade payables ÷ purchases × 365', format: 'd', value: (y) => y.r.dpo, needs: ['tradePayables'], partial: payBase, hideFor: NO_CYCLE },
  {
    id: 'ccc', group: CYCLE, label: 'Cash cycle', formula: 'Debtor days + inventory days − creditor days', format: 'd', norm: 'ccc', value: (y) => y.r.ccc, needs: ['receivables', 'revenue', 'tradePayables'], hideFor: NO_CYCLE,
    partial: (y) => [y.stock && y.f.inventory == null && 'without inventory', ...stockBase(y), ...payBase(y)],
  },

  {
    id: 'mpbf', group: BANK, label: 'Permitted bank finance, Tandon II', formula: '75% of current assets − current liabilities other than bank borrowings', format: 'amt', value: (y) => y.r.drawingPower, needs: ['receivables'],
    why: () => ['trade payables or other current liabilities'], partial: (y) => [...assets(y), ...absent(y.f, ['tradePayables', 'otherCL'])].map((n) => `without ${n}`), hideFor: NO_CYCLE,
  },
  {
    id: 'stockPower', group: BANK, label: 'Drawing power, indicative', formula: '75% of (inventory − trade payables) + 75% of receivables, taking all debtors as under 90 days', format: 'amt', needs: ['receivables'],
    value: (y) => (y.f.receivables == null ? null : Math.max(0, 0.75 * ((y.f.inventory ?? 0) - (y.f.tradePayables ?? 0))) + 0.75 * y.f.receivables),
    partial: (y) => absent(y.f, y.stock ? ['inventory', 'tradePayables'] : ['tradePayables']).map((n) => `without ${n}`), hideFor: NO_CYCLE,
  },
  { id: 'nayak', group: BANK, label: 'Turnover method', formula: '20% of turnover (Nayak), for limits up to ₹5 Cr', format: 'amt', value: (y) => (y.r.revenue == null ? null : 0.2 * y.r.revenue), needs: ['revenue'], hideFor: NO_CYCLE },
];

const LENDER: Def[] = [
  {
    id: 'room', group: 'Lender balance sheet', label: 'Borrowing room at 4×', formula: '4 × net worth − borrowings', format: 'amt', norm: 'room', needs: ['netWorth'],
    value: (y) => (y.r.nw == null || y.r.debt == null ? null : 4 * y.r.nw - y.r.debt), why: noBorrowings, partial: (y) => debtParts(y).map((n) => `without ${n}`),
  },
  { id: 'roa', group: 'Lender balance sheet', label: 'Return on assets', formula: 'PAT ÷ total assets', format: 'pct', norm: 'roa', value: (y) => y.r.roa, needs: ['pat', 'totalAssets'] },
  { id: 'roe', group: 'Lender balance sheet', label: 'Return on equity', formula: 'PAT ÷ net worth', format: 'pct', norm: 'roe', value: (y) => y.r.roe, needs: ['pat', 'netWorth'], why: negativeWorth },
  {
    id: 'cof', group: 'Lender balance sheet', label: 'Cost of funds', formula: 'Finance cost ÷ average borrowings', format: 'pct', norm: 'cof', needs: ['financeCost'], why: noBorrowings,
    value: (y) => { const d = averageDebt(y); return d && y.f.financeCost != null ? y.f.financeCost / d : null; },
    partial: (y) => [y.prev?.r.debt == null && "on the year-end figure, as the year before's borrowings are not on file"],
  },
  { id: 'crar', group: 'Lender balance sheet', label: 'CRAR', formula: 'Capital adequacy, as disclosed', format: 'pctv', value: (y) => y.f.crar ?? null, needs: ['crar'] },
  { id: 'gnpa', group: 'Lender balance sheet', label: 'Gross NPA', formula: 'As disclosed', format: 'pctv', value: (y) => y.f.gnpa ?? null, needs: ['gnpa'] },
];
const ORDERS: Def[] = [
  { id: 'orderCover', group: 'Order book', label: 'Order book ÷ turnover', formula: 'Unexecuted orders ÷ turnover', format: 'x', norm: 'orderCover', value: (y) => y.r.orderCover, needs: ['orderBook', 'revenue'] },
];
const PROJECT: Def[] = (['salesBooked', 'collections', 'costIncurred'] as const).map((k) => ({
  id: k, group: 'Project', label: { salesBooked: 'Sales booked', collections: 'Collections received', costIncurred: 'Cost incurred to date' }[k],
  formula: 'From the project report', format: 'amt', value: (y) => y.f[k] ?? null, needs: [k],
}));

/** Every ratio a lender reads for this kind of borrower, with what each one still needs. Null without an actual year. */
export const ratioSheet = (fin: Financials, type: BusinessType): RatioSheet | null => {
  if (!fin.latest) return null;
  const { family } = type;
  const isActual = (y: FinancialYearInput) => y.basis !== 'PROJECTED';
  // The latest actual year and up to three before it, and any projections after it.
  const latest = fin.latest.year.year;
  const shown = fin.years.flatMap((y, i) => (y.year > latest - 4 ? [i] : []));
  const years = shown.map((i) => fin.years[i]);
  const at = years.findIndex((y) => y.year === latest);
  const columns = shown.map((i): Year => {
    const y = fin.years[i];
    const before = fin.years.findIndex((p) => p.year === y.year - 1 && (isActual(p) || !isActual(y)));
    return {
      f: y.figures, r: fin.rows[i], stock: family !== 'services',
      prev: before < 0 ? null : { f: fin.years[before].figures, r: fin.rows[before] },
      back3: fin.years.find((p) => p.year === y.year - 3 && isActual(p))?.figures.revenue ?? null,
    };
  });
  const small = (fin.latest.row.revenue ?? 0) <= NAYAK_TURNOVER;
  const defs = [...DEFS, ...(family === 'nbfc' ? LENDER : family === 'epc' ? ORDERS : family === 'realty' ? PROJECT : [])]
    .filter((d) => !d.hideFor?.includes(family) && (d.id !== 'nayak' || small));
  const rows = defs.map((d): SheetRow => {
    const cells = columns.map((y): SheetCell => {
      const value = d.value(y);
      if (value != null) return { value, missing: [], partial: (d.partial?.(y) ?? []).filter((p) => p !== false) };
      const missing = absent(y.f, d.needs);
      const why = missing.length ? missing : d.why?.(y) ?? [];
      return { value, missing: why.length ? why : ['a figure that is not on file'], partial: [] };
    });
    return {
      id: d.id, group: d.group, label: d.label, formula: d.formula, format: d.format, cells,
      norm: d.norm ? norm(d.norm, family).text : '', tone: d.norm ? judge(d.norm, cells[at].value, family) : null,
    };
  });
  return { years, at, rows, incomplete: rows.filter(({ cells }) => cells[at].value == null || cells[at].partial.length).length };
};

export const yearHead = (y: FinancialYearInput) => [fyLabel(y.year), BASES[y.basis][1]] as const;
