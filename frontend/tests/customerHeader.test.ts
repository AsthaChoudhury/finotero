import { describe,expect,it } from 'vitest';
import { dealBlock,dealLine } from '../src/lib/customerHeader';

const deal = (over = {}) => ({ amountRequested: 10, productId: 'p', mandateStatus: null, ...over });
const base = {
  deals: [deal()], applications: [], productName: () => 'Term loan', sanctioned: 0, disbursed: 0, docs: { inHand: 0, need: 0 },
};
const texts = (over = {}) => dealLine({ ...base, ...over }).map((i) => i.text);

describe('dealLine', () => {
  it('describes one deal and leaves out what is not on file', () => {
    expect(texts()).toEqual(['₹10 Cr Term loan', 'no lenders yet', 'Mandate due']);
    expect(texts({ deals: [deal({ amountRequested: null })] })[0]).toBe('Term loan');
  });
  it('adds up several deals', () => {
    expect(texts({
      deals: [deal({ mandateStatus: 'signed' }), deal({ amountRequested: 5 })],
      applications: [{ status: 'login' }, { status: 'rejected' }],
      sanctioned: 4, disbursed: 2, docs: { inHand: 3, need: 8 },
    })).toEqual([
      '₹15 Cr across 2 deals', '1 of 2 lender files live', '1 of 2 mandates signed',
      'sanctioned ₹4 Cr', 'disbursed ₹2 Cr', 'docs 3/8',
    ]);
    expect(texts({ deals: [deal({ amountRequested: null }), deal({ amountRequested: null })] })[0]).toBe('2 deals');
  });
  it('says so when there is no deal', () => {
    expect(texts({ deals: [] })).toEqual(['No deals yet']);
  });
});

describe('dealBlock', () => {
  const d = { mandateStatus: null, mandateText: null, mandateSentAt: null, driveFolderUrl: null };
  const live = [{ status: 'login' }];
  it('needs edit rights for everything but the Drive link', () => {
    expect(dealBlock('add', d, [], false)).toBe('Not assigned to you');
    expect(dealBlock('drive', { ...d, driveFolderUrl: 'https://x' }, [], false)).toBeNull();
  });
  it('needs a live file to message lenders or park', () => {
    expect(dealBlock('add', d, [], true)).toBeNull();
    (['file', 'status', 'park'] as const).forEach((a) => {
      expect(dealBlock(a, d, [{ status: 'rejected' }], true)).toBe('No live lender files');
      expect(dealBlock(a, d, live, true)).toBeNull();
    });
  });
  it('offers a mandate only while none exists', () => {
    expect(dealBlock('mandate', d, [], true)).toBeNull();
    expect(dealBlock('mandate', { ...d, mandateStatus: 'sent' }, [], true)).not.toBeNull();
    expect(dealBlock('mandate', { ...d, mandateText: 'letter' }, [], true)).not.toBeNull();
  });
});
