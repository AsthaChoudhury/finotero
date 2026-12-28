import { isSettled } from '../types/pipeline';
import type { ApiApplication, ApiCompany, ApiDeal, ApiDisbursement } from './queries';

type Company = Pick<ApiCompany, 'id' | 'name'>;
type Deal = Pick<ApiDeal, 'id' | 'companyId' | 'companyName' | 'amountRequested'>;
type File = Pick<ApiApplication, 'id' | 'dealId' | 'companyId' | 'companyName' | 'status' | 'lenderId' | 'lenderName'
  | 'loggedAmount' | 'sanctionedAmount' | 'loginDate' | 'outcomeDate' | 'lenderRemarks' | 'nextAction' | 'nextActionDate'>;

/** Looser than `normName`: ignores spaces and legal words anywhere, so "Acme Knit Mills" and "acme knitmills ltd" match. */
export const companyKey = (name: string) => name.toLowerCase().replace(/&/g, ' and ')
  .replace(/\b(and\s+co|pvt|private|ltd|limited|llp|inc|co|company|the)\b/g, '').replace(/[^a-z0-9]+/g, '');

const sharedStart = (a: string, b: string) => {
  let n = 0;
  while (n < a.length && n < b.length && a[n] === b[n]) n++;
  return n;
};

/** `same`: one company entered more than once. `alike`: close names that may be two real companies. */
export const similarCompanies = <C extends Company>(companies: C[]) => {
  const byKey = new Map<string, C[]>();
  companies.forEach((c) => {
    const k = companyKey(c.name);
    if (k.length >= 3) byKey.set(k, [...(byKey.get(k) ?? []), c]);
  });
  const groups = [...byKey];
  const alike: C[][] = [];
  groups.forEach(([a, first], i) => {
    if (a.length < 6) return;
    groups.slice(i + 1).forEach(([b, second]) => {
      if (b.length < 6) return;
      const near = a.startsWith(b) || b.startsWith(a) || (Math.abs(a.length - b.length) <= 3 && sharedStart(a, b) >= 6);
      if (near) alike.push([...first, ...second]);
    });
  });
  return { same: groups.map(([, list]) => list).filter((list) => list.length > 1), alike };
};

/** Deals with a live lender file but no amount. Zero counts as missing: it adds nothing to the pipeline either. */
export const dealsWithoutAmount = <D extends Deal>(deals: D[], files: File[]) => {
  const live = new Set(files.filter((f) => !isSettled(f.status)).map((f) => f.dealId));
  return deals.filter((d) => live.has(d.id) && !Number(d.amountRequested));
};

/**
 * Empty files with no lender, on a deal that also has a file with a real lender.
 * When it is the deal's only file it is kept out: that means nobody has been approached yet.
 */
export const placeholderFiles = <F extends File>(files: F[], disbursements: Pick<ApiDisbursement, 'applicationId'>[]) => {
  const noLender = (f: File) => !f.lenderId || /^(unassigned|-)?$/i.test((f.lenderName ?? '').trim());
  const named = new Set(files.filter((f) => !noLender(f)).map((f) => f.dealId));
  const paid = new Set(disbursements.map((d) => d.applicationId));
  return files.filter((f) => noLender(f) && named.has(f.dealId) && !paid.has(f.id)
    && f.loggedAmount == null && f.sanctionedAmount == null && !f.loginDate && !f.outcomeDate
    && !f.lenderRemarks?.trim() && !f.nextAction?.trim() && !f.nextActionDate);
};

/** The record to keep by default: most deals, then the one entered first. */
export const suggestKeep = <C extends Pick<ApiCompany, 'id' | 'createdAt'>>(companies: C[], deals: Pick<ApiDeal, 'companyId'>[]): C => {
  const count = (c: C) => deals.filter((d) => d.companyId === c.id).length;
  return [...companies].sort((a, b) => count(b) - count(a) || a.createdAt.localeCompare(b.createdAt))[0];
};
