import type { EntityType } from '../types/company';
import { businessType, type Family } from './businessTypes';
import { fyLabel, type Financials } from './financials';
import {
  entityLabels, familyLabel, fullDate, isStale, RATINGS, reasonLabel, rupees, show, TEXT_RULES, type Criteria, type LenderPolicy,
} from './lenderPolicy';

type N = number | null;

/** Weights and cut-offs are the design's defaults. */
const SCORE = { start: 52, pass: 5, near: -6, fail: -22, knockout: -60, unknown: -3, stale: -5 };
const BANDS = [[70, 'Strong'], [50, 'Possible'], [30, 'Stretch']] as const;
/** A miss within this share of the limit is worth asking about. */
const NEAR = 0.1;
/** A lender that said no to this customer is held back for this long. */
export const DECLINE_MONTHS = 12;

// ---- the customer, as the checks read it ----

export interface Facts {
  fin: Financials | undefined;
  family: Family;
  entityType: EntityType;
  establishedYear: N;
  creditRating: string | null;
  /** Crore. */
  ask: N;
  /** Products being asked for. Empty when none is on file. */
  productIds: string[];
  productName: (id: string) => string;
  /** Monthly EMIs in the debt schedule. */
  emi: N;
  /** YYYY-MM-DD. */
  today: string;
}

export interface MatchCheck {
  key: string; label: string; status: 'pass' | 'near' | 'fail' | 'unknown';
  /** Rules the lender out on its own. */
  knockout?: boolean;
  /** What the customer has; null when it is not on file. */
  customer: string | null;
  rule: string;
  /** What would close the gap. */
  fix?: string;
  /** Takes a year or more, so it is left out of the gap plan. */
  slow?: boolean;
}

const isTrader = (f: Family) => f === 'trading' || f === 'dealer';
const names = (ids: string[], name: Facts['productName']) => ids.map(name).filter(Boolean).join(', ');

