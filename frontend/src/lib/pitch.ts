import { fyLabel, type Financials } from './financials';
import type { ApiApplication, ApiCompanyFacility, ApiDeal, ApiProduct } from './queries';

// ---- what is saved. Limits are the same as Highlights.java and Ask.java ----

export interface Pick { key: string; top: boolean }
export interface Fact { text: string; big: string | null }
export interface OtherFact extends Fact { id: string; label: string | null }
export interface PitchSection { title: string; lines: string }
export interface PitchContact { name: string; phone: string | null; email: string | null }
export interface Highlights {
  /** In order. Null until someone chooses. */
  picks: Pick[] | null;
  /** Figures that were on offer at the last save. */
  seen: string[];
  facts: Partial<Record<FactKey, Fact>>;
  others: OtherFact[]; sections: PitchSection[]; contacts: PitchContact[];
  version: number;
}
export interface Ask {
  dealId: string;
  /** Null for the deal's own ask. */
  applicationId: string | null;
  amount: number | null; upTo: boolean;
  product: string | null; tenor: string | null; purpose: string | null; security: string | null;
}
export interface Pitch { highlights: Highlights; asks: Ask[] }

export const MAX_TOP = 4;
export const MAX_OTHERS = 20;
export const MAX_SECTIONS = 20;
export const MAX_CONTACTS = 3;
export const FACT_MAX = { text: 240, big: 24, label: 60 };

/** Things only the team or the customer can tell us. */
export const FACTS = [
  ['equity', 'Capital infused / equity raised', 'e.g. ₹12 Cr from investors, Mar 2025', '₹12 Cr'],
  ['target', "This year's target", 'e.g. ₹60 Cr revenue in FY27', '₹60 Cr'],
  ['promoters', 'Promoters', 'e.g. founders with 20 years in snacks', ''],
  ['customers', 'Key customers', 'e.g. three national retail chains', ''],
  ['concentration', 'Order concentration', 'e.g. top customer 35% of sales', '35%'],
  ['orderbook', 'Order book', 'e.g. ₹40 Cr unexecuted, Oct 2026', '₹40 Cr'],
  ['scale', 'Scale / capacity', 'e.g. 100 t a month, 3 warehouses', ''],
] as const;
export type FactKey = (typeof FACTS)[number][0];
export const isFactKey = (key: string): key is FactKey => FACTS.some(([k]) => k === key);

// ---- amounts, always in crore ----

const digits = (a: number) => (a >= 100 ? 0 : a >= 10 ? 1 : a >= 0.1 || a === 0 ? 2 : 4);
/** 1,234 · 12.3 · 1.23 · 0.0123, with a minus sign when negative. */
export const croreText = (v: number): string => {
  const a = Math.abs(v);
  const text = a.toLocaleString('en-IN', { maximumFractionDigits: digits(a) });
  return v < 0 && text !== '0' ? `−${text}` : text;
};
const rupees = (v: number) => croreText(v).replace(/^(−?)/, '$1₹');
const inCrore = (v: number) => `${rupees(v)} Cr`;
const percent = (fraction: number) => `${(Math.round(fraction * 1000) / 10).toLocaleString('en-IN')}%`.replace('-', '−');
const whole = (fraction: number) => `${Math.round(fraction * 100)}%`.replace('-', '−');
const signed = (fraction: number) => (fraction >= 0 ? `+${whole(fraction)}` : whole(fraction));
const times = (v: number) => `${v.toFixed(2)}×`;

// ---- what can go on the one-pager ----

export type ItemGroup = 'grow' | 'profit' | 'balance' | 'know';
export const GROUPS: readonly (readonly [ItemGroup, string])[] = [
  ['grow', 'Growth'], ['profit', 'Profit'], ['balance', 'Balance sheet and debt'], ['know', 'What you know: type it in'],
];
export interface PitchItem {
  key: string; group: ItemGroup; label: string;
  /** The large figure. Empty when it has none, and then it cannot go on top. */
  big: string; unit: string;
  /** Under the large figure. */
  sub: string;
  /** On its own, as a key highlight. */
  line: string;
  /** Where it comes from. Empty when typed in by us. */
  source: string;
}

