import type { Family } from './businessTypes';
import { familyLabel, rupees } from './lenderPolicy';

type N = number | null;
export type InvestorKind = 'EQUITY' | 'DEBT_FUND' | 'FAMILY_OFFICE' | 'VENTURE_DEBT' | 'STRATEGIC' | 'OTHER';
/** Keep in step with InvestorKind.java. */
export const INVESTOR_KINDS: readonly (readonly [InvestorKind, string])[] = [
  ['EQUITY', 'Equity investor'], ['DEBT_FUND', 'Debt fund'], ['FAMILY_OFFICE', 'Family office'],
  ['VENTURE_DEBT', 'Venture debt'], ['STRATEGIC', 'Strategic'], ['OTHER', 'Other'],
];
export const investorKind = (k: InvestorKind) => INVESTOR_KINDS.find(([key]) => key === k)?.[1] ?? 'Other';

export interface InvestorInput {
  name: string; kind: InvestorKind;
  /** Crore. Null when the investor has not said. */
  ticketMin: N; ticketMax: N;
  /** Empty when the investor has not said. */
  industries: Family[];
  stages: string | null; notes: string | null;
}
export interface Investor extends InvestorInput { id: string; version: number }

export const ticketText = (v: Pick<Investor, 'ticketMin' | 'ticketMax'>): string | null => {
  if (v.ticketMin != null && v.ticketMax != null) return `${rupees(v.ticketMin)} to ${rupees(v.ticketMax)}`;
  if (v.ticketMin != null) return `from ${rupees(v.ticketMin)}`;
  return v.ticketMax != null ? `up to ${rupees(v.ticketMax)}` : null;
};
export const industryText = (list: readonly Family[]) => list.map(familyLabel).join(', ');

// ---- the form ----

export interface InvestorForm { name: string; kind: InvestorKind | ''; ticketMin: string; ticketMax: string; industries: Family[]; stages: string; notes: string }

export const investorForm = (v?: Investor): InvestorForm => ({
  name: v?.name ?? '', kind: v?.kind ?? '', ticketMin: v?.ticketMin?.toString() ?? '', ticketMax: v?.ticketMax?.toString() ?? '',
  industries: v?.industries ?? [], stages: v?.stages ?? '', notes: v?.notes ?? '',
});

const MAX_TICKET = 1e6;

export const readInvestor = (form: InvestorForm): { input: InvestorInput } | { problem: string } => {
  const name = form.name.trim();
  if (!name) return { problem: 'Enter the investor’s name' };
  if (!form.kind) return { problem: 'Choose the kind of investor' };
  const amount = (typed: string): N | undefined => {
    if (!typed.trim()) return null;
    const v = Number(typed);
    return Number.isFinite(v) && v >= 0 && v <= MAX_TICKET && Number(v.toFixed(4)) === v ? v : undefined;
  };
  const ticketMin = amount(form.ticketMin);
  const ticketMax = amount(form.ticketMax);
  if (ticketMin === undefined || ticketMax === undefined) return { problem: 'Enter tickets in ₹ crore, for example 2.5' };
  if (ticketMax === 0) return { problem: 'The largest ticket must be more than zero' };
  if (ticketMin != null && ticketMax != null && ticketMin > ticketMax) return { problem: 'The smallest ticket is larger than the largest' };
  return { input: { name, kind: form.kind, ticketMin, ticketMax, industries: form.industries, stages: form.stages.trim() || null, notes: form.notes.trim() || null } };
};

// ---- one customer against the list ----

export interface InvestorCheck { status: 'pass' | 'fail' | 'unknown'; text: string }
export interface InvestorFit { investor: Investor; checks: InvestorCheck[]; misses: number; meets: number }

/** Only what was typed in is used. What the investor or the customer has not said is unknown, not a miss. */
export const checkInvestor = (v: Investor, facts: { ask: N; family: Family }): InvestorCheck[] => {
  const range = ticketText(v);
  const ticket: InvestorCheck = !range ? { status: 'unknown', text: 'Ticket size not stated' }
    : facts.ask == null ? { status: 'unknown', text: `Invests ${range}; the ask is not on file` }
      : {
        status: (v.ticketMin == null || facts.ask >= v.ticketMin) && (v.ticketMax == null || facts.ask <= v.ticketMax) ? 'pass' : 'fail',
        text: `Invests ${range}; the ask is ${rupees(facts.ask)}`,
      };
  const industries = industryText(v.industries);
  const industry: InvestorCheck = !v.industries.length ? { status: 'unknown', text: 'Industries not stated' }
    : facts.family === 'other' ? { status: 'unknown', text: `Looks at ${industries}; this customer’s type of business is not on file` }
      : { status: v.industries.includes(facts.family) ? 'pass' : 'fail', text: `Looks at ${industries}` };
  return [ticket, industry];
};

/** Those with nothing against them first, then the ones that meet the most. */
export const matchInvestors = (list: Investor[], facts: { ask: N; family: Family }): InvestorFit[] => list.map((investor) => {
  const checks = checkInvestor(investor, facts);
  const count = (s: InvestorCheck['status']) => checks.filter((c) => c.status === s).length;
  return { investor, checks, misses: count('fail'), meets: count('pass') };
}).sort((a, b) => a.misses - b.misses || b.meets - a.meets || a.investor.name.localeCompare(b.investor.name));
