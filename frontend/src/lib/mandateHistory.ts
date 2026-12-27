import type { ApiCommunication, ApiDeal } from './queries';

const STEPS = [
  ['mandateApprovedAt', 'Mandate drafted', ''],
  ['mandateSentAt', 'Mandate sent to customer', 'mandate'],
  ['mandateDate', 'Mandate signed', ''],
  ['mandateFwdAt', 'Mandate forwarded to lender', 'mandate_forward'],
] as const;

type MandateDeal = Pick<ApiDeal, 'id' | 'mandateApprovedAt' | 'mandateSentAt' | 'mandateDate' | 'mandateFwdAt'>;

/** Mandate dates as [date, label]. A step is skipped only when the same deal has a logged message for it. */
export const mandateEvents = (deals: MandateDeal[], messages: Pick<ApiCommunication, 'dealId' | 'kind'>[]): [string, string][] =>
  deals.flatMap((d) => {
    const logged = new Set(messages.filter((m) => m.dealId === d.id).map((m) => m.kind));
    return STEPS.flatMap(([key, label, kind]): [string, string][] => {
      const at = d[key];
      return at && !(kind && logged.has(kind)) ? [[at, label]] : [];
    });
  });