/** Every highlight the figures on file support. Projections are never used, and nothing is estimated. */
export const figureItems = (fin: Financials | undefined, loans: ApiCompanyFacility[]): PitchItem[] => {
  const out: PitchItem[] = [];
  const add = (group: ItemGroup, key: string, label: string, big: string, unit: string, sub: string, line: string, source: string) =>
    out.push({ key, group, label, big, unit, sub, line, source });

  if (fin?.latest) {
    const { row: r, year } = fin.latest;
    const fy = fyLabel(year.year);
    const src = `${fy} figures`;
    const before = fin.actual.find((a) => a.year.year === year.year - 1);
    const was = before?.row;
    const wasFy = before ? fyLabel(before.year.year) : '';
    const money = (group: ItemGroup, key: string, label: string, v: number, sub: string, line: string) => add(group, key, label, rupees(v), 'Cr', sub, line, src);
    const ratio = (key: string, label: string, v: number | null, how: string) => {
      if (v != null) add('balance', key, label, times(v), '', `${how}, ${fy}`, `${label} of ${times(v)} in ${fy} (${how})`, src);
    };

    if (r.revenue != null) {
      const growth = r.revG == null || was?.revenue == null ? '' : ` (${signed(r.revG)} over ${inCrore(was.revenue)} in ${wasFy})`;
      money('grow', 'rev', 'Revenue', r.revenue, `${fy} revenue${r.revG == null ? '' : `, ${signed(r.revG)} on ${wasFy}`}`, `${fy} revenue of ${inCrore(r.revenue)}${growth}`);
    }
    if (r.revG != null) add('grow', 'growth', 'Year-on-year growth', signed(r.revG), '', `revenue, ${fy} over ${wasFy}`, `Revenue ${r.revG >= 0 ? 'grew' : 'fell'} ${whole(Math.abs(r.revG))} in ${fy} over ${wasFy}`, src);
    const first = fin.actual.find((a) => (a.row.revenue ?? 0) > 0);
    const span = first ? year.year - first.year.year : 0;
    if (first && span >= 2 && (r.revenue ?? 0) > 0) {
      const cagr = (r.revenue! / first.row.revenue!) ** (1 / span) - 1;
      const range = `${fyLabel(first.year.year)}–${fy}`;
      add('grow', 'cagr', 'Revenue CAGR', whole(cagr), '', `a year over ${span} years (${range})`, `Revenue ${cagr >= 0 ? 'grew' : 'fell'} ${whole(Math.abs(cagr))} a year over ${span} years (${range})`, src);
    }

    if (r.pat != null) {
      const share = r.patM == null ? '' : `${percent(r.patM)} of revenue`;
      money('profit', 'pat', 'Profit after tax', r.pat, [`${fy} PAT`, share].filter(Boolean).join(', '),
        `${fy} PAT of ${inCrore(r.pat)}${share && ` (${share})`}${was?.pat == null ? '' : `, against ${inCrore(was.pat)} in ${wasFy}`}`);
      if (was?.pat != null && was.pat > 0 && r.pat > 0) {
        const g = r.pat / was.pat - 1;
        add('profit', 'patg', 'PAT growth', signed(g), '', `${fy} over ${wasFy}`, `PAT ${g >= 0 ? 'grew' : 'fell'} ${whole(Math.abs(g))} in ${fy}, from ${inCrore(was.pat)} to ${inCrore(r.pat)}`, src);
      }
    }
    if (r.opEbitda != null) {
      const margin = r.ebM == null ? '' : `${percent(r.ebM)} margin`;
      money('profit', 'ebitda', 'Operating EBITDA', r.opEbitda, [fy, margin].filter(Boolean).join(', '), `${fy} operating EBITDA of ${inCrore(r.opEbitda)}${margin && ` (${margin})`}`);
    }
    const profits = fin.actual.map((a) => a.row.pat);
    if (profits.length >= 2 && profits.every((p) => p != null && p > 0)) {
      add('profit', 'profitable', 'Profitable every year', `${profits.length}/${profits.length}`, 'yrs', 'profit in each year on file',
        `Profitable in all ${profits.length} years on file (${fyLabel(fin.actual[0].year.year)}–${fyLabel(fin.actual.at(-1)!.year.year)})`, 'yearly figures');
    }
    if (r.roe != null) add('profit', 'roe', 'Return on equity', percent(r.roe), '', `PAT ÷ net worth, ${fy}`, `Return on equity of ${percent(r.roe)} in ${fy}`, src);

    const oldest = fin.actual[0];
    if (r.nw != null) {
      const from = oldest.row.nw != null && oldest.year.year < year.year ? `${inCrore(oldest.row.nw)} in ${fyLabel(oldest.year.year)}` : '';
      money('balance', 'nw', 'Net worth', r.nw, `${fy}${from && `, from ${from}`}`, `Net worth of ${inCrore(r.nw)} in ${fy}${from && `, from ${from}`}`);
    }
    const [capBefore, capNow] = [oldest.year.figures.shareCapital, year.figures.shareCapital];
    if (capBefore != null && capNow != null && capNow > capBefore) {
      const line = `from ${inCrore(capBefore)} in ${fyLabel(oldest.year.year)} to ${inCrore(capNow)} in ${fy}`;
      money('balance', 'capinf', 'Share capital increase', capNow - capBefore, line, `Share capital rose ${line}`);
    }
    if (r.debt != null) money('balance', 'debt', 'Total debt', r.debt, `borrowings, ${fy}`, `Total debt of ${inCrore(r.debt)} in ${fy}`);
    ratio('lev', 'Debt / equity', r.de, 'total debt ÷ net worth');
    ratio('deb', 'Debt / EBITDA', r.dEb, 'total debt ÷ operating EBITDA');
    ratio('icr', 'Interest cover', r.icr, 'operating EBITDA ÷ finance cost');
    ratio('cr', 'Current ratio', r.cr, 'current assets ÷ current liabilities');
    if (r.cash != null) money('balance', 'cash', 'Cash and bank', r.cash, `at the end of ${fy}`, `Cash and bank of ${inCrore(r.cash)} at the end of ${fy}`);
    const days = ([['debtors', r.dso], ['inventory', r.dio], ['creditors', r.dpo]] as const).flatMap(([n, d]) => (d == null ? [] : [`${n} ${Math.round(d)}d`]));
    if (days.length) add('balance', 'wcd', 'Working-capital days', '', '', `${days.join(' · ')}, ${fy}`, `Working-capital days in ${fy}: ${days.join(', ')}`, src);
  }

  const sum = (k: 'sanctioned' | 'outstanding') => loans.reduce((s, f) => s + (f[k] ?? 0), 0);
  const [limits, owed] = [sum('sanctioned'), sum('outstanding')];
  if (limits || owed) {
    const lenders = new Set(loans.map((f) => f.lender.trim().toLowerCase())).size;
    const across = `across ${lenders} lender${lenders === 1 ? '' : 's'}`;
    add('balance', 'banking', 'Existing banking', rupees(limits || owed), 'Cr', `${limits ? 'sanctioned' : 'outstanding'} ${across}`,
      `Existing loans: ${[limits && `${inCrore(limits)} sanctioned`, owed && `${inCrore(owed)} outstanding`].filter(Boolean).join(', ')} ${across}`, 'debt schedule');
  }
  return out;
};

