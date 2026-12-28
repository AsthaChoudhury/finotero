import { describe, expect, it } from 'vitest';
import { buildReminders, dueNowCount, type ReminderRow } from '../src/lib/reminders';

type Input = Parameters<typeof buildReminders>[0];
const NOW = new Date(2026, 11, 27, 12);

const deal = (over = {}) => ({
  id: 'd1', companyId: 'c1', cadence: 'weekly', lastStatusAt: '2026-12-10', createdAt: '2026-11-01',
  renewalDate: null, mandateDate: null, mandateValidityMonths: null, existingLenderId: null, ...over,
});
const file = (over = {}) => ({
  id: 'a1', dealId: 'd1', companyId: 'c1', companyName: 'Acme', lenderName: 'Lender A', status: 'login',
  stageAt: '2026-12-26', loginDate: null, nextAction: null, nextActionDate: null, snoozeUntil: null, ...over,
});
const statusOf = (deals: object[], applications: object[]) => buildReminders({
  companies: [{ id: 'c1', name: 'Acme', entityType: 'private_limited_company' }],
  deals, applications, lenders: [], meetings: [], checklist: [], companyDocs: [],
} as unknown as Input, NOW).filter((r) => r.kind === 'status');

describe('status update reminders', () => {
  it('appear for a chosen cadence with a live file, due from the last update', () => {
    const [r, ...rest] = statusOf([deal()], [file()]);
    expect(rest).toEqual([]);
    expect(r).toMatchObject({ id: 'sd1', due: '2026-12-17', late: -10, sub: 'Acme · 1 live with Lender A · last update 17d ago' });
  });

  it.each(['off', null])('never appear without a cadence (%s)', (cadence) => {
    expect(statusOf([deal({ cadence })], [file()])).toEqual([]);
  });

  it('never appear without a lender file', () => {
    expect(statusOf([deal()], [])).toEqual([]);
  });

  it.each(['disbursed', 'hold', 'rejected', 'custrej'])('never appear when the only file is %s', (status) => {
    expect(statusOf([deal()], [file({ status })])).toEqual([]);
  });

  it('do not count a live file on another deal of the same customer', () => {
    const rows = statusOf([deal(), deal({ id: 'd2' })], [file({ dealId: 'd2' })]);
    expect(rows.map((r) => r.dealId)).toEqual(['d2']);
  });

  it('wait until the cadence has run', () => {
    expect(statusOf([deal({ lastStatusAt: '2026-12-21' })], [file()])).toEqual([]);
    expect(statusOf([deal({ lastStatusAt: '2026-12-20' })], [file()])).toHaveLength(1);
  });

  it('are due today when no update was ever sent', () => {
    expect(statusOf([deal({ lastStatusAt: null })], [file()])[0]).toMatchObject({ due: '2026-12-27', late: 0 });
  });
});

it('counts reminders due today or overdue, not later or undated ones', () => {
  const rows = [-3, 0, 1, null].map((late) => ({ late }) as ReminderRow);
  expect(dueNowCount(rows)).toBe(2);
});