export const checkPolicy = (policy: Pick<LenderPolicy, 'kind' | 'productIds' | 'criteria'>, facts: Facts): MatchCheck[] => {
  const c = policy.criteria;
  const { fin, family, ask } = facts;
  const row = fin?.latest?.row;
  const latestYear = fin?.latest?.year;
  const figures = latestYear?.figures ?? {};
  const fy = latestYear ? ` (${fyLabel(latestYear.year)})` : '';
  const out: MatchCheck[] = [];

  /** `broken` is said instead of a ratio that has no meaning, such as debt / equity on a negative net worth. */
  const limit = (
    key: string, label: string, unit: Parameters<typeof show>[1], value: N, side: 'min' | 'max', bound: number | undefined,
    o: { fix?: string; slow?: boolean; broken?: string | false; note?: string } = {},
  ) => {
    if (bound == null) return;
    const rule = `${side === 'min' ? 'at least' : 'at most'} ${show(bound, unit)}`;
    if (o.broken) { out.push({ key, label, status: 'fail', customer: o.broken, rule, fix: o.fix, slow: o.slow }); return; }
    if (value == null) { out.push({ key, label, status: 'unknown', customer: null, rule }); return; }
    const ok = side === 'min' ? value >= bound : value <= bound;
    const near = side === 'min' ? value >= bound * (1 - NEAR) : value <= bound * (1 + NEAR);
    out.push({
      key, label, status: ok ? 'pass' : near ? 'near' : 'fail', customer: `${show(value, unit)}${o.note ?? ''}`, rule,
      ...(ok ? {} : { fix: o.fix, slow: o.slow }),
    });
  };

  // The ask
  if (policy.productIds.length) {
    const rule = names(policy.productIds, facts.productName) || 'other products';
    if (!facts.productIds.length) out.push({ key: 'product', label: 'Product', status: 'unknown', customer: null, rule });
    else {
      const hit = facts.productIds.some((p) => policy.productIds.includes(p));
      out.push({
        key: 'product', label: 'Product', status: hit ? 'pass' : 'fail', knockout: !hit, customer: names(facts.productIds, facts.productName), rule,
        ...(hit ? {} : { fix: 'A different product would have to be asked for.', slow: true }),
      });
    }
  }
  if (c.ticketMin != null || c.ticketMax != null) {
    const rule = c.ticketMin == null ? `up to ${rupees(c.ticketMax!)}` : c.ticketMax == null ? `from ${rupees(c.ticketMin)}` : `${rupees(c.ticketMin)} to ${rupees(c.ticketMax)}`;
    const small = ask != null && c.ticketMin != null && ask < c.ticketMin;
    const large = ask != null && c.ticketMax != null && ask > c.ticketMax;
    out.push({
      key: 'ticket', label: 'Ticket size', rule, customer: ask == null ? null : rupees(ask),
      status: ask == null ? 'unknown' : small || large ? 'fail' : 'pass', knockout: small,
      ...(small ? { fix: 'The ask is under the smallest ticket.', slow: true } : large ? { fix: `Take up to ${rupees(c.ticketMax!)} here and place the rest elsewhere.`, slow: true } : {}),
    });
  }

  // The business
  if (c.entityTypes) {
    const ok = c.entityTypes.includes(facts.entityType);
    out.push({ key: 'entity', label: 'Constitution', status: ok ? 'pass' : 'fail', knockout: !ok, customer: entityLabels([facts.entityType]), rule: entityLabels(c.entityTypes) });
  }
  if (c.familiesOnly || c.familiesOut) {
    const known = family !== 'other';
    const ok = !c.familiesOut?.includes(family) && (!c.familiesOnly || c.familiesOnly.includes(family));
    const rule = [c.familiesOnly && `only ${c.familiesOnly.map(familyLabel).join(', ')}`, c.familiesOut && `not ${c.familiesOut.map(familyLabel).join(', ')}`].filter(Boolean).join('; ');
    out.push({ key: 'sector', label: 'Industry', status: !known ? 'unknown' : ok ? 'pass' : 'fail', knockout: known && !ok, customer: known ? familyLabel(family) : null, rule });
  }
  limit('vintage', 'Years in business', 'years', facts.establishedYear == null ? null : Number(facts.today.slice(0, 4)) - facts.establishedYear, 'min', c.minVintage, { slow: true });
  if (c.minRating) {
    const rule = `${c.minRating} or better${c.unratedOk ? ', or unrated' : ''}`;
    const [have, need] = [facts.creditRating, c.minRating].map((r) => RATINGS.findIndex((x) => x === r));
    const status = have < 0 ? (c.unratedOk ? 'pass' : 'unknown') : have <= need ? 'pass' : 'fail';
    out.push({
      key: 'rating', label: 'External rating', status, customer: facts.creditRating ?? (c.unratedOk ? 'none on file' : null), rule,
      ...(status === 'fail' ? { fix: 'Below the lowest rating it takes: ask for a rating review.', slow: true } : {}),
    });
  }

  // The figures
  const turnover = isTrader(family) && c.minTurnoverTrader != null ? c.minTurnoverTrader : c.minTurnover;
  limit('turnover', 'Turnover', 'cr', row?.revenue ?? null, 'min', turnover, { slow: true, note: fy, fix: 'A higher run-rate this year, shown in the GST returns, may help.' });
  limit('drop', 'Turnover fall in a year', 'pct', row?.revG == null ? null : Math.max(0, -row.revG * 100), 'max', c.maxTurnoverDrop, { slow: true, note: fy });
  const nw = row?.nw ?? null;
  const noWorth = nw != null && nw <= 0 && 'net worth is not positive';
  limit('netWorth', 'Net worth', 'cr', nw, 'min', c.minNetWorth, { note: fy, fix: nw == null || c.minNetWorth == null ? undefined : `Add ${rupees(c.minNetWorth - nw)} of equity.` });
  limit('margin', 'EBITDA margin', 'pct', row?.ebM == null ? null : row.ebM * 100, 'min', c.minEbitdaMargin, { slow: true, note: fy });

  const positive = (key: string, label: string, years: number | undefined, value: (at: number) => N) => {
    if (years == null) return;
    const rule = `positive for the last ${years === 1 ? 'year' : `${years} years`}`;
    const wanted = latestYear ? Array.from({ length: years }, (_, i) => latestYear.year - years + 1 + i) : [];
    const known = wanted.map((y) => [y, value(y)] as const).filter((p): p is readonly [number, number] => p[1] != null);
    const bad = known.filter(([, v]) => v <= 0);
    if (bad.length) out.push({ key, label, status: 'fail', slow: true, customer: bad.map(([y, v]) => `${rupees(v)} in ${fyLabel(y)}`).join(', '), rule });
    else if (known.length < years) out.push({ key, label, status: 'unknown', customer: known.length ? `positive in the ${known.length} of ${years} years on file` : null, rule });
    else out.push({ key, label, status: 'pass', customer: `positive in ${known.map(([y]) => fyLabel(y)).join(', ')}`, rule });
  };
  const inYear = (y: number) => fin?.actual.find((p) => p.year.year === y);
  positive('patYears', 'Profit after tax', c.patPositiveYears, (y) => inYear(y)?.row.pat ?? null);
  positive('nwYears', 'Net worth over the years', c.netWorthPositiveYears, (y) => inYear(y)?.row.nw ?? null);
  positive('cfoYears', 'Cash from operations', c.cfoPositiveYears, (y) => inYear(y)?.year.figures.cfo ?? null);

  // Lenders usually leave out income that is not from the main business.
  const dscr = row?.dscr == null ? null : Math.min(row.dscr, row.dscrCore ?? row.dscr);
  limit('dscr', 'DSCR', 'x', dscr, 'min', c.minDscr, { note: fy, fix: 'A longer tenor or a smaller ask lowers the yearly repayment.' });
  const noInterest = figures.financeCost === 0 && c.minIcr != null;
  if (noInterest) out.push({ key: 'icr', label: 'Interest cover', status: 'pass', customer: `no interest to pay${fy}`, rule: `at least ${show(c.minIcr!, 'x')}` });
  else limit('icr', 'Interest cover', 'x', row?.icr ?? null, 'min', c.minIcr, { note: fy, fix: 'Refinance costly debt, or show a higher operating profit.' });
  limit('currentRatio', 'Current ratio', 'x', row?.cr ?? null, 'min', c.minCurrentRatio, {
    note: fy,
    fix: row?.ca != null && row.cl != null && c.minCurrentRatio != null ? `Bring in about ${rupees(Math.max(0, c.minCurrentRatio * row.cl - row.ca))} of long-term money that stays in the business.` : undefined,
  });
  /** Two ways to bring `amount` ÷ net worth down to the limit. A limit of zero cannot be reached with equity. */
  const moreEquity = (amount: N, bound: number | undefined) => {
    if (nw == null || amount == null || !bound) return undefined;
    const equity = `Add about ${rupees(Math.max(0, amount / bound - nw))} of net worth`;
    return nw > 0 ? `${equity}, or repay about ${rupees(Math.max(0, amount - bound * nw))}.` : `${equity}.`;
  };
  limit('de', 'Debt / equity', 'x', row?.de ?? null, 'max', c.maxDe, { note: fy, broken: noWorth, fix: moreEquity(row?.debt ?? null, c.maxDe) });
  limit('tol', 'TOL / TNW', 'x', row?.tol ?? null, 'max', c.maxTolTnw, { note: fy, broken: noWorth, fix: moreEquity(row?.tol != null && nw != null ? row.tol * nw : null, c.maxTolTnw) });
  limit('debtEbitda', 'Debt / EBITDA', 'x', row?.dEb ?? null, 'max', c.maxDebtEbitda, {
    note: fy, broken: row?.opEbitda != null && row.opEbitda <= 0 && !!row.debt && 'no operating profit', fix: 'Debt is high for the operating profit: more equity, or a smaller ask.',
  });
  limit('dso', 'Debtor days', 'days', row?.dso ?? null, 'max', c.maxDebtorDays, { note: fy, fix: 'Collect faster, or factor the slow buyers.' });
  if (c.maxWcToTurnover != null) {
    const extra = policy.kind === 'WORKING_CAPITAL' ? ask ?? 0 : 0;
    const loans = figures.stDebt;
    limit('wc', 'Working-capital limits ÷ turnover', 'pct', loans == null || !row?.revenue ? null : ((loans + extra) / row.revenue) * 100, 'max', c.maxWcToTurnover, {
      note: extra ? ' after this ask' : fy, fix: 'Working-capital borrowing is high for the turnover: a smaller ask.',
    });
  }
  return out;
};