const factItem = (key: string, label: string, f: Fact): PitchItem =>
  ({ key, group: 'know', label, big: f.big ?? '', unit: '', sub: f.text, line: `${label}: ${f.text}`, source: '' });

/** Figures first, then what was typed in. Facts nobody has typed are left out. */
export const allItems = (figures: PitchItem[], h: Highlights): PitchItem[] => [
  ...figures,
  ...FACTS.flatMap(([key, label]) => { const f = h.facts[key]; return f ? [factItem(key, label, f)] : []; }),
  ...h.others.map((o) => (o.label ? factItem(o.id, o.label, o) : { ...factItem(o.id, 'Other', o), line: o.text })),
];

export interface Chosen {
  /** Up to four, shown as large figures. */
  tiles: PitchItem[];
  points: PitchItem[];
  /** False while nobody has chosen and the main figures stand in. */
  mine: boolean;
  /** Figures that came on file after the last choice and were added by themselves. */
  fresh: number;
}

const FIRST_TILES = ['rev', 'pat', 'nw', 'growth', 'ebitda', 'banking', 'cagr'];
const FIRST_POINTS = ['growth', 'profitable', 'ebitda', 'banking', 'cagr', 'patg'];

const freshItems = (items: PitchItem[], h: Highlights) =>
  items.filter((x) => x.source && !h.seen.includes(x.key) && !h.picks?.some((p) => p.key === x.key));

