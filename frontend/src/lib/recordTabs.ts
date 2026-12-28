/** Customer page tabs, in the design's order. The key is the `?tab=` value. */
export const RECORD_TABS = [
  ['overview', 'Overview'],
  ['debt', 'Debt schedule'],
  ['lenders', 'Lenders'],
  ['match', 'Lender match'],
  ['charts', 'Charts'],
  ['documents', 'Documents'],
  ['financials', 'Financials'],
  ['activity', 'Activity'],
  ['details', 'Details'],
] as const;

export type RecordTab = (typeof RECORD_TABS)[number][0];

/** A missing or unknown value opens Overview. */
export const recordTab = (param: string | null): RecordTab => RECORD_TABS.find(([k]) => k === param)?.[0] ?? 'overview';

/** Sections of a customer's Analytics page. */
export const CREDIT_TABS = [
  ['key', 'Key numbers'],
  ['ratios', 'Ratios'],
  ['debt', 'Borrowings'],
  ['report', 'Credit report'],
  ['gap', 'Funding gap'],
  ['note', 'Credit note'],
] as const;

export type CreditTab = (typeof CREDIT_TABS)[number][0];

export const creditTab = (param: string | null): CreditTab => CREDIT_TABS.find(([k]) => k === param)?.[0] ?? 'key';