/** Rules a person has to confirm with the customer or the lender. */
export const toConfirm = (c: Criteria): [string, string][] =>
  TEXT_RULES.flatMap(([k, label]): [string, string][] => (c[k] && k !== 'pricing' && k !== 'turnaround' ? [[label, c[k]]] : []));

// ---- how well a policy fits ----

export type Band = 'Strong' | 'Possible' | 'Stretch' | 'Unlikely' | 'Excluded' | 'Not enough on file';

/**
 * Most checks need figures. While most of those are missing, what is missing costs nothing: a customer is not
 * unlikely because nobody has typed its accounts.
 */
export const policyBand = (checks: MatchCheck[], stale: boolean): { score: number; band: Band } => {
  const known = checks.filter((c) => c.status !== 'unknown');
  const thin = known.length * 2 < checks.length || !known.length;
  const points = (thin ? known : checks).reduce(
    (s, c) => s + (c.status === 'fail' && c.knockout ? SCORE.knockout : SCORE[c.status]), SCORE.start + (stale ? SCORE.stale : 0),
  );
  const score = Math.max(1, Math.min(95, points));
  if (known.some((c) => c.knockout && c.status === 'fail')) return { score: Math.min(score, 8), band: 'Excluded' };
  if (thin && known.every((c) => c.status === 'pass')) return { score, band: 'Not enough on file' };
  return { score, band: BANDS.find(([from]) => score >= from)?.[1] ?? 'Unlikely' };
};