export const chosen = (items: PitchItem[], h: Highlights): Chosen => {
  const find = (keys: string[]) => keys.flatMap((k) => items.find((x) => x.key === k) ?? []);
  if (!h.picks) {
    const tiles = find(FIRST_TILES).slice(0, MAX_TOP);
    return { tiles, points: find(FIRST_POINTS).filter((x) => !tiles.includes(x)).slice(0, 5), mine: false, fresh: 0 };
  }
  const picked = find(h.picks.map((p) => p.key));
  const top = new Set(h.picks.filter((p) => p.top).map((p) => p.key));
  const tiles = picked.filter((x) => top.has(x.key) && x.big).slice(0, MAX_TOP);
  const fresh = freshItems(items, h);
  return { tiles, points: [...picked.filter((x) => !tiles.includes(x)), ...fresh], mine: true, fresh: fresh.length };
};

// ---- changing the choice. Each returns the whole record to save ----

/** Makes what is shown now the saved choice, so a first change drops nothing that was on the page. */
const settle = (items: PitchItem[], h: Highlights): Highlights & { picks: Pick[] } => {
  const now = chosen(items, h);
  const picks = h.picks
    ? [...h.picks, ...freshItems(items, h).map((x) => ({ key: x.key, top: false }))]
    : [...now.tiles.map((x) => ({ key: x.key, top: true })), ...now.points.map((x) => ({ key: x.key, top: false }))];
  return { ...h, picks, seen: [...new Set([...h.seen, ...items.filter((x) => x.source).map((x) => x.key)])] };
};

export const toggleItem = (items: PitchItem[], h: Highlights, key: string): Highlights => {
  const s = settle(items, h);
  return { ...s, picks: s.picks.some((p) => p.key === key) ? s.picks.filter((p) => p.key !== key) : [...s.picks, { key, top: false }] };
};

/** Null when four others are already on top. */
export const toggleTop = (items: PitchItem[], h: Highlights, key: string): Highlights | null => {
  const s = settle(items, h);
  const tops = chosen(items, h).tiles;
  if (tops.some((x) => x.key === key)) return { ...s, picks: s.picks.map((p) => (p.key === key ? { ...p, top: false } : p)) };
  if (tops.length >= MAX_TOP) return null;
  return { ...s, picks: [...s.picks.filter((p) => p.key !== key), { key, top: true }] };
};

export interface FactForm { label: string; text: string; big: string }

/** Saves a typed fact and selects it. An unknown key is a new "anything else". */
export const saveFact = (items: PitchItem[], h: Highlights, key: string, form: FactForm): Highlights => {
  const s = settle(items, h);
  const fact: Fact = { text: form.text.trim(), big: form.big.trim() || null };
  const isNew = !items.some((x) => x.key === key);
  const other = { id: key, label: form.label.trim() || null, ...fact };
  const picks = isNew ? [...s.picks.filter((p) => p.key !== key), { key, top: false }] : s.picks.map((p) => (p.key === key && !fact.big ? { ...p, top: false } : p));
  if (isFactKey(key)) return { ...s, picks, facts: { ...s.facts, [key]: fact } };
  return { ...s, picks, others: isNew ? [...s.others, other] : s.others.map((o) => (o.id === key ? other : o)) };
};

export const clearFact = (items: PitchItem[], h: Highlights, key: string): Highlights => {
  const s = settle(items, h);
  const { [key as FactKey]: _gone, ...facts } = s.facts;
  return { ...s, facts, others: s.others.filter((o) => o.id !== key), picks: s.picks.filter((p) => p.key !== key) };
};

