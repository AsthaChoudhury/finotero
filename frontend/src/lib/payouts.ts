import type { ApiApplication, ApiDisbursement } from './queries';
import { localIsoDate } from './date';

/** First day of the financial year (1 April) that `now` falls in. */
export const fyStartIso = (now = new Date()): string =>
  `${now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1}-04-01`;

/**
 * Ids of disbursed files paid out this financial year, going by tranche dates. A file with no
 * tranche on record counts from the day it was marked disbursed, the same rule Overview uses.
 */
export const paidThisFy = (
  apps: Pick<ApiApplication, 'id' | 'status' | 'stageAt' | 'outcomeDate'>[],
  disbursements: Pick<ApiDisbursement, 'applicationId' | 'disbursedOn'>[],
  now = new Date(),
): Set<string> => {
  const start = fyStartIso(now);
  const lastPaid = new Map<string, string>();
  disbursements.forEach((t) => {
    if (t.disbursedOn > (lastPaid.get(t.applicationId) ?? '')) lastPaid.set(t.applicationId, t.disbursedOn);
  });
  const paidOn = (a: (typeof apps)[number]) =>
    lastPaid.get(a.id) ?? (a.stageAt ? localIsoDate(new Date(a.stageAt)) : a.outcomeDate) ?? '';
  return new Set(apps.filter((a) => a.status === 'disbursed' && paidOn(a) >= start).map((a) => a.id));
};
