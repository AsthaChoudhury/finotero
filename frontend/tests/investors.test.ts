import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkInvestor, INVESTOR_KINDS, investorForm, matchInvestors, readInvestor, ticketText, type Investor } from '../src/lib/investors';

const investor = (over: Partial<Investor> = {}): Investor => ({
  id: 'i', version: 1, name: 'Peak', kind: 'EQUITY', ticketMin: 5, ticketMax: 20, industries: ['mfg'], stages: null, notes: null, ...over,
});
const statuses = (v: Investor, ask: number | null, family: 'mfg' | 'services' | 'other' = 'mfg') => checkInvestor(v, { ask, family }).map((c) => c.status);

describe('investors', () => {
  it('keeps the kinds in step with the server', () => {
    const java = readFileSync('../backend/src/main/java/com/finotero/domain/enums/InvestorKind.java', 'utf8');
    INVESTOR_KINDS.forEach(([k]) => expect(java).toContain(k));
    expect(java.match(/\b[A-Z_]{5,}\b/g)).toHaveLength(INVESTOR_KINDS.length);
  });
  it('checks the ticket, both ends included', () => {
    expect([4.99, 5, 20, 20.01].map((ask) => statuses(investor(), ask)[0])).toEqual(['fail', 'pass', 'pass', 'fail']);
    expect(statuses(investor({ ticketMin: null }), 1)[0]).toBe('pass');
    expect(statuses(investor({ ticketMin: null, ticketMax: null }), 1)[0]).toBe('unknown');
    expect(statuses(investor(), null)[0]).toBe('unknown');
  });
  it('checks the industry, and never fails on what is not on file', () => {
    expect(statuses(investor(), 10)[1]).toBe('pass');
    expect(statuses(investor(), 10, 'services')[1]).toBe('fail');
    expect(statuses(investor(), 10, 'other')[1]).toBe('unknown');
    expect(statuses(investor({ industries: [] }), 10)[1]).toBe('unknown');
  });
  it('puts a miss last and the most met first', () => {
    const list = [investor({ name: 'Miss', industries: ['nbfc'] }), investor({ name: 'Unsaid', industries: [], ticketMin: null, ticketMax: null }), investor({ name: 'Both' })];
    expect(matchInvestors(list, { ask: 10, family: 'mfg' }).map((m) => m.investor.name)).toEqual(['Both', 'Unsaid', 'Miss']);
  });
  it('reads the form', () => {
    const { id: _id, version: _version, ...input } = investor();
    expect(readInvestor(investorForm(investor()))).toEqual({ input });
    const form = investorForm(investor());
    for (const bad of [{ name: ' ' }, { kind: '' as const }, { ticketMin: '21' }, { ticketMax: '0' }, { ticketMin: '-1' }, { ticketMax: '1.23456' }]) {
      expect(readInvestor({ ...form, ...bad })).toHaveProperty('problem');
    }
  });
  it('words the ticket', () => {
    expect(ticketText(investor())).toBe('₹5 Cr to ₹20 Cr');
    expect(ticketText(investor({ ticketMax: null }))).toBe('from ₹5 Cr');
    expect(ticketText(investor({ ticketMin: null, ticketMax: 0.5 }))).toBe('up to ₹50 lakh');
  });
});