// ---- the most a lender could lend ----

export interface Method { name: string; amount: N; how: string; needs: string[]; thumb?: boolean }

const TURNOVER_SHARE = 0.2;
const USUAL_DSCR = 1.25;

/** The loan that a yearly payment repays, with interest. */
export const loanFor = (yearly: number, rate: number, months: number): number => {
  const i = rate / 1200;
  const monthly = Math.max(0, yearly) / 12;
  return i ? (monthly * (1 - (1 + i) ** -months)) / i : monthly * months;
};

/** Every way of working it out. The lowest one governs. Nothing missing is filled in. */
export const eligibility = (
  policy: Pick<LenderPolicy, 'kind' | 'criteria'>, facts: Facts, terms: { rate: N; months: N },
): { methods: Method[]; lowest: Method | null } => {
  const c = policy.criteria;
  const row = facts.fin?.latest?.row;
  const f = facts.fin?.latest?.year.figures ?? {};
  const methods: Method[] = [];
  if (c.ticketMax != null) methods.push({ name: 'Largest ticket', amount: c.ticketMax, how: 'The most this product lends.', needs: [] });
  if (policy.kind === 'WORKING_CAPITAL') {
    const loans = row?.debtWC ?? null;
    const noLoans = loans == null ? ['short-term borrowings'] : [];
    const rev = row?.revenue ?? null;
    methods.push({
      name: 'Turnover method', thumb: true, needs: [...(rev == null ? ['turnover'] : []), ...noLoans],
      amount: rev == null || loans == null ? null : Math.max(0, rev * TURNOVER_SHARE - loans),
      how: `${TURNOVER_SHARE * 100}% of turnover, less working-capital loans already on the books.`,
    });
    const power = row?.drawingPower ?? null;
    methods.push({
      name: 'Current-asset method', thumb: true, needs: [...(power == null ? ['receivables and trade payables'] : []), ...noLoans],
      amount: power == null || loans == null ? null : Math.max(0, power - loans),
      how: '75% of current assets, less other current liabilities and working-capital loans already on the books.',
    });
  }
  if (policy.kind === 'TERM') {
    const months = c.tenorMonths != null && terms.months != null ? Math.min(c.tenorMonths, terms.months) : terms.months ?? c.tenorMonths ?? null;
    const floor = c.minDscr || USUAL_DSCR;
    const profit = row?.cashProfit ?? null;
    const interest = f.financeCost ?? null;
    const principal = f.cmltd ?? (facts.emi ? facts.emi * 12 : row?.debt === 0 ? 0 : null);
    const missing = [
      ...(profit == null ? ['PAT and depreciation'] : []), ...(interest == null ? ['finance cost'] : []), ...(principal == null ? ['current maturities or EMIs'] : []),
      ...(terms.rate == null ? ['the interest rate'] : []), ...(months == null ? ['the tenor'] : []),
    ];
    methods.push({
      name: 'Repayment capacity', needs: missing, thumb: !c.minDscr,
      amount: profit == null || interest == null || principal == null || terms.rate == null || months == null ? null
        : loanFor((profit + interest) / floor - interest - principal, terms.rate, months),
      how: `Cash profit plus interest ÷ ${show(floor, 'x')} DSCR, less today's interest and principal, repays this much${months == null ? '' : ` over ${show(months, 'months')}`}.`,
    });
  }
  const known = methods.filter((m) => m.amount != null);
  return { methods, lowest: known.length ? known.reduce((a, b) => (b.amount! < a.amount! ? b : a)) : null };
};

// ---- lenders, ranked by past files and policies ----

