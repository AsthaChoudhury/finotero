import { describe, expect, it } from 'vitest';
import { lastActivity, lenderGlance, splitLenderFiles } from '../src/lib/lenderRows';

const file = (id: string, status: string, over = {}) => ({
  id, status, lenderId: id, lenderName: `Lender ${id}`, stageAt: null as string | null, loginDate: null as string | null,
  outcomeDate: null as string | null, loggedAmount: null as number | null, sanctionedAmount: null as number | null, ...over,
});
const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

describe('splitLenderFiles', () => {
  it('puts the most advanced first and keeps parked files apart', () => {
    const r = splitLenderFiles([file('a', 'rejected'), file('b', 'login'), file('c', 'disbursed'), file('d', 'hold'), file('e', 'sanction')]);
    expect(ids(r.active)).toEqual(['c', 'e', 'b']);
    expect(ids(r.parked)).toEqual(['a', 'd']);
  });
  it('breaks ties by latest activity, undated last', () => {
    const r = splitLenderFiles([file('a', 'login'), file('b', 'login', { loginDate: '2026-12-01' }), file('c', 'login', { stageAt: '2026-12-10T08:00:00Z' })]);
    expect(ids(r.active)).toEqual(['c', 'b', 'a']);
  });
});

describe('lastActivity', () => {
  it('takes the latest date, or null', () => {
    expect(lastActivity(file('a', 'login', { loginDate: '2026-12-01', stageAt: '2026-12-05T08:00:00Z' }))).toBe('2026-12-05T08:00:00Z');
    expect(lastActivity(file('a', 'login'))).toBeNull();
  });
});

describe('lenderGlance', () => {
  const tile = (rows: ReturnType<typeof file>[], key: string) => lenderGlance(rows).find((t) => t.key === key);
  it('is empty without files', () => expect(lenderGlance([])).toEqual([]));
  it('counts a lender on two deals once and adds up its files', () => {
    const rows = [
      file('a', 'login', { lenderId: 'x', loggedAmount: 5 }), file('b', 'sanction', { lenderId: 'x', loggedAmount: 3, sanctionedAmount: 2 }),
      file('c', 'rejected', { loggedAmount: 9 }),
    ];
    expect(tile(rows, 'active')).toMatchObject({ value: '1', note: '2 files · 1 declined or on hold' });
    expect(tile(rows, 'best')).toMatchObject({ value: 'Sanction', note: 'Lender b' });
    expect(tile(rows, 'asked')).toMatchObject({ value: '₹8 Cr', note: 'across 2 files' });
    expect(tile(rows, 'sanctioned')).toMatchObject({ value: '₹2 Cr', note: '1 file' });
  });
  it('does not count a file without a lender as a lender', () => {
    expect(tile([file('a', 'login', { lenderId: null })], 'active')).toMatchObject({ value: '0', note: '1 file · 1 with no lender set' });
  });
  it('leaves out figures with nothing on file', () => {
    expect(lenderGlance([file('a', 'hold')]).map((t) => t.key)).toEqual(['active']);
  });
});