/** Drops empty sections. A half-filled one is a problem to show. */
export const readSections = (rows: PitchSection[]): { sections: PitchSection[] } | { problem: string } => {
  const sections = rows.map((r) => ({ title: r.title.trim(), lines: r.lines.trim() })).filter((r) => r.title || r.lines);
  if (sections.some((r) => !r.title)) return { problem: 'Give every section a heading' };
  if (sections.some((r) => !r.lines)) return { problem: 'Write at least one line under every heading' };
  return { sections };
};

// ---- the ask ----

export interface AskForm { amount: string; upTo: boolean; product: string; tenor: string; purpose: string; security: string }

type AskDeal = Only<ApiDeal, 'id' | 'amountRequested' | 'productId'>;
type AskFile = Only<ApiApplication, 'id' | 'dealId' | 'loggedAmount' | 'productName'>;
type Only<T, K extends keyof T> = { [P in K]: T[P] };

/** The amount and product on file for the deal, or for the lender file when it has its own. */
const onFile = (deal: AskDeal, file: AskFile | undefined, products: Only<ApiProduct, 'id' | 'name'>[]) => ({
  amount: file?.loggedAmount || deal.amountRequested || null,
  product: file?.productName || products.find((p) => p.id === deal.productId)?.name || '',
});

/** What is saved for this lender; else the deal's ask with the file's own amount and product; else what is on file. */
export const askForm = (asks: Ask[], deal: AskDeal, file: AskFile | undefined, products: Only<ApiProduct, 'id' | 'name'>[]): AskForm => {
  const find = (applicationId: string | null) => asks.find((a) => a.dealId === deal.id && a.applicationId === applicationId);
  const own = file && find(file.id);
  const saved = own ?? find(null);
  const known = onFile(deal, file, products);
  // The deal's own ask stands in for a file without one, except for what the file itself says.
  const amount = saved && (own || !file?.loggedAmount) ? saved.amount : known.amount;
  const product = saved && (own || !file?.productName) ? saved.product : known.product;
  return {
    amount: String(amount ?? ''), upTo: saved?.upTo ?? true, product: product ?? '',
    tenor: saved?.tenor ?? '', purpose: saved?.purpose ?? '', security: saved?.security ?? '',
  };
};

/** Set when the amount on the page differs from the one on the deal or file. */
export const amountOnFile = (form: AskForm, deal: AskDeal, file: AskFile | undefined): number | null => {
  const { amount } = onFile(deal, file, []);
  return amount != null && readAmount(form.amount) !== amount ? amount : null;
};

/** Crore, from "8", "₹7.5 Cr" or "80 lakh". Null when empty, undefined when it is not an amount. */
export const readAmount = (typed: string): number | null | undefined => {
  const t = typed.replace(/[₹,\s]/g, '').toLowerCase();
  if (!t) return null;
  const m = /^(\d+\.?\d*|\.\d+)(cr|crore|crores|l|lac|lacs|lakh|lakhs)?$/.exec(t);
  if (!m) return undefined;
  const v = Number((Number(m[1]) / (m[2]?.startsWith('l') ? 100 : 1)).toFixed(4));
  return v > 0 && v < 1e10 ? v : undefined;
};

export const readAsk = (form: AskForm, dealId: string, applicationId: string | null): { ask: Ask } | { problem: string } => {
  const amount = readAmount(form.amount);
  if (amount === undefined) return { problem: 'The amount must be a number in crore, such as 7.5' };
  const text = (v: string) => v.trim() || null;
  return {
    ask: {
      dealId, applicationId, amount, upTo: form.upTo,
      product: text(form.product), tenor: text(form.tenor), purpose: text(form.purpose), security: text(form.security),
    },
  };
};

/** "Up to ₹8 Cr · WCDL · 36 months · working capital". */
export const askLine = (ask: Ask): string => [
  ask.amount != null && `${ask.upTo ? 'Up to ' : ''}${inCrore(ask.amount)}`,
  ask.product, ask.tenor && (/^\d+$/.test(ask.tenor) ? `${ask.tenor} months` : ask.tenor), ask.purpose,
].filter(Boolean).join(' · ');