export interface Evidence {
  lenderId: string; sameCustomer: boolean;
  /** Null for a customer this user cannot see. */
  customerName: string | null;
  businessType: string | null; productId: string | null;
  outcome: 'WON' | 'DECLINED' | 'LIVE' | 'HOLD' | 'CUSTOMER_DROPPED';
  pastLogin: boolean; declineReasons: string[]; decidedOn: string | null;
  /** Crore, as a range. */
  ticketFrom: N; ticketTo: N;
}

/** What a decline says about other customers. The rest are about that one customer and do not carry over. */
const METRIC = ['turnover', 'profit', 'leverage', 'liquidity', 'repay', 'rating'];
const STRUCTURE = ['ticket', 'collateral', 'policy'];

const POLICY_POINTS: Partial<Record<Band, number>> = { Strong: 25, Possible: 12, Stretch: 4, Unlikely: -15 };
const BEST = 25;
const WORTH = 6;

export interface PolicyFit { policy: LenderPolicy; checks: MatchCheck[]; band: Band; score: number; stale: boolean }
export interface Point { points: number; text: string }
export interface LenderMatch {
  lenderId: string; name: string; points: number; math: Point[];
  good: string[]; watch: string[]; notes: string[];
  /** Why it is out, when it is. */
  ruledOut: string | null;
  /** Best first. */
  fits: PolicyFit[];
  /** Files for other customers. */
  files: number;
}
export type MatchGroup = 'inPlay' | 'best' | 'worth' | 'noSignal' | 'weak' | 'parked' | 'ruledOut';

const monthsBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / (30.4 * 86400000);
const BAND_ORDER: Band[] = ['Strong', 'Possible', 'Stretch', 'Not enough on file', 'Unlikely', 'Excluded'];

