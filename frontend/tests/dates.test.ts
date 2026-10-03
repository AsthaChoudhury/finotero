import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseWhen } from '../src/lib/assistantParsing';
import { addDays } from '../src/lib/reminders';

// The assistant's "meet Acme 25 dec 4pm" parser. Runs in Asia/Kolkata (see
// vitest.config.ts). "Now" is Saturday 3 Oct 2026, 10:00 IST unless a test
// says otherwise.
const at = (iso: string) => vi.setSystemTime(new Date(iso));

beforeEach(() => {
  vi.useFakeTimers();
  at('2026-10-03T10:00:00+05:30');
});
afterEach(() => vi.useRealTimers());

describe('parseWhen', () => {
  it('reads relative days and times', () => {
    expect(parseWhen('tomorrow 11am')).toEqual({ date: '2026-10-04', time: '11:00' });
    expect(parseWhen('in 2 weeks')).toEqual({ date: '2026-10-17', time: '10:00' });
    expect(parseWhen('monday 3pm')).toEqual({ date: '2026-10-05', time: '15:00' });
    // A bare hour without am/pm before 8 is the afternoon on a work calendar.
    expect(parseWhen('at 4:15')).toEqual({ date: '2026-10-03', time: '16:15' });
    expect(parseWhen('12am')).toEqual({ date: '2026-10-03', time: '00:00' });
    expect(parseWhen('12pm')).toEqual({ date: '2026-10-03', time: '12:00' });
  });

  it('reads an ISO date as-is', () => {
    expect(parseWhen('2026-11-05 at 2pm')).toEqual({ date: '2026-11-05', time: '14:00' });
  });

  it('returns null when there is no date or time', () => {
    expect(parseWhen('call acme about docs')).toBeNull();
    expect(parseWhen('')).toBeNull();
  });

  // BUG-17: dates are built at local midnight and formatted with
  // toISOString(), i.e. in UTC. In India local midnight is 18:30 the day
  // before in UTC, so every explicit date lands one day early.
  it('schedules "25 dec" on 25 December, not the 24th', () => {
    expect(parseWhen('meet acme 25 dec 4pm')).toEqual({ date: '2026-12-25', time: '16:00' });
  });

  it('reads day/month dates in Indian order without shifting them', () => {
    expect(parseWhen('5/11 at 11am')).toEqual({ date: '2026-11-05', time: '11:00' });
    expect(parseWhen('05-11-2026')).toEqual({ date: '2026-11-05', time: '10:00' });
  });

  // Same root cause: before 05:30 IST "today" is still yesterday in UTC.
  it('"today" early in the morning is today', () => {
    at('2026-10-03T02:00:00+05:30');
    expect(parseWhen('today 9am')).toEqual({ date: '2026-10-03', time: '09:00' });
  });

  // "4.30pm" is the common Indian way to write a time. The time regex only
  // knows "4:30pm", so it's dropped and the meeting silently goes in at the
  // 10:00 default.
  it('reads "4.30pm" as a time', () => {
    expect(parseWhen('tomorrow 4.30pm')).toEqual({ date: '2026-10-04', time: '16:30' });
  });

  // new Date(2026, 1, 31) quietly becomes 3 March (2 March once the UTC
  // shift above is applied) — a meeting on a day nobody asked for.
  it('does not turn an impossible date into a different real one', () => {
    expect(parseWhen('31/02')).toBeNull();
  });
});

describe('addDays', () => {
  it('adds calendar days across month and year ends', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-10-03T23:59:00Z', 0)).toBe('2026-10-03');
    expect(addDays('2026-10-10', -10)).toBe('2026-09-30');
  });
});
