import { MANDATE_ST,fmtA,isSettled } from '../types/pipeline';
import type { ApiApplication,ApiDeal } from './queries';

export interface DealLineItem { key: string; text: string; color?: string }

interface DealLineInput {
  deals: Pick<ApiDeal, 'amountRequested' | 'productId' | 'mandateStatus'>[];
  applications: Pick<ApiApplication, 'status'>[];
  productName: (id: string | null) => string;
  sanctioned: number;
  disbursed: number;
  docs: { inHand: number; need: number };
}

const MANDATE_TEXT: Record<string, string> = {
  pending: 'Mandate due', drafted: 'Mandate drafted', sent: 'Mandate sent', signed: 'Mandate signed',
};
const cr = (v: number) => `₹${fmtA(v)} Cr`;

const mandateItem = (deals: DealLineInput['deals']): DealLineItem => {
  const state = (id: string | null) => MANDATE_ST.find((m) => m.id === id) ?? MANDATE_ST[0];
  if (deals.length === 1) {
    const m = state(deals[0].mandateStatus);
    return { key: 'mandate', text: MANDATE_TEXT[m.id], color: m.c };
  }
  const signed = deals.filter((d) => d.mandateStatus === 'signed').length;
  return {
    key: 'mandate', text: `${signed} of ${deals.length} mandates signed`,
    color: state(signed === deals.length ? 'signed' : 'pending').c,
  };
};

/** The header's one-line summary. Several deals are added up; amounts not on file are left out. */
export const dealLine = ({ deals, applications, productName, sanctioned, disbursed, docs }: DealLineInput): DealLineItem[] => {
  const items: DealLineItem[] = [];
  if (!deals.length) items.push({ key: 'ask', text: 'No deals yet' });
  else {
    const asked = deals.reduce((s, d) => s + (d.amountRequested || 0), 0);
    const what = deals.length === 1 ? productName(deals[0].productId) : `across ${deals.length} deals`;
    const ask = [asked ? cr(asked) : '', asked || deals.length === 1 ? what : `${deals.length} deals`].filter(Boolean).join(' ');
    if (ask) items.push({ key: 'ask', text: ask });
    const live = applications.filter((a) => !isSettled(a.status)).length;
    items.push({
      key: 'lenders',
      text: applications.length ? `${live} of ${applications.length} lender files live` : 'no lenders yet',
    });
    items.push(mandateItem(deals));
    if (sanctioned) items.push({ key: 'sanctioned', text: `sanctioned ${cr(sanctioned)}` });
    if (disbursed) items.push({ key: 'disbursed', text: `disbursed ${cr(disbursed)}` });
  }
  if (docs.need) items.push({ key: 'docs', text: `docs ${docs.inHand}/${docs.need}` });
  return items;
};

export type DealAction = 'add' | 'file' | 'status' | 'mandate' | 'park' | 'drive';

/** Why an action can't run on a deal, or null when it can. */
export const dealBlock = (
  action: DealAction,
  deal: Pick<ApiDeal, 'mandateStatus' | 'mandateText' | 'mandateSentAt' | 'driveFolderUrl'>,
  applications: Pick<ApiApplication, 'status'>[],
  canEdit: boolean,
): string | null => {
  if (action === 'drive') return deal.driveFolderUrl ? null : 'No Drive folder';
  if (!canEdit) return 'Not assigned to you';
  if (action === 'mandate') {
    return (deal.mandateStatus ?? 'pending') === 'pending' && !deal.mandateText?.trim() && !deal.mandateSentAt
      ? null : 'Already has a mandate';
  }
  if (action !== 'add' && !applications.some((a) => !isSettled(a.status))) return 'No live lender files';
  return null;
};
