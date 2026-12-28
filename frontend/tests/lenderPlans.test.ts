import { describe, expect, it, vi } from 'vitest';
import { clearUnmatched, moveSavedPlans, parseSavedPlans, readUnmatched } from '../src/lib/lenderPlans';

const KEY = 'finotero:lenderPlans:org1';
const BACKUP = 'finotero:lenderPlansBackup:org1:5';
const store = (init: Record<string, string> = {}) => {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
    removeItem: (k: string) => { data.delete(k); },
  };
};
const ok = { imported: 1, alreadyThere: 0, unmatched: [] as string[] };
const saved = JSON.stringify({ reach: { 'HDFC Bank': { due: '2027-01-05', note: 'LAP', at: '2026-12-01' } }, target: {} });

describe('parseSavedPlans', () => {
  it('converts both lists and leaves out removed targets', () => {
    const raw = JSON.stringify({
      reach: { A: { due: '', note: ' call ', at: '2026-12-01' }, B: { done: '2026-12-10', at: '2026-12-02' } },
      target: { C: { type: 'nbfc', status: 'talks', at: '2026-12-03' }, D: { off: '2026-12-04', at: '2026-12-03' } },
    });
    expect(parseSavedPlans(raw)).toEqual([
      { lenderName: 'A', kind: 'later', dueOn: null, note: 'call', type: null, status: null, doneOn: null, addedOn: '2026-12-01' },
      { lenderName: 'B', kind: 'later', dueOn: null, note: null, type: null, status: null, doneOn: '2026-12-10', addedOn: '2026-12-02' },
      { lenderName: 'C', kind: 'target', dueOn: null, note: null, type: 'nbfc', status: 'talks', doneOn: null, addedOn: '2026-12-03' },
    ]);
  });

  it('drops values the server would refuse, so one bad field cannot block the import', () => {
    const [later, target] = parseSavedPlans(JSON.stringify({
      reach: { A: { due: '2026-02-31', note: 'x'.repeat(300), at: 5 }, ' ': { at: 'x' }, Z: null },
      target: { C: { type: 'casino', status: 'maybe' } },
    }))!;
    expect(later).toMatchObject({ dueOn: null, addedOn: null });
    expect(later.note).toHaveLength(200);
    expect(target).toMatchObject({ lenderName: 'C', type: null, status: null });
  });

  it('keeps a finished plan finished when its date is unreadable', () => {
    expect(parseSavedPlans(JSON.stringify({ reach: { A: { done: 'yes', at: '2026-12-01' } } }))![0].doneOn).toBe('2026-12-01');
  });

  it('returns null for text it cannot read', () => {
    expect(parseSavedPlans('{oops')).toBeNull();
    expect(parseSavedPlans('null')).toBeNull();
  });
});

describe('moveSavedPlans', () => {
  it('sends once, then keeps the old text as a backup', async () => {
    const s = store({ [KEY]: saved });
    const send = vi.fn().mockResolvedValue(ok);
    expect(await moveSavedPlans('org1', s, send, 5)).toEqual(ok);
    expect(await moveSavedPlans('org1', s, send, 6)).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
    expect([...s.data]).toEqual([[BACKUP, saved]]);
  });

  it('leaves everything in place when sending fails, and can try again', async () => {
    const s = store({ [KEY]: saved });
    await expect(moveSavedPlans('org1', s, () => Promise.reject(new Error('offline')))).rejects.toThrow('offline');
    expect([...s.data]).toEqual([[KEY, saved]]);
    expect(await moveSavedPlans('org1', s, async () => ok, 5)).toEqual(ok);
  });

  it('does not send twice when two calls overlap', async () => {
    const s = store({ [KEY]: saved });
    const send = vi.fn().mockResolvedValue(ok);
    await Promise.all([moveSavedPlans('org1', s, send), moveSavedPlans('org1', s, send)]);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('does not touch unreadable data or another organisation', async () => {
    const s = store({ [KEY]: '{oops', 'finotero:lenderPlans:org2': saved });
    const send = vi.fn();
    expect(await moveSavedPlans('org1', s, send)).toBeNull();
    expect(send).not.toHaveBeenCalled();
    expect(s.data.size).toBe(2);
  });

  it('remembers unmatched names until dismissed', async () => {
    const s = store({ [KEY]: saved });
    await moveSavedPlans('org1', s, async () => ({ ...ok, unmatched: ['HDFC Bank'] }), 5);
    expect(readUnmatched('org1', s)).toEqual(['HDFC Bank']);
    clearUnmatched('org1', s);
    expect(readUnmatched('org1', s)).toEqual([]);
  });
});
