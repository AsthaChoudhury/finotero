import { describe, expect, it } from 'vitest';
import { RECORD_TABS, recordTab } from '../src/lib/recordTabs';

describe('recordTab', () => {
  it('opens each known tab', () => {
    RECORD_TABS.forEach(([k]) => expect(recordTab(k)).toBe(k));
  });
  it('falls back to Overview for a missing or unknown tab', () => {
    expect(recordTab(null)).toBe('overview');
    expect(recordTab('charts')).toBe('overview');
  });
});
