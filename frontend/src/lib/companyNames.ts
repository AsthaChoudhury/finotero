import type { ApiApplication, ApiCompany, ApiCompanyProspect } from './queries';
import { normName } from './customerMatch';

type Named = Pick<ApiCompany, 'name' | 'formerNames'>;

const FORMER_MAX = 255;
/** Same rule as the server: case and spacing don't make a different name. */
const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');

export const formerLine = (c: Pick<Named, 'formerNames'>) => (c.formerNames.length ? `formerly ${c.formerNames.join(', ')}` : '');

/** The former name containing `q`, when the current name doesn't. */
export const formerHit = (c: Named, q: string): string | undefined => {
  const s = q.trim().toLowerCase();
  if (!s || c.name.toLowerCase().includes(s)) return undefined;
  return c.formerNames.find((n) => n.toLowerCase().includes(s));
};

/** Why a former name can't be added, or null when it can. */
export const formerNameProblem = (c: Named, typed: string): string | null => {
  const k = key(typed);
  if (!k) return 'Type a name first';
  if (typed.trim().length > FORMER_MAX) return 'That name is too long';
  if (k === key(c.name)) return 'That is the current name';
  return c.formerNames.some((n) => key(n) === k) ? 'Already on the list' : null;
};

export const PROSPECT_NAME_MAX = 80;
export const PROSPECT_NOTE_MAX = 200;
export const PROSPECT_KINDS = { lender: 'Lender', investor: 'Investor', buyer: 'Buyer / customer', partner: 'Partner' } as const;
export type ProspectKind = keyof typeof PROSPECT_KINDS;

/** Only lenders, investors and names nobody has typed yet can turn into a lender file. */
export const canStartFile = (p: Pick<ApiCompanyProspect, 'kind'>) => !p.kind || p.kind === 'lender' || p.kind === 'investor';

/** Why a prospect can't be added, or null when it can. */
export const prospectProblem = (
  typed: string, prospects: Pick<ApiCompanyProspect, 'name'>[], files: Pick<ApiApplication, 'lenderName'>[],
): string | null => {
  const k = key(typed);
  if (!k) return 'Type a name first';
  if (prospects.some((p) => key(p.name) === k)) return `${typed.trim()} is already on this list`;
  return files.some((a) => key(a.lenderName ?? '') === k) ? `${typed.trim()} already has a lender file on this customer` : null;
};

/** Whether one of the lenders just logged is the one this prospect names, allowing for "HDFC" and "HDFC Bank". */
export const loggedProspect = (prospect: string, lenders: string[]) => {
  const p = ` ${normName(prospect)} `;
  return !!p.trim() && lenders.some((l) => {
    const n = ` ${normName(l)} `;
    return !!n.trim() && (n.includes(p) || p.includes(n));
  });
};
