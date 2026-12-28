import type { EntityType } from '../types/company';
import { ENTITY_TYPE_LABELS } from '../types/company';
import { FAMILIES, type Family } from './businessTypes';
import { crore } from './debt';

/** Long-term ratings, the best first. Keep in step with CreditRatings.java. */
export const RATINGS = ['AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-', 'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'C', 'D'] as const;

/** Why a lender said no. Keep in step with DeclineReasons.java. */
export const DECLINE_REASONS = [
  ['turnover', 'Turnover too low'], ['profit', 'Losses or low profit'], ['leverage', 'Debt or TOL too high'], ['liquidity', 'Current ratio / liquidity'],
  ['repay', 'DSCR / repayment capacity'], ['vintage', 'Too new'], ['bureau', 'Bureau / CIBIL'], ['banking', 'Banking conduct'], ['gst', 'GST record'],
  ['sector', 'Industry not funded'], ['geo', 'Location'], ['ticket', 'Ticket size'], ['collateral', 'Collateral'], ['rating', 'Rating'],
  ['docs', 'Documents / audit'], ['anchor', 'Anchor / buyer not approved'], ['policy', 'Lender policy changed'], ['other', 'Other'],
] as const;
export const reasonLabel = (key: string) => DECLINE_REASONS.find(([k]) => k === key)?.[1] ?? key;

export type PolicyKind = 'WORKING_CAPITAL' | 'TERM' | 'OTHER';
export const POLICY_KINDS: readonly (readonly [PolicyKind, string])[] = [
  ['WORKING_CAPITAL', 'Working capital'], ['TERM', 'Term loan'], ['OTHER', 'Something else'],
];

type Unit = 'cr' | 'x' | 'pct' | 'days' | 'years' | 'months';
type RuleGroup = 'Ask' | 'Business' | 'Figures';

/** Rules with a number. Limits are the same as PolicyCriteria.java. */
export const NUMBER_RULES = [
  ['ticketMin', 'Ask', 'Smallest ticket', 'cr', 0, 1e6, 4], ['ticketMax', 'Ask', 'Largest ticket', 'cr', 0, 1e6, 4], ['tenorMonths', 'Ask', 'Longest tenor', 'months', 1, 600, 0],
  ['minVintage', 'Business', 'Years in business, at least', 'years', 0, 100, 1],
  ['minTurnover', 'Figures', 'Turnover, at least', 'cr', 0, 1e6, 4], ['minTurnoverTrader', 'Figures', 'Turnover for traders, at least', 'cr', 0, 1e6, 4],
  ['maxTurnoverDrop', 'Figures', 'Turnover fall in a year, at most', 'pct', 0, 100, 2], ['minNetWorth', 'Figures', 'Net worth, at least', 'cr', 0, 1e6, 4],
  ['minEbitdaMargin', 'Figures', 'EBITDA margin, at least', 'pct', 0, 100, 2],
  ['patPositiveYears', 'Figures', 'Profit after tax positive for', 'years', 1, 5, 0], ['netWorthPositiveYears', 'Figures', 'Net worth positive for', 'years', 1, 5, 0],
  ['cfoPositiveYears', 'Figures', 'Cash from operations positive for', 'years', 1, 5, 0],
  ['minDscr', 'Figures', 'DSCR, at least', 'x', 0, 100, 2], ['minIcr', 'Figures', 'Interest cover, at least', 'x', 0, 100, 2],
  ['minCurrentRatio', 'Figures', 'Current ratio, at least', 'x', 0, 100, 2], ['maxDe', 'Figures', 'Debt / equity, at most', 'x', 0, 100, 2],
  ['maxTolTnw', 'Figures', 'TOL / TNW, at most', 'x', 0, 100, 2], ['maxDebtEbitda', 'Figures', 'Debt / EBITDA, at most', 'x', 0, 100, 2],
  ['maxDebtorDays', 'Figures', 'Debtor days, at most', 'days', 0, 1000, 0], ['maxWcToTurnover', 'Figures', 'Working-capital limits ÷ turnover, at most', 'pct', 0, 100, 2],
] as const satisfies readonly (readonly [string, RuleGroup, string, Unit, number, number, number])[];
export type NumberRule = (typeof NUMBER_RULES)[number][0];

/** Rules only a person can confirm. They are shown and never checked. */
export const TEXT_RULES = [
  ['bureau', 'Bureau / CIBIL'], ['banking', 'Banking conduct'], ['gst', 'GST'], ['collateral', 'Collateral and guarantees'], ['location', 'Location'],
  ['otherRules', 'Other rules'], ['pricing', 'Pricing'], ['turnaround', 'Turnaround'],
] as const;
export type TextRule = (typeof TEXT_RULES)[number][0];
export const TEXT_MAX = 300;

export type Criteria = Partial<Record<NumberRule, number> & Record<TextRule, string>> & {
  entityTypes?: EntityType[]; familiesOnly?: Family[]; familiesOut?: Family[]; minRating?: string; unratedOk?: boolean;
};

export interface PolicyInput {
  lenderId: string; name: string; kind: PolicyKind; productIds: string[]; criteria: Criteria;
  /** YYYY-MM-DD. */
  policyDate: string; source: string | null; notes: string | null;
}
export interface LenderPolicy extends PolicyInput { id: string; version: number; updatedAt: string }

/** "4 Sep 2026", from YYYY-MM-DD. */
export const fullDate = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** A policy older than this is worth confirming with the lender. */
export const STALE_DAYS = 180;
export const isStale = (policyDate: string, today: string) => Date.parse(today) - Date.parse(policyDate) > STALE_DAYS * 86400000;

// ---- how a rule reads ----

export const rupees = (v: number) => (v !== 0 && Math.abs(v) < 1
  ? `₹${(v * 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })} lakh` : `₹${crore(v)} Cr`).replace('₹-', '−₹');
const num = (v: number, digits = 2) => v.toLocaleString('en-IN', { maximumFractionDigits: digits });
const plural = (v: number, one: string) => `${num(v, 1)} ${one}${v === 1 ? '' : 's'}`;
export const show = (v: number, unit: Unit): string => ({
  cr: () => rupees(v), x: () => `${num(v)}×`, pct: () => `${num(v, 1)}%`, days: () => plural(Math.round(v), 'day'), years: () => plural(v, 'year'), months: () => plural(v, 'month'),
})[unit]();

export const familyLabel = (f: Family) => FAMILIES.find(([k]) => k === f)?.[1] ?? 'Not classified';
const families = (list: readonly Family[]) => list.map(familyLabel).join(', ');
export const entityLabels = (list: readonly EntityType[]) => list.map((e) => ENTITY_TYPE_LABELS[e]).join(', ');

/** Each rule a policy gives, as label and value. */
export const ruleLines = (c: Criteria): [string, string][] => [
  ...NUMBER_RULES.flatMap(([key, , label, unit]): [string, string][] => (c[key] == null ? [] : [[label, show(c[key], unit)]])),
  ...(c.entityTypes ? [['Constitutions accepted', entityLabels(c.entityTypes)] as [string, string]] : []),
  ...(c.familiesOnly ? [['Lends only to', families(c.familiesOnly)] as [string, string]] : []),
  ...(c.familiesOut ? [['Does not lend to', families(c.familiesOut)] as [string, string]] : []),
  ...(c.minRating ? [['External rating, at least', `${c.minRating}${c.unratedOk ? '; unrated accepted' : ''}`] as [string, string]] : []),
  ...TEXT_RULES.flatMap(([key, label]): [string, string][] => (c[key] ? [[label, c[key]]] : [])),
];

// ---- the form ----

export interface PolicyForm {
  name: string; kind: PolicyKind | ''; productIds: string[]; policyDate: string; source: string; notes: string;
  numbers: Record<NumberRule, string>; texts: Record<TextRule, string>;
  entityTypes: EntityType[]; familiesOnly: Family[]; familiesOut: Family[]; minRating: string; unratedOk: boolean;
}

export const policyForm = (p: LenderPolicy | undefined, today: string): PolicyForm => {
  const c = p?.criteria ?? {};
  return {
    name: p?.name ?? '', kind: p?.kind ?? '', productIds: p?.productIds ?? [], policyDate: p?.policyDate ?? today, source: p?.source ?? '', notes: p?.notes ?? '',
    numbers: Object.fromEntries(NUMBER_RULES.map(([k]) => [k, c[k] == null ? '' : String(c[k])])) as Record<NumberRule, string>,
    texts: Object.fromEntries(TEXT_RULES.map(([k]) => [k, c[k] ?? ''])) as Record<TextRule, string>,
    entityTypes: c.entityTypes ?? [], familiesOnly: c.familiesOnly ?? [], familiesOut: c.familiesOut ?? [], minRating: c.minRating ?? '', unratedOk: !!c.unratedOk,
  };
};

const text = (s: string) => s.trim() || null;

export const readPolicy = (form: PolicyForm, lenderId: string, today: string): { input: PolicyInput } | { problem: string } => {
  const name = form.name.trim();
  if (!name) return { problem: 'Name the policy, for example “Term loan”' };
  if (!form.kind) return { problem: 'Choose the kind of loan' };
  if (!form.policyDate) return { problem: 'Enter the policy date' };
  if (form.policyDate > today) return { problem: 'The policy date is in the future' };
  const criteria: Criteria = {};
  for (const [key, , label, , min, max, decimals] of NUMBER_RULES) {
    const typed = form.numbers[key].trim();
    if (!typed) continue;
    const v = Number(typed);
    if (!Number.isFinite(v) || v < min || v > max) return { problem: `${label}: enter a number from ${num(min)} to ${num(max)}` };
    if (Number(v.toFixed(decimals)) !== v) return { problem: `${label}: use ${decimals ? `at most ${decimals} decimals` : 'a whole number'}` };
    criteria[key] = v;
  }
  if (criteria.ticketMin != null && criteria.ticketMax != null && criteria.ticketMin > criteria.ticketMax) return { problem: 'The smallest ticket is larger than the largest' };
  const both = form.familiesOnly.find((f) => form.familiesOut.includes(f));
  if (both) return { problem: `${familyLabel(both)} is ticked as both lent to and not lent to` };
  for (const [key] of TEXT_RULES) { const v = text(form.texts[key]); if (v) criteria[key] = v; }
  if (form.entityTypes.length) criteria.entityTypes = form.entityTypes;
  if (form.familiesOnly.length) criteria.familiesOnly = form.familiesOnly;
  if (form.familiesOut.length) criteria.familiesOut = form.familiesOut;
  if (form.minRating) { criteria.minRating = form.minRating; if (form.unratedOk) criteria.unratedOk = true; }
  if (!Object.keys(criteria).length) return { problem: 'Enter at least one rule' };
  return { input: { lenderId, name, kind: form.kind, productIds: form.productIds, criteria, policyDate: form.policyDate, source: text(form.source), notes: text(form.notes) } };
};
