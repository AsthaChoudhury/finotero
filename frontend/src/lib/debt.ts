import { isSettled } from '../types/pipeline';
import { emiRunway, fyLabel, type Financials } from './financials';
import type { GlanceTile } from './lenderRows';
import type { ApiApplication, ApiCompanyFacility, ApiDeal } from './queries';

type Loan = Pick<ApiCompanyFacility, 'lender' | 'sanctioned' | 'outstanding' | 'emi' | 'rate' | 'maturityDate'>;

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const loans = (n: number) => plural(n, 'facility', 'facilities');

/** Crore. Small figures keep four decimals, so an EMI of a few lakh doesn't read as zero. */
export const crore = (v: number | null) =>
  (v == null ? '—' : v.toLocaleString('en-IN', { maximumFractionDigits: Math.abs(v) < 1 ? 4 : 2 }));

/** Adds up what is on file, or null when nothing is. */
export const total = (list: Pick<Loan, 'sanctioned' | 'outstanding' | 'emi'>[], key: 'sanctioned' | 'outstanding' | 'emi'): number | null => {
  const known = list.flatMap((f) => f[key] ?? []);
  return known.length ? known.reduce((s, v) => s + v, 0) : null;
};

/** Weighted by outstanding, or by the limit where outstanding isn't on file. Null when no loan has a rate. */
export const averageRate = (list: Loan[]): number | null => {
  const rated = list.flatMap((f) => (f.rate == null ? [] : [{ rate: f.rate, weight: f.outstanding ?? f.sanctioned ?? 0 }]));
  if (!rated.length) return null;
  const weight = rated.reduce((s, f) => s + f.weight, 0);
  return weight
    ? rated.reduce((s, f) => s + f.rate * f.weight, 0) / weight
    : rated.reduce((s, f) => s + f.rate, 0) / rated.length;
};

/** Amount still being raised. A deal that has paid out and has no live file left is finished, so it is not counted. */
export const openAsk = (
  deals: Pick<ApiDeal, 'id' | 'amountRequested'>[], files: Pick<ApiApplication, 'dealId' | 'status'>[],
): number | null => {
  const amounts = deals.flatMap((d) => {
    const own = files.filter((f) => f.dealId === d.id);
    const finished = own.some((f) => f.status === 'disbursed') && own.every((f) => isSettled(f.status));
    return finished || !d.amountRequested ? [] : [d.amountRequested];
  });
  return amounts.length ? amounts.reduce((s, v) => s + v, 0) : null;
};

/** Loans ending between today and a year from now, soonest first. Dates are YYYY-MM-DD. */
export const maturingSoon = <T extends Loan>(list: T[], today: string): T[] => {
  const end = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return list.filter((f) => f.maturityDate && f.maturityDate >= today && f.maturityDate <= end)
    .sort((a, b) => a.maturityDate!.localeCompare(b.maturityDate!));
};

/** The balance sheet's debt is used while some loans have no outstanding amount. */
export const debtTiles = (list: Loan[], ask: number | null, fin?: Financials): GlanceTile[] => {
  const cr = (v: number | null) => (v == null ? '—' : `₹${crore(v)} Cr`);
  const known = (key: 'sanctioned' | 'outstanding' | 'emi' | 'rate') => list.filter((f) => f[key] != null).length;
  const cover = (n: number, what: string) => (n === list.length ? '' : n ? `${n} of ${loans(list.length)} with ${what}` : `no ${what} on file`);
  const listed = total(list, 'outstanding');
  const booked = known('outstanding') < list.length ? fin?.latest?.row.debt ?? null : null;
  const debt = booked ?? listed;
  const rate = averageRate(list);
  const missing = booked == null ? cover(known('outstanding'), 'outstanding')
    : `from the ${fyLabel(fin!.latest!.year.year)} balance sheet${listed == null ? '' : `; loans listed so far, ${cr(listed)}`}`;
  const runway = fin && emiRunway(fin, total(list, 'emi'));
  return [
    { key: 'debt', label: 'Existing debt', value: cr(debt), note: missing || 'outstanding' },
    { key: 'limits', label: 'Sanctioned limits', value: cr(total(list, 'sanctioned')), note: cover(known('sanctioned'), 'a limit') || `across ${loans(list.length)}` },
    { key: 'emi', label: 'Monthly EMI', value: cr(total(list, 'emi')), note: known('emi') ? `from ${loans(known('emi'))}` : 'no EMI on file' },
    { key: 'ask', label: 'New ask via Finotero', value: cr(ask), note: ask == null ? 'no open deal with an amount' : 'open deals' },
    {
      key: 'after', label: 'Debt after funding', value: debt == null ? '—' : cr(debt + (ask ?? 0)),
      note: debt == null ? 'needs the outstanding amounts' : [ask != null && 'existing + new ask', missing].filter(Boolean).join(' · '),
    },
    {
      key: 'rate', label: 'Average rate', value: rate == null ? '—' : `${Math.round(rate * 10) / 10}%`,
      note: rate == null ? 'no rate on file' : `weighted by outstanding, ${known('rate')} of ${loans(list.length)} with a rate`,
    },
    ...(runway ? [{ key: 'runway', label: 'Cash runway at current EMI', value: runway.text, note: runway.note }] : []),
  ];
};

export type FacilityInput = Omit<ApiCompanyFacility, 'id'>;
export type FacilityForm = Record<keyof FacilityInput, string>;

export const facilityForm = (f?: ApiCompanyFacility): FacilityForm => {
  const s = (v: string | number | null | undefined) => (v == null ? '' : String(v));
  return {
    lender: s(f?.lender), type: s(f?.type), sanctioned: s(f?.sanctioned), outstanding: s(f?.outstanding), emi: s(f?.emi),
    rate: s(f?.rate), tenorMonths: s(f?.tenorMonths), maturityDate: s(f?.maturityDate), security: s(f?.security),
  };
};

/** The typed form as the server wants it, or why it can't be saved. */
export const readFacility = (form: FacilityForm): { input: FacilityInput } | { problem: string } => {
  const text = (v: string) => v.trim() || null;
  const num = (v: string) => (v.trim() ? Number(v) : null);
  const input: FacilityInput = {
    lender: form.lender.trim(), type: text(form.type), sanctioned: num(form.sanctioned), outstanding: num(form.outstanding),
    emi: num(form.emi), rate: num(form.rate), tenorMonths: num(form.tenorMonths), maturityDate: text(form.maturityDate),
    security: text(form.security),
  };
  const decimals = (v: string) => v.trim().split('.')[1]?.length ?? 0;
  const badAmount = ([['Sanctioned', 'sanctioned'], ['Outstanding', 'outstanding'], ['EMI', 'emi']] as const)
    .find(([, k]) => input[k] != null && !(input[k]! >= 0 && input[k]! < 1e10 && decimals(form[k]) <= 4));
  if (!input.lender) return { problem: 'Type the lender first' };
  if (badAmount) return { problem: `${badAmount[0]} must be an amount in crore, with at most 4 decimals` };
  if (input.rate != null && !(input.rate >= 0 && input.rate <= 100 && decimals(form.rate) <= 2)) {
    return { problem: 'Rate must be between 0 and 100, with at most 2 decimals' };
  }
  if (input.tenorMonths != null && !(Number.isInteger(input.tenorMonths) && input.tenorMonths >= 1 && input.tenorMonths <= 600)) {
    return { problem: 'Tenor must be 1 to 600 whole months' };
  }
  return { input };
};
