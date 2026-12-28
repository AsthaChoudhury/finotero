import type { ApiCompanyNote } from './queries';

export const NOTE_MAX = 1500;
export const MAX_PINNED = 2;
const PIN_TEXT_MAX = 160;

/** The notes shown under the customer's name, cut to fit. */
export const headerPins = (notes: ApiCompanyNote[] | undefined): { id: string; text: string }[] =>
  (notes ?? []).filter((n) => n.pinned).slice(0, MAX_PINNED).map((n) => {
    const text = n.text.replace(/\s+/g, ' ');
    const chars = [...text];
    return { id: n.id, text: chars.length > PIN_TEXT_MAX ? `${chars.slice(0, PIN_TEXT_MAX - 1).join('').trimEnd()}…` : text };
  });

export interface DealRemark { id: string; label?: string; text: string }

/** Remarks belong to deals. Deals without any are left out. */
export const dealRemarks = <D extends { id: string; remarks: string | null }>(
  deals: D[], label: (deal: D) => string | undefined,
): DealRemark[] =>
  deals.filter((d) => d.remarks?.trim()).map((d) => ({ id: d.id, label: label(d), text: d.remarks!.trim() }));
