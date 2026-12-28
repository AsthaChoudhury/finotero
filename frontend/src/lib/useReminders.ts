import { useMemo } from 'react';
import { toMeeting } from './book';
import {
  useAllCompanyDocuments, useApplications, useChecklistItems, useCompanies, useDeals, useLenders, useMeetings,
} from './queries';
import { buildReminders, type ReminderRow } from './reminders';

/** Every reminder, soonest first. Empty until all the data has loaded. Shared by the page and the sidebar count. */
export const useReminders = (): ReminderRow[] => {
  const companies = useCompanies().data;
  const deals = useDeals().data;
  const applications = useApplications().data;
  const lenders = useLenders().data;
  const meetings = useMeetings().data;
  const checklist = useChecklistItems().data;
  const companyDocs = useAllCompanyDocuments().data;

  return useMemo(() => {
    if (!companies || !deals || !applications || !lenders || !meetings || !checklist || !companyDocs) return [];
    const built = buildReminders({
      companies, deals, applications, lenders, meetings: meetings.map(toMeeting), checklist, companyDocs,
    });
    const seen = new Set<string>();
    return built.filter((r) => !seen.has(r.id) && seen.add(r.id));
  }, [companies, deals, applications, lenders, meetings, checklist, companyDocs]);
};
