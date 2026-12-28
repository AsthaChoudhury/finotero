import type { ApiLenderPlan } from './queries';

/** Plans used to live in this browser only. This reads them once so they can move to the server. */

export interface LenderPlanImportItem {
  lenderName: string;
  kind: ApiLenderPlan['kind'];
  dueOn: string | null;
  note: string | null;
  type: string | null;
  status: string | null;
  doneOn: string | null;
  addedOn: string | null;
}

export interface LenderPlanImportResult { imported: number; alreadyThere: number; unmatched: string[] }

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Reading `window.localStorage` itself throws when storage is blocked, so every call is guarded. */
export const browserStore: Store = {
  getItem: (k) => { try { return window.localStorage.getItem(k); } catch { return null; } },
  setItem: (k, v) => window.localStorage.setItem(k, v),
  removeItem: (k) => { try { window.localStorage.removeItem(k); } catch { /* storage blocked */ } },
};

const NOTE_MAX = 200;
const TYPES = ['bank', 'nbfc', 'fintech', 'fund', 'other'];
const STATUSES = ['reached', 'talks', 'empanelled'];

const savedKey = (orgId: string) => `finotero:lenderPlans:${orgId}`;
const unmatchedKey = (orgId: string) => `finotero:lenderPlansUnmatched:${orgId}`;

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const oneOf = (v: unknown, allowed: string[]) => (allowed.includes(text(v)) ? text(v) : null);
const day = (v: unknown) => {
  const s = text(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s) ? s : null;
};

const entriesOf = (v: unknown): [string, Record<string, unknown>][] =>
  v && typeof v === 'object'
    ? Object.entries(v).filter((e): e is [string, Record<string, unknown>] => !!e[0].trim() && !!e[1] && typeof e[1] === 'object')
    : [];

/** Null when the text cannot be read, so the caller leaves it alone. Bad fields are dropped, not whole plans. */
export const parseSavedPlans = (raw: string): LenderPlanImportItem[] | null => {
  let saved: { reach?: unknown; target?: unknown } | null;
  try { saved = JSON.parse(raw); } catch { return null; }
  if (!saved || typeof saved !== 'object') return null;
  const base = (lenderName: string, e: Record<string, unknown>) => ({
    lenderName: lenderName.trim(), note: text(e.note).slice(0, NOTE_MAX) || null, addedOn: day(e.at),
  });
  return [
    ...entriesOf(saved.reach).map(([name, e]) => ({
      ...base(name, e), kind: 'later' as const, dueOn: day(e.due), type: null, status: null,
      // A finished plan must not come back as open because its date is unreadable.
      doneOn: e.done ? day(e.done) ?? day(e.at) ?? '1970-01-01' : null,
    })),
    ...entriesOf(saved.target).filter(([, e]) => !e.off).map(([name, e]) => ({
      ...base(name, e), kind: 'target' as const, dueOn: null, type: oneOf(e.type, TYPES), status: oneOf(e.status, STATUSES), doneOn: null,
    })),
  ];
};

const running = new Set<string>();

/**
 * Sends this browser's saved plans to the server, then keeps the old text under a backup key.
 * If sending fails, nothing here changes and the next visit tries again.
 */
export const moveSavedPlans = async (
  orgId: string, store: Store, send: (plans: LenderPlanImportItem[]) => Promise<LenderPlanImportResult>, now = Date.now(),
): Promise<LenderPlanImportResult | null> => {
  const key = savedKey(orgId);
  if (running.has(key)) return null;
  const raw = store.getItem(key);
  const plans = raw ? parseSavedPlans(raw) : null;
  if (!raw || !plans) return null;
  running.add(key);
  try {
    const result = plans.length ? await send(plans) : { imported: 0, alreadyThere: 0, unmatched: [] };
    // Remove first: a full store has room for the backup only once the original is gone.
    store.removeItem(key);
    try {
      store.setItem(`finotero:lenderPlansBackup:${orgId}:${now}`, raw);
      if (result.unmatched.length) store.setItem(unmatchedKey(orgId), JSON.stringify(result.unmatched));
    } catch { /* the plans are on the server; only the local copy is lost */ }
    return result;
  } finally {
    running.delete(key);
  }
};

/** Names the import could not match, kept until dismissed so a reload does not lose them. */
export const readUnmatched = (orgId: string, store: Store): string[] => {
  try {
    const list: unknown = JSON.parse(store.getItem(unmatchedKey(orgId)) ?? '[]');
    return Array.isArray(list) ? list.filter((n): n is string => typeof n === 'string') : [];
  } catch { return []; }
};
export const clearUnmatched = (orgId: string, store: Store) => store.removeItem(unmatchedKey(orgId));