const matchOne = (lender: { id: string; name: string }, policies: LenderPolicy[], evidence: Evidence[], facts: Facts): { match: LenderMatch; group: MatchGroup } => {
  const mine = evidence.filter((e) => e.sameCustomer);
  const others = evidence.filter((e) => !e.sameCustomer);
  const m: LenderMatch = { lenderId: lender.id, name: lender.name, points: 0, math: [], good: [], watch: [], notes: [], ruledOut: null, fits: [], files: others.length };
  const used: Record<string, number> = {};
  /** The same kind of point counts only so many times, so one busy lender does not run away. */
  const add = (tag: string, most: number, points: number, text: string) => {
    used[tag] = (used[tag] ?? 0) + 1;
    if (used[tag] <= most) { m.points += points; m.math.push({ points, text }); }
  };

  for (const e of others) {
    const family = businessType(e.businessType).family;
    const same = facts.family !== 'other' && family === facts.family;
    const kind = same ? 'same' : 'other';
    const who = `${e.customerName ?? 'a customer'}${same ? ', in the same industry' : family === 'other' ? '' : ` (${familyLabel(family)})`}`;
    if (e.outcome === 'WON') {
      add(`won-${kind}`, 2, same ? 30 : 12, same ? 'sanctioned a customer in this industry' : 'sanctioned another customer');
      m.good.push(`Sanctioned ${who}`);
    } else if (e.outcome === 'DECLINED') {
      if (!e.declineReasons.length) {
        add(`no-reason-${kind}`, 2, same ? -6 : -2, 'declined a customer, no reason recorded');
        m.watch.push(`Declined ${who}, no reason recorded`);
      }
      for (const r of e.declineReasons) {
        const why = `Declined ${who}: ${reasonLabel(r).toLowerCase()}`;
        if (r === 'sector' && same) m.ruledOut ??= `Said it does not fund this industry when it declined ${e.customerName ?? 'another customer'}`;
        else if (METRIC.includes(r)) { add(`check-${r}`, 1, -5, `declined on ${reasonLabel(r).toLowerCase()}, check it here`); m.watch.push(`${why}. Check this customer on the same point`); }
        else if (STRUCTURE.includes(r)) { add(`structure-${r}`, 1, -4, `declined on ${reasonLabel(r).toLowerCase()}`); m.watch.push(`${why}. Plan for it before pitching`); }
        else m.notes.push(`${why}. This does not carry over`);
      }
    } else if (e.pastLogin && e.outcome !== 'CUSTOMER_DROPPED') {
      add(`login-${kind}`, 2, same ? 12 : 5, same ? 'took a customer in this industry past login' : 'took another customer past login');
      m.good.push(`Took ${who} past login`);
    } else if (e.outcome === 'LIVE') {
      add(`live-${kind}`, 1, same ? 4 : 2, 'has an active file');
      m.good.push(`Active file for ${who}`);
    } else if (e.outcome === 'CUSTOMER_DROPPED') m.notes.push(`${who.charAt(0).toUpperCase()}${who.slice(1)} walked away from it`);
  }

  if (others.some((e) => e.productId && facts.productIds.includes(e.productId))) add('product', 1, 6, 'has handled this product before');
  const { ask } = facts;
  const sanctioned = others.filter((e) => e.outcome === 'WON' && e.ticketFrom != null);
  if (ask != null && sanctioned.some((e) => ask >= e.ticketFrom! / 2 && (e.ticketTo == null || ask <= e.ticketTo * 2))) add('ticket', 1, 4, 'the ask is close to tickets it has sanctioned');

  m.fits = policies.map((policy): PolicyFit => {
    const checks = checkPolicy(policy, facts);
    const stale = isStale(policy.policyDate, facts.today);
    return { policy, checks, stale, ...policyBand(checks, stale) };
  }).sort((a, b) => BAND_ORDER.indexOf(a.band) - BAND_ORDER.indexOf(b.band) || b.score - a.score);
  const [fit] = m.fits;
  const fitPoints = fit && POLICY_POINTS[fit.band];
  if (fitPoints) add('policy', 1, fitPoints, `policy fit: ${fit.band.toLowerCase()} (${fit.policy.name})`);
  if (fit?.band === 'Excluded') {
    const why = fit.checks.filter((c) => c.knockout && c.status === 'fail').map((c) => `${c.label.toLowerCase()} is ${c.customer}, it takes ${c.rule}`);
    m.ruledOut ??= `Its policy leaves this customer out: ${why.join('; ')}`;
  }

  const declined = mine.filter((e) => e.outcome === 'DECLINED' && (!e.decidedOn || monthsBetween(e.decidedOn, facts.today) <= DECLINE_MONTHS));
  if (declined.length) {
    const reasons = [...new Set(declined.flatMap((e) => e.declineReasons))].map((r) => reasonLabel(r).toLowerCase()).join(', ');
    m.ruledOut = `Declined this customer${declined[0].decidedOn ? ` on ${fullDate(declined[0].decidedOn)}` : ', date not recorded'}${reasons ? `: ${reasons}` : ', no reason recorded'}`;
  }

  const group: MatchGroup = mine.some((e) => ['LIVE', 'WON', 'HOLD'].includes(e.outcome)) ? 'inPlay'
    : m.ruledOut ? 'ruledOut'
      : mine.some((e) => e.outcome === 'CUSTOMER_DROPPED') ? 'parked'
        : m.points >= BEST ? 'best' : m.points >= WORTH ? 'worth' : m.points < 0 ? 'weak' : 'noSignal';
  return { match: m, group };
};

/** Every lender in one group, the most points first. Points put calls in order; they are not a prediction. */
export const matchLenders = (
  lenders: { id: string; name: string }[], policies: LenderPolicy[], evidence: Evidence[], facts: Facts,
): Record<MatchGroup, LenderMatch[]> => {
  const out: Record<MatchGroup, LenderMatch[]> = { inPlay: [], best: [], worth: [], noSignal: [], weak: [], parked: [], ruledOut: [] };
  for (const l of lenders) {
    const { match, group } = matchOne(l, policies.filter((p) => p.lenderId === l.id), evidence.filter((e) => e.lenderId === l.id), facts);
    out[group].push(match);
  }
  Object.values(out).forEach((list) => list.sort((a, b) => b.points - a.points || b.files - a.files || a.name.localeCompare(b.name)));
  return out;
};

/** Gaps that can be closed soon, those that open the most lenders first. */
export const gapPlan = (matches: LenderMatch[]): { label: string; fix: string; lenders: string[] }[] => {
  const gaps = new Map<string, { label: string; fix: string; lenders: string[] }>();
  for (const m of matches) {
    for (const c of m.fits[0]?.checks ?? []) {
      if (!c.fix || c.slow || c.knockout) continue;
      const gap = gaps.get(`${c.key}|${c.fix}`) ?? { label: c.label, fix: c.fix, lenders: [] };
      gap.lenders.push(m.name);
      gaps.set(`${c.key}|${c.fix}`, gap);
    }
  }
  return [...gaps.values()].sort((a, b) => b.lenders.length - a.lenders.length).slice(0, 6);
};
