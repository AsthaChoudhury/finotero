import { describe, expect, it } from 'vitest';
import { fyStartIso, paidThisFy } from '../src/lib/payouts';

const now = new Date(2026, 11, 28);
const file = (id: string, over = {}) => ({ id, status: 'disbursed', stageAt: null, outcomeDate: null, ...over });
const paid = (applicationId: string, disbursedOn: string) => ({ applicationId, disbursedOn });

describe('fyStartIso', () => {
  it('starts on 1 April', () => {
    expect(fyStartIso(new Date(2027, 2, 31))).toBe('2026-04-01');
    expect(fyStartIso(new Date(2027, 3, 1))).toBe('2027-04-01');
  });
});

describe('paidThisFy', () => {
  it('counts a file sanctioned last year and paid this year', () => {
    expect(paidThisFy([file('a', { outcomeDate: '2026-02-10' })], [paid('a', '2026-04-01')], now).has('a')).toBe(true);
  });

  it('leaves out a file whose tranches were all paid before this year', () => {
    const a = file('a', { outcomeDate: '2026-05-01', stageAt: '2026-05-01T06:00:00Z' });
    expect(paidThisFy([a], [paid('a', '2026-03-31')], now).size).toBe(0);
  });

  it('needs only one tranche this year, in any order', () => {
    expect(paidThisFy([file('a')], [paid('a', '2026-06-01'), paid('a', '2025-12-01')], now).has('a')).toBe(true);
  });

  it('without tranches, goes by the day it was marked disbursed, then the decision date', () => {
    const apps = [
      file('marked', { stageAt: '2026-05-10T06:00:00Z', outcomeDate: '2026-01-05' }),
      file('old', { stageAt: '2026-01-10T06:00:00Z', outcomeDate: '2026-05-05' }),
      file('decided', { outcomeDate: '2026-05-05' }),
      file('undated'),
    ];
    expect([...paidThisFy(apps, [], now)]).toEqual(['marked', 'decided']);
  });

  it('ignores files that are not disbursed', () => {
    expect(paidThisFy([file('a', { status: 'disbpend' })], [paid('a', '2026-06-01')], now).size).toBe(0);
  });
});
