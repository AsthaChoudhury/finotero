import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { api, unwrap, errorMessage, type ApiEnvelope } from './api';
import { localIsoDate } from './date';
import {
  fetchCompany, fetchDisbursements, fetchSettings, queryKeys, type ApiApplication, type ApiCompany, type ApiCompanyDocument, type ApiDeal, type ApiLead,
  type ApiLender, type ApiLenderDocument, type ApiUser, type ApiDisbursement, type ApiMeeting, type ApiLenderPlan, type ApiCompanyNote,
  type ApiCompanyFacility, type ApiCompanyProspect, type ApiFinancialYear,
  type ApiSettings, type ApiCreditAnalysis, type ApiProduct, type ApiChecklistItem,
} from './queries';
import type { FacilityInput } from './debt';
import type { FinancialYearInput } from './financials';
import type { Investor, InvestorInput } from './investors';
import type { LenderPolicy, PolicyInput } from './lenderPolicy';
import type { Ask, Highlights, Pitch } from './pitch';
import { showToast } from '../components/shared/Toast';
import { stg } from '../types/pipeline';
import type { EntityType } from '../types/company';
import type { LenderPlanImportItem, LenderPlanImportResult } from './lenderPlans';

const PARK = ['hold', 'rejected', 'custrej'];
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  meeting: ['mandate', ...PARK],
  mandate: ['docs', ...PARK],
  docs: ['login', ...PARK],
  login: ['feedback', 'queries', ...PARK],
  feedback: ['queries', 'pd', ...PARK],
  queries: ['feedback', 'pd', ...PARK],
  pd: ['legal', 'sanction', ...PARK],
  legal: ['sanction', ...PARK],
  sanction: ['ts', ...PARK],
  ts: ['disbpend', ...PARK],
  disbpend: ['disbursed', ...PARK],
  hold: ['meeting', 'mandate', 'docs', 'login', 'feedback', 'queries', 'pd', 'legal', 'sanction', 'ts', 'disbpend', 'rejected', 'custrej'],
};
export const canTransition = (from: string, to: string, holdFrom?: string | null) =>
  from === 'hold' && holdFrom
    ? [holdFrom, 'rejected', 'custrej'].includes(to)
    : (ALLOWED_TRANSITIONS[from] || []).includes(to);

export const numOrNull = (v: string | number | null | undefined): number | null => {
  if (v == null || String(v).trim() === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
export const strOrNull = (v: string | null | undefined): string | null => (v == null || v.trim() === '' ? null : v);

function patchList<T extends { id: string }>(
  qc: ReturnType<typeof useQueryClient>, key: QueryKey, id: string, changes: Partial<T>,
) {
  const prev = qc.getQueryData<T[]>(key);
  if (prev) qc.setQueryData<T[]>(key, prev.map((x) => (x.id === id ? { ...x, ...changes } : x)));
  return () => { if (prev) qc.setQueryData(key, prev); };
}

function patchApp(qc: ReturnType<typeof useQueryClient>, id: string, changes: Partial<ApiApplication>) {
  const undoList = patchList<ApiApplication>(qc, queryKeys.applications, id, changes);
  const prevOne = qc.getQueryData<ApiApplication>(queryKeys.application(id));
  if (prevOne) qc.setQueryData<ApiApplication>(queryKeys.application(id), { ...prevOne, ...changes });
  return () => { undoList(); if (prevOne) qc.setQueryData(queryKeys.application(id), prevOne); };
}

const onFail = (what: string) => (err: unknown) => showToast(`${what}: ${errorMessage(err)}`, 5000);

export interface CompanyInput { name: string; entityType: EntityType; contactEmail: string | null; contactPhone: string | null }

export const useUpdateCompany = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ company, changes }: { company: ApiCompany; changes: Partial<CompanyInput> }) => {
      // The whole record is sent, so start from what is saved now: a stale page must not undo a rename.
      const now = await fetchCompany(company.id);
      const body: CompanyInput = {
        name: now.name, entityType: now.entityType,
        contactEmail: now.contactEmail, contactPhone: now.contactPhone, ...changes,
      };
      return unwrap((await api.put<ApiEnvelope<ApiCompany>>(`/api/v1/companies/${company.id}`, body)).data);
    },
    onMutate: ({ company, changes }) => {
      const prevOne = qc.getQueryData<ApiCompany>(queryKeys.company(company.id));
      qc.setQueryData<ApiCompany>(queryKeys.company(company.id), { ...company, ...changes });
      const undoList = patchList<ApiCompany>(qc, queryKeys.companies, company.id, changes);
      return () => { qc.setQueryData(queryKeys.company(company.id), prevOne); undoList(); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save customer')(err); },
    onSettled: (_d, _e, { company }) => {
      qc.invalidateQueries({ queryKey: queryKeys.company(company.id) });
      qc.invalidateQueries({ queryKey: queryKeys.companies, exact: true });
      qc.invalidateQueries({ queryKey: queryKeys.deals });
    },
  });
};

/** Replaces the customer's former names. */
export const useSetFormerNames = (companyId: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (names: string[]) =>
      unwrap((await api.put<ApiEnvelope<ApiCompany>>(`/api/v1/companies/${companyId}/former-names`, { names })).data),
    onSuccess: (company) => qc.setQueryData(queryKeys.company(companyId), company),
    onError: onFail('Could not save the former names'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.company(companyId) });
      qc.invalidateQueries({ queryKey: queryKeys.companies, exact: true });
    },
  });
};

/** Sets the kind of business; null clears it. */
export const useSetBusinessType = (companyId: string) => {
  const qc = useQueryClient();
  return useMutation({
    scope: { id: `business-type-${companyId}` },
    mutationFn: async (businessType: string | null) =>
      unwrap((await api.put<ApiEnvelope<ApiCompany>>(`/api/v1/companies/${companyId}/business-type`, { businessType })).data),
    onSuccess: (company) => qc.setQueryData(queryKeys.company(companyId), company),
    onError: onFail('Could not save the type of business'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.company(companyId) });
      qc.invalidateQueries({ queryKey: queryKeys.companies, exact: true });
    },
  });
};

/** Year established and external rating. Both are sent each time, so the one not being changed is read from the cache. */
export const useSetCreditProfile = (companyId: string) => {
  const qc = useQueryClient();
  return useMutation({
    scope: { id: `credit-profile-${companyId}` },
    mutationFn: async (changes: Partial<Pick<ApiCompany, 'establishedYear' | 'creditRating'>>) => {
      const now = qc.getQueryData<ApiCompany>(queryKeys.company(companyId)) ?? await fetchCompany(companyId);
      return unwrap((await api.put<ApiEnvelope<ApiCompany>>(`/api/v1/companies/${companyId}/credit-profile`,
        { establishedYear: now.establishedYear, creditRating: now.creditRating, ...changes })).data);
    },
    onSuccess: (company) => qc.setQueryData(queryKeys.company(companyId), company),
    onError: onFail('Could not save'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.company(companyId) });
      qc.invalidateQueries({ queryKey: queryKeys.companies, exact: true });
    },
  });
};

export const useCreateCustomer = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ name, entityType, contactPhone = null, contactEmail = null }: {
      name: string; entityType: EntityType; contactPhone?: string | null; contactEmail?: string | null;
    }) => {
      const company = unwrap((await api.post<ApiEnvelope<ApiCompany>>('/api/v1/companies', {
        name, entityType, contactEmail, contactPhone,
      })).data);
      const settings = qc.getQueryData<ApiSettings>(queryKeys.settings)
        ?? await qc.fetchQuery({ queryKey: queryKeys.settings, queryFn: fetchSettings }).catch(() => undefined);
      const deal = unwrap((await api.post<ApiEnvelope<ApiDeal>>('/api/v1/deals', {
        companyId: company.id, productId: settings?.defaultProductId ?? null,
      })).data);
      return { company, deal };
    },
    onError: onFail('Could not add customer'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.companies });
      qc.invalidateQueries({ queryKey: queryKeys.deals });
    },
  });
};

const dealRequestBody = (d: ApiDeal) => ({
  companyId: d.companyId, existingLenderId: d.existingLenderId, amountRequested: d.amountRequested,
  productId: d.productId, referrer: d.referrer, renewalDate: d.renewalDate, remarks: d.remarks,
  assignedToId: d.assignedToId, mandateDate: d.mandateDate, renewalStatus: d.renewalStatus,
  cadence: d.cadence, lastStatusAt: d.lastStatusAt, mandateStatus: d.mandateStatus,
  mandateFeePct: d.mandateFeePct, mandateValidityMonths: d.mandateValidityMonths, mandateMinFee: d.mandateMinFee,
  mandateTrigger: d.mandateTrigger, mandateExclusive: d.mandateExclusive, mandateText: d.mandateText,
  mandateApprovedAt: d.mandateApprovedAt, mandateSentAt: d.mandateSentAt, mandateFwdAt: d.mandateFwdAt,
});

export const useUpdateDeal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ deal, changes }: { deal: ApiDeal; changes: Partial<ApiDeal> }) => {
      const latest = qc.getQueryData<ApiDeal[]>(queryKeys.deals)?.find((x) => x.id === deal.id) ?? deal;
      const body = dealRequestBody({ ...latest, ...changes });
      return unwrap((await api.put<ApiEnvelope<ApiDeal>>(`/api/v1/deals/${deal.id}`, body)).data);
    },
    onMutate: ({ deal, changes }) => patchList<ApiDeal>(qc, queryKeys.deals, deal.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save deal')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.deals }),
  });
};

type AppEditable = Pick<ApiApplication, 'lenderRemarks' | 'loggedAmount' | 'sanctionedAmount' | 'nextAction' | 'nextActionDate' | 'snoozeUntil' | 'lenderId' | 'productId'>;

export const useUpdateApplication = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ app, changes }: { app: ApiApplication; changes: Partial<AppEditable> }) => {
      const latest = qc.getQueryData<ApiApplication>(queryKeys.application(app.id))
        ?? qc.getQueryData<ApiApplication[]>(queryKeys.applications)?.find((x) => x.id === app.id) ?? app;
      const m = { ...latest, ...changes };
      const body: AppEditable = {
        lenderRemarks: m.lenderRemarks, loggedAmount: m.loggedAmount, sanctionedAmount: m.sanctionedAmount,
        nextAction: m.nextAction, nextActionDate: m.nextActionDate, snoozeUntil: m.snoozeUntil,
        lenderId: m.lenderId, productId: m.productId,
      };
      return unwrap((await api.put<ApiEnvelope<ApiApplication>>(`/api/v1/applications/${app.id}`, body)).data);
    },
    onMutate: ({ app, changes }) => patchApp(qc, app.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save file')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.applications }),
  });
};

/** Why the lender said no, on a rejected file. An empty list clears it. */
export const useSetDecline = (id: string) => {
  const qc = useQueryClient();
  const mutationKey = ['decline', id];
  return useMutation({
    mutationKey,
    scope: { id: `decline-${id}` },
    mutationFn: async ({ reasons, note }: { reasons: string[]; note: string | null }) =>
      unwrap((await api.put<ApiEnvelope<ApiApplication>>(`/api/v1/applications/${id}/decline`, { reasons, note })).data),
    onMutate: async ({ reasons, note }) => {
      // A list already being read would arrive with the old reasons, and the next tick would build on those.
      await qc.cancelQueries({ queryKey: queryKeys.applications });
      patchApp(qc, id, { declineReasons: reasons, declineNote: note });
    },
    onError: onFail('Could not save the reasons'),
    // Reading it back between two quick ticks would undo the second one on screen.
    onSettled: () => { if (qc.isMutating({ mutationKey }) === 1) return qc.invalidateQueries({ queryKey: queryKeys.applications }); },
  });
};

export const useChangeApplicationStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ app, to, reason }: { app: ApiApplication; to: string; reason?: string }) => {
      if (!canTransition(app.status, to, app.holdFromStatus)) {
        throw new Error(`Can't move from ${stg(app.status).name} to ${stg(to).name}`);
      }
      return unwrap((await api.patch<ApiEnvelope<ApiApplication>>(`/api/v1/applications/${app.id}/status`, {
        newStatus: to.toUpperCase(), reason: reason ?? null,
      })).data);
    },
    onMutate: ({ app, to }) => (canTransition(app.status, to, app.holdFromStatus)
      ? patchApp(qc, app.id, { status: to, stageAt: new Date().toISOString() })
      : undefined),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not change stage')(err); },
    onSuccess: async (saved, { app, to }) => {
      if (to !== 'disbursed') return;
      const amount = Number(saved.sanctionedAmount ?? app.sanctionedAmount ?? saved.loggedAmount ?? app.loggedAmount) || 0;
      const tranches = qc.getQueryData<ApiDisbursement[]>(queryKeys.disbursements)
        ?? await qc.fetchQuery({ queryKey: queryKeys.disbursements, queryFn: fetchDisbursements });
      if (!amount || (tranches ?? []).some((d) => d.applicationId === app.id)) return;
      try {
        await api.post(`/api/v1/applications/${app.id}/disbursements`, {
          disbursedOn: localIsoDate(), amount, reference: null,
        });
      } catch (err) {
        onFail('Marked disbursed, but the tranche wasn’t recorded')(err);
      }
      qc.invalidateQueries({ queryKey: queryKeys.disbursements });
    },
    onSettled: (_data, _err, { to }) => {
      qc.invalidateQueries({ queryKey: queryKeys.applications });
      if (to === 'docs') {
        [4000, 12000].forEach((ms) => setTimeout(() => qc.invalidateQueries({ queryKey: queryKeys.deals, exact: true }), ms));
      }
    },
  });
};

export const useSetCompanyDocumentStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ companyId, checklistItemId, status, existing, source, driveFileUrl }: {
      companyId: string; checklistItemId: string; status: string; existing?: ApiCompanyDocument;
      source?: string | null; driveFileUrl?: string | null;
    }) => {
      const nextSource = source !== undefined ? source : (existing?.source ?? null);
      const nextUrl = driveFileUrl !== undefined ? driveFileUrl : (existing?.driveFileUrl ?? null);
      return unwrap((await api.put<ApiEnvelope<ApiCompanyDocument>>(
        `/api/v1/companies/${companyId}/documents/${checklistItemId}`,
        {
          status: status.toUpperCase(),
          source: nextSource ? nextSource.toUpperCase() : null,
          driveFileId: existing?.driveFileId ?? null,
          driveFileUrl: nextUrl || null,
        },
      )).data);
    },
    onMutate: ({ companyId, status, existing, source, driveFileUrl }) => {
      if (!existing) return undefined;
      const patch: Partial<ApiCompanyDocument> = {
        status,
        ...(source !== undefined ? { source } : {}),
        ...(driveFileUrl !== undefined ? { driveFileUrl } : {}),
      };
      const undoOne = patchList<ApiCompanyDocument>(qc, queryKeys.companyDocuments(companyId), existing.id, patch);
      const undoAll = patchList<ApiCompanyDocument>(qc, queryKeys.allCompanyDocuments, existing.id, patch);
      return () => { undoOne(); undoAll(); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not update document')(err); },
    onSettled: (_d, _e, { companyId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.companyDocuments(companyId) });
      qc.invalidateQueries({ queryKey: queryKeys.allCompanyDocuments });
    },
  });
};

type LeadEditable = Pick<ApiLead, 'name' | 'companyName' | 'phone' | 'email' | 'source' | 'productId' | 'stage' | 'assignedToId' | 'note' | 'nextAt' | 'convertedDealId'>;
const leadRequestBody = (l: LeadEditable) => ({
  name: l.name, companyName: l.companyName, phone: l.phone, email: l.email, source: l.source,
  productId: l.productId, stage: l.stage.toUpperCase(), assignedToId: l.assignedToId,
  note: l.note, nextAt: l.nextAt, convertedDealId: l.convertedDealId,
});

const putLead = async (qc: ReturnType<typeof useQueryClient>, lead: ApiLead, changes: Partial<LeadEditable>) => {
  const latest = qc.getQueryData<ApiLead[]>(queryKeys.leads)?.find((x) => x.id === lead.id) ?? lead;
  return unwrap((await api.put<ApiEnvelope<ApiLead>>(`/api/v1/leads/${lead.id}`, leadRequestBody({ ...latest, ...changes }))).data);
};

export const useUpdateLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ lead, changes }: { lead: ApiLead; changes: Partial<LeadEditable> }) => putLead(qc, lead, changes),
    onMutate: ({ lead, changes }) => patchList<ApiLead>(qc, queryKeys.leads, lead.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save lead')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.leads, exact: true }),
  });
};

export const useCreateLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (lead: Omit<LeadEditable, 'convertedDealId'>) =>
      unwrap((await api.post<ApiEnvelope<ApiLead>>('/api/v1/leads', leadRequestBody({ ...lead, convertedDealId: null }))).data),
    onError: onFail('Could not add lead'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.leads, exact: true }),
  });
};

export const useProposeLeadChange = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, stage, note, nextAt, reason }: {
      leadId: string; stage?: string | null; note?: string | null; nextAt?: string | null; reason?: string | null;
    }) => unwrap((await api.post(`/api/v1/leads/${leadId}/change-requests`, {
      stage: stage ? stage.toUpperCase() : null, note: note ?? null, nextAt: nextAt ?? null, reason: reason || null,
    })).data),
    onSuccess: () => showToast('Sent to an admin for approval'),
    onError: onFail('Could not send change'),
    onSettled: (_d, _e, { leadId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.leadChangeRequests(leadId) });
      qc.invalidateQueries({ queryKey: queryKeys.pendingLeadChangeRequests });
    },
  });
};

export const useDecideLeadChange = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ requestId, approve }: { requestId: string; leadId: string; approve: boolean }) =>
      unwrap((await api.post(`/api/v1/lead-change-requests/${requestId}/decide`, { approve })).data),
    onError: onFail('Could not record decision'),
    onSettled: (_d, _e, { leadId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.pendingLeadChangeRequests });
      qc.invalidateQueries({ queryKey: queryKeys.leadChangeRequests(leadId) });
      qc.invalidateQueries({ queryKey: queryKeys.leads, exact: true });
    },
  });
};

export const useConvertLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lead, entityType }: { lead: ApiLead; entityType: EntityType }) =>
      unwrap((await api.post<ApiEnvelope<{ companyId: string; dealId: string; lead: ApiLead }>>(
        `/api/v1/leads/${lead.id}/convert`, { entityType },
      )).data),
    onError: onFail('Could not convert lead'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.leads, exact: true });
      qc.invalidateQueries({ queryKey: queryKeys.companies });
      qc.invalidateQueries({ queryKey: queryKeys.deals });
    },
  });
};

export const useCreateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; email: string; role: ApiUser['role']; temporaryPassword: string }) =>
      unwrap((await api.post<ApiEnvelope<ApiUser>>('/api/v1/users', body)).data),
    onSuccess: (u) => showToast(`${u.name} added — share the temporary password with them`),
    onError: onFail('Could not add user'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.users }),
  });
};

export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ user, changes }: { user: ApiUser; changes: Partial<Pick<ApiUser, 'name' | 'role' | 'isActive'>> }) => {
      const m = { ...user, ...changes };
      return unwrap((await api.put<ApiEnvelope<ApiUser>>(`/api/v1/users/${user.id}`, {
        name: m.name, role: m.role, isActive: m.isActive,
      })).data);
    },
    onMutate: ({ user, changes }) => patchList<ApiUser>(qc, queryKeys.users, user.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not update user')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.users }),
  });
};

export const useResetUserPassword = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ userId, temporaryPassword }: { userId: string; temporaryPassword: string }) =>
      unwrap((await api.post<ApiEnvelope<null>>(`/api/v1/users/${userId}/reset-password`, { temporaryPassword })).data),
    onSuccess: () => showToast('Password reset — share the temporary password with them'),
    onError: onFail('Could not reset password'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.users }),
  });
};

const lenderRequestBody = (l: ApiLender) => ({
  name: l.name, spoc: l.spoc, email: l.email, payoutPct: l.payoutPct, agrStatus: l.agrStatus,
  agreementText: l.agreementText, agrDate: l.agrDate, agrValidityM: l.agrValidityM,
  approvedAt: l.approvedAt, sentAt: l.sentAt, liveAt: l.liveAt,
});

export const useUpdateLenderContact = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lender, changes }: { lender: ApiLender; changes: Partial<Pick<ApiLender, 'spoc' | 'email'>> }) => {
      const latest = qc.getQueryData<ApiLender[]>(queryKeys.lenders)?.find((x) => x.id === lender.id) ?? lender;
      const next = { spoc: latest.spoc, email: latest.email, ...changes };
      return unwrap((await api.patch<ApiEnvelope<ApiLender>>(`/api/v1/lenders/${lender.id}/contact`, next)).data);
    },
    onMutate: ({ lender, changes }) => patchList<ApiLender>(qc, queryKeys.lenders, lender.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save the contact')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenders }),
  });
};

export const useUpdateLender = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lender, changes }: { lender: ApiLender; changes: Partial<ApiLender> }) => {
      const latest = qc.getQueryData<ApiLender[]>(queryKeys.lenders)?.find((x) => x.id === lender.id) ?? lender;
      return unwrap((await api.put<ApiEnvelope<ApiLender>>(`/api/v1/lenders/${lender.id}`, lenderRequestBody({ ...latest, ...changes }))).data);
    },
    onMutate: ({ lender, changes }) => patchList<ApiLender>(qc, queryKeys.lenders, lender.id, changes),
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save lender')(err); },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.lenders });
      qc.invalidateQueries({ queryKey: queryKeys.applications });
      qc.invalidateQueries({ queryKey: queryKeys.lenderPlans });
    },
  });
};

export const useSetLenderDocumentStatus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ lenderId, checklistItemId, status, existing }: {
      lenderId: string; checklistItemId: string; status: string; existing?: ApiLenderDocument;
    }) => unwrap((await api.put<ApiEnvelope<ApiLenderDocument>>(
      `/api/v1/lenders/${lenderId}/documents/${checklistItemId}`,
      {
        status: status.toUpperCase(), source: existing?.source ?? null,
        driveFileId: existing?.driveFileId ?? null, driveFileUrl: existing?.driveFileUrl ?? null,
      },
    )).data),
    onMutate: ({ status, existing }) =>
      existing ? patchList<ApiLenderDocument>(qc, queryKeys.allLenderDocuments, existing.id, { status }) : undefined,
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not update document')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.allLenderDocuments }),
  });
};

export const useCreateLender = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (name: string) =>
      unwrap((await api.post<ApiEnvelope<ApiLender>>('/api/v1/lenders', { name: name.trim() })).data),
    onError: onFail('Could not add lender'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenders }),
  });
};

export const useLogFiles = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ dealId, productId, lenders, loggedAmount }: {
      dealId: string; productId: string; lenders: Pick<ApiLender, 'id' | 'name'>[]; loggedAmount: number | null;
    }) => {
      const results = await Promise.allSettled(lenders.map((l) =>
        api.post<ApiEnvelope<ApiApplication>>('/api/v1/applications', { dealId, lenderId: l.id, productId, loggedAmount })));
      const failed = results.flatMap((r, i) => (r.status === 'rejected' ? [{ lender: lenders[i].name, error: errorMessage(r.reason) }] : []));
      return { created: results.length - failed.length, failed };
    },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.applications }),
  });
};

export const useAddDisbursement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ applicationId, disbursedOn, amount, reference }: {
      applicationId: string; disbursedOn: string; amount: number; reference: string | null;
    }) => unwrap((await api.post<ApiEnvelope<ApiDisbursement>>(
      `/api/v1/applications/${applicationId}/disbursements`, { disbursedOn, amount, reference },
    )).data),
    onError: onFail('Could not record disbursement'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.disbursements }),
  });
};

export const useDeleteDisbursement = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/disbursements/${id}`); },
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiDisbursement[]>(queryKeys.disbursements);
      if (prev) qc.setQueryData(queryKeys.disbursements, prev.filter((d) => d.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.disbursements, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not remove disbursement')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.disbursements }),
  });
};

export interface MeetingInput {
  title: string; meetingAt: string; kind: ApiMeeting['kind']; note: string | null; link: string | null;
  dealId: string | null; lenderId: string | null;
}

export const useCreateMeeting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: MeetingInput) => unwrap((await api.post<ApiEnvelope<ApiMeeting>>('/api/v1/meetings', m)).data),
    onError: onFail('Could not schedule'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.meetings }),
  });
};

export const useUpdateMeeting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, m }: { id: string; m: MeetingInput }) =>
      unwrap((await api.put<ApiEnvelope<ApiMeeting>>(`/api/v1/meetings/${id}`, m)).data),
    onError: onFail('Could not save the meeting'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.meetings }),
  });
};

export const useDeleteMeeting = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/meetings/${id}`); },
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiMeeting[]>(queryKeys.meetings);
      if (prev) qc.setQueryData(queryKeys.meetings, prev.filter((m) => m.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.meetings, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not remove')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.meetings }),
  });
};

/** Plan edits run one at a time, so two quick changes cannot reach the server in the wrong order. */
const PLAN_SCOPE = { id: 'lender-plans' };

export const useSaveLenderPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    scope: PLAN_SCOPE,
    mutationFn: async (p: Pick<ApiLenderPlan, 'lenderId' | 'kind' | 'dueOn' | 'note'>) =>
      unwrap((await api.post<ApiEnvelope<ApiLenderPlan>>('/api/v1/lender-plans', p)).data),
    onError: onFail('Could not save the plan'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPlans }),
  });
};

export const useUpdateLenderPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    scope: PLAN_SCOPE,
    mutationFn: async ({ plan, changes }: {
      plan: ApiLenderPlan; changes: Partial<Pick<ApiLenderPlan, 'dueOn' | 'note' | 'type' | 'status' | 'doneOn'>>;
    }) => {
      const latest = qc.getQueryData<ApiLenderPlan[]>(queryKeys.lenderPlans)?.find((p) => p.id === plan.id) ?? plan;
      const { dueOn, note, type, status, doneOn } = { ...latest, ...changes };
      return unwrap((await api.put<ApiEnvelope<ApiLenderPlan>>(`/api/v1/lender-plans/${plan.id}`,
        { dueOn, note, type, status, doneOn })).data);
    },
    onMutate: async ({ plan, changes }) => {
      await qc.cancelQueries({ queryKey: queryKeys.lenderPlans });
      return patchList<ApiLenderPlan>(qc, queryKeys.lenderPlans, plan.id, changes);
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save the plan')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPlans }),
  });
};

export const useDeleteLenderPlan = () => {
  const qc = useQueryClient();
  return useMutation({
    scope: PLAN_SCOPE,
    mutationFn: async (id: string) => { await api.delete(`/api/v1/lender-plans/${id}`); },
    onMutate: async (id) => {
      await qc.cancelQueries({ queryKey: queryKeys.lenderPlans });
      const prev = qc.getQueryData<ApiLenderPlan[]>(queryKeys.lenderPlans);
      if (prev) qc.setQueryData(queryKeys.lenderPlans, prev.filter((p) => p.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.lenderPlans, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not remove')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPlans }),
  });
};

export const useImportLenderPlans = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (plans: LenderPlanImportItem[]) =>
      unwrap((await api.post<ApiEnvelope<LenderPlanImportResult>>('/api/v1/lender-plans/import', { plans })).data),
    onError: onFail('Could not move the plans saved in this browser. They are still here and will be tried again'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPlans }),
  });
};

/** Star changes run one at a time and show at once. The list is only read back after the last one. */
const STARS_KEY = ['company-stars', 'change'];

function useStarMutation<V>(send: (v: V) => Promise<unknown>, apply: (stars: string[], v: V) => string[], failed: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationKey: STARS_KEY,
    scope: { id: 'company-stars' },
    mutationFn: send,
    onMutate: async (v: V) => {
      await qc.cancelQueries({ queryKey: queryKeys.companyStars });
      const prev = qc.getQueryData<string[]>(queryKeys.companyStars);
      if (prev) qc.setQueryData(queryKeys.companyStars, apply(prev, v));
      return () => { if (prev) qc.setQueryData(queryKeys.companyStars, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail(failed)(err); },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: STARS_KEY }) === 1) qc.invalidateQueries({ queryKey: queryKeys.companyStars });
    },
  });
}

export const useToggleStar = () => useStarMutation(
  ({ companyId, on }: { companyId: string; on: boolean }) =>
    (on ? api.put(`/api/v1/company-stars/${companyId}`) : api.delete(`/api/v1/company-stars/${companyId}`)),
  (stars, { companyId, on }) => {
    const rest = stars.filter((id) => id !== companyId);
    return on ? [...rest, companyId] : rest;
  },
  'Could not change the star',
);

export const useSaveStarOrder = () => useStarMutation(
  (companyIds: string[]) => api.put('/api/v1/company-stars/order', { companyIds }),
  (_stars, companyIds) => companyIds,
  'Could not save the order',
);

const COMPANY_LISTS = {
  notes: queryKeys.companyNotes, prospects: queryKeys.companyProspects, facilities: queryKeys.companyFacilities,
  financials: queryKeys.financialYears,
};

/** Changes to one customer's list run one at a time. Each returns the whole list, which replaces the cached one. */
function useCompanyListMutation<T, V>(
  list: keyof typeof COMPANY_LISTS, companyId: string, send: (url: string, v: V) => Promise<{ data: ApiEnvelope<T[]> }>, failed: string,
) {
  const qc = useQueryClient();
  const key = COMPANY_LISTS[list](companyId);
  return useMutation({
    scope: { id: `company-${list}-${companyId}` },
    mutationFn: async (v: V) => unwrap((await send(`/api/v1/companies/${companyId}/${list}`, v)).data),
    onSuccess: async (rows) => {
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData(key, rows);
    },
    onError: (err) => { onFail(failed)(err); qc.invalidateQueries({ queryKey: key }); },
  });
}

const useNoteMutation = <V>(companyId: string, send: (url: string, v: V) => Promise<{ data: ApiEnvelope<ApiCompanyNote[]> }>, failed: string) =>
  useCompanyListMutation<ApiCompanyNote, V>('notes', companyId, send, failed);
const useProspectMutation = <V>(companyId: string, send: (url: string, v: V) => Promise<{ data: ApiEnvelope<ApiCompanyProspect[]> }>, failed: string) =>
  useCompanyListMutation<ApiCompanyProspect, V>('prospects', companyId, send, failed);

export const useAddProspect = (companyId: string) => useProspectMutation(
  companyId, (url, p: Omit<ApiCompanyProspect, 'id'>) => api.post(url, p), 'Could not add the name',
);

export const useUpdateProspect = (companyId: string) => useProspectMutation(
  companyId, (url, { id, ...p }: ApiCompanyProspect) => api.put(`${url}/${id}`, p), 'Could not save the change',
);

export const useDeleteProspect = (companyId: string) => useProspectMutation(
  companyId, (url, id: string) => api.delete(`${url}/${id}`), 'Could not remove the name',
);

const useFacilityMutation = <V>(companyId: string, send: (url: string, v: V) => Promise<{ data: ApiEnvelope<ApiCompanyFacility[]> }>, failed: string) =>
  useCompanyListMutation<ApiCompanyFacility, V>('facilities', companyId, send, failed);

/** Adds the loan, or changes it when it has an id. */
export const useSaveFacility = (companyId: string) => useFacilityMutation(
  companyId, (url, { id, input }: { id?: string; input: FacilityInput }) => (id ? api.put(`${url}/${id}`, input) : api.post(url, input)),
  'Could not save the loan',
);

export const useDeleteFacility = (companyId: string) => useFacilityMutation(
  companyId, (url, id: string) => api.delete(`${url}/${id}`), 'Could not remove the loan',
);

const useYearMutation = <V>(companyId: string, send: (url: string, v: V) => Promise<{ data: ApiEnvelope<ApiFinancialYear[]> }>, failed: string) =>
  useCompanyListMutation<ApiFinancialYear, V>('financials', companyId, send, failed);

/** Adds the year, or changes it when it has an id. */
export const useSaveFinancialYear = (companyId: string) => useYearMutation(
  companyId, (url, { id, input }: { id?: string; input: FinancialYearInput }) => (id ? api.put(`${url}/${id}`, input) : api.post(url, input)),
  'Could not save the year',
);

export const useDeleteFinancialYear = (companyId: string) => useYearMutation(
  companyId, (url, id: string) => api.delete(`${url}/${id}`), 'Could not remove the year',
);

function usePitchMutation<V>(companyId: string, send: (url: string, v: V, now: Pitch) => Promise<{ data: ApiEnvelope<Pitch> } | null>, failed: string) {
  const qc = useQueryClient();
  const key = queryKeys.pitch(companyId);
  return useMutation({
    scope: { id: `company-pitch-${companyId}` },
    mutationFn: async (v: V) => {
      const now = qc.getQueryData<Pitch>(key);
      if (!now) throw new Error('Still loading. Try again in a moment.');
      const res = await send(`/api/v1/companies/${companyId}/pitch`, v, now);
      return res ? unwrap(res.data) : now;
    },
    onSuccess: async (pitch) => {
      await qc.cancelQueries({ queryKey: key });
      qc.setQueryData(key, pitch);
    },
    onError: (err) => { onFail(failed)(err); qc.invalidateQueries({ queryKey: key }); },
  });
}

/** Takes a change, applied to the latest saved highlights when its turn comes. Null from the change saves nothing. */
export const useSaveHighlights = (companyId: string) => usePitchMutation(
  companyId, async (url, change: (now: Highlights) => Highlights | null, now) => {
    const next = change(now.highlights);
    return next && api.put(`${url}/highlights`, next);
  }, 'Could not save the highlights',
);

export const useSaveAsk = (companyId: string) => usePitchMutation(
  companyId, (url, ask: Ask) => api.put(`${url}/ask`, ask), 'Could not save the ask',
);

export const useAddCompanyNote = (companyId: string) => useNoteMutation(
  companyId, (url, note: { text: string; pinned: boolean }) => api.post(url, note), 'Could not add the note',
);

export const usePinCompanyNote = (companyId: string) => useNoteMutation(
  companyId, (url, { id, on }: { id: string; on: boolean }) => (on ? api.put(`${url}/${id}/pin`) : api.delete(`${url}/${id}/pin`)),
  'Could not change the pin',
);

export const useDeleteCompanyNote = (companyId: string) => useNoteMutation(
  companyId, (url, id: string) => api.delete(`${url}/${id}`), 'Could not delete the note',
);

export const useUpdateSettings = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: Omit<ApiSettings, 'updatedAt'>) =>
      unwrap((await api.put<ApiEnvelope<ApiSettings>>('/api/v1/settings', s)).data),
    onMutate: (s) => {
      const prev = qc.getQueryData<ApiSettings>(queryKeys.settings);
      qc.setQueryData(queryKeys.settings, { ...prev, ...s });
      return () => { if (prev) qc.setQueryData(queryKeys.settings, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not save settings')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.settings }),
  });
};

type AnalysisBody = Pick<ApiCreditAnalysis, 'name' | 'dealId' | 'parsedData' | 'computed' | 'insights' | 'badCount' | 'warnCount'>;
export const useSaveCreditAnalysis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (a: AnalysisBody) =>
      unwrap((await api.post<ApiEnvelope<ApiCreditAnalysis>>('/api/v1/credit-analyses', a)).data),
    onError: onFail('Could not save this read'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.creditAnalyses }),
  });
};

export const useUpdateCreditAnalysis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, a }: { id: string; a: AnalysisBody }) =>
      unwrap((await api.put<ApiEnvelope<ApiCreditAnalysis>>(`/api/v1/credit-analyses/${id}`, a)).data),
    onError: onFail('Could not save'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.creditAnalyses }),
  });
};

export const useDeleteCreditAnalysis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/credit-analyses/${id}`); },
    onError: onFail('Could not delete this read'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.creditAnalyses }),
  });
};

export const useSaveProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, code, name, isActive }: { id?: string; code: string; name: string; isActive: boolean }) => {
      const body = { code: code.trim(), name: name.trim(), isActive };
      return unwrap((await (id
        ? api.put<ApiEnvelope<ApiProduct>>(`/api/v1/products/${id}`, body)
        : api.post<ApiEnvelope<ApiProduct>>('/api/v1/products', body))).data);
    },
    onError: onFail('Could not save product'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.products }),
  });
};

export const useDeleteLender = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/lenders/${id}`); },
    onError: onFail('Could not remove lender'),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.lenders });
      qc.invalidateQueries({ queryKey: queryKeys.applications });
      qc.invalidateQueries({ queryKey: queryKeys.lenderPlans });
    },
  });
};

export const useSaveChecklistItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...item }: Partial<Pick<ApiChecklistItem, 'id' | 'phase'>> & Omit<ApiChecklistItem, 'id' | 'isActive' | 'phase'>) => {
      const body = { ...item, isActive: true };
      return unwrap((await (id
        ? api.put<ApiEnvelope<ApiChecklistItem>>(`/api/v1/doc-checklist-items/${id}`, body)
        : api.post<ApiEnvelope<ApiChecklistItem>>('/api/v1/doc-checklist-items', body))).data);
    },
    onError: onFail('Could not save checklist item'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.checklistItems }),
  });
};

export const useDeleteChecklistItem = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/doc-checklist-items/${id}`); },
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiChecklistItem[]>(queryKeys.checklistItems);
      if (prev) qc.setQueryData(queryKeys.checklistItems, prev.filter((i) => i.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.checklistItems, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not remove checklist item')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.checklistItems }),
  });
};

const refreshBook = (qc: ReturnType<typeof useQueryClient>) => {
  [queryKeys.companies, queryKeys.deals, queryKeys.applications, queryKeys.disbursements, queryKeys.meetings]
    .forEach((queryKey) => qc.invalidateQueries({ queryKey, exact: true }));
};

export const useDeleteApplication = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/applications/${id}`); },
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiApplication[]>(queryKeys.applications);
      if (prev) qc.setQueryData(queryKeys.applications, prev.filter((a) => a.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.applications, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not delete file')(err); },
    onSettled: (_d, _e, id) => {
      refreshBook(qc);
      qc.invalidateQueries({ queryKey: queryKeys.application(id), refetchType: 'none' });
    },
  });
};

export const useDeleteDeal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/deals/${id}`); },
    onError: onFail('Could not delete deal'),
    onSettled: () => refreshBook(qc),
  });
};

export const useDeleteCompany = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/companies/${id}`); },
    onError: onFail('Could not delete customer'),
    onSettled: (_d, _e, id) => {
      refreshBook(qc);
      qc.invalidateQueries({ queryKey: queryKeys.company(id), refetchType: 'none' });
      qc.invalidateQueries({ queryKey: queryKeys.allCompanyDocuments, exact: true });
    },
  });
};

export const useSaveLenderPolicy = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ policy, input }: { policy?: LenderPolicy; input: PolicyInput }) =>
      unwrap((policy
        ? await api.put<ApiEnvelope<LenderPolicy>>(`/api/v1/lender-policies/${policy.id}`, { ...input, version: policy.version })
        : await api.post<ApiEnvelope<LenderPolicy>>('/api/v1/lender-policies', input)).data),
    onError: onFail('Could not save the policy'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPolicies }),
  });
};

export const useDeleteLenderPolicy = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/lender-policies/${id}`); },
    onError: onFail('Could not remove the policy'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.lenderPolicies }),
  });
};

export const useSaveInvestor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ investor, input }: { investor?: Investor; input: InvestorInput }) =>
      unwrap((investor
        ? await api.put<ApiEnvelope<Investor>>(`/api/v1/investors/${investor.id}`, { ...input, version: investor.version })
        : await api.post<ApiEnvelope<Investor>>('/api/v1/investors', input)).data),
    onError: onFail('Could not save the investor'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.investors }),
  });
};

export const useDeleteInvestor = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/investors/${id}`); },
    onError: onFail('Could not remove the investor'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.investors }),
  });
};

/** Folds `sourceId` into `targetId`. Nearly every list can change, so everything is read again. */
export const useMergeCompanies = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ targetId, sourceId }: { targetId: string; sourceId: string }) =>
      unwrap((await api.post<ApiEnvelope<ApiCompany>>(`/api/v1/companies/${targetId}/merge`, { sourceId })).data),
    onError: onFail('Could not merge the customers'),
    onSettled: () => { qc.invalidateQueries(); },
  });
};

export const useDeleteLead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => { await api.delete(`/api/v1/leads/${id}`); },
    onMutate: (id) => {
      const prev = qc.getQueryData<ApiLead[]>(queryKeys.leads);
      if (prev) qc.setQueryData(queryKeys.leads, prev.filter((l) => l.id !== id));
      return () => { if (prev) qc.setQueryData(queryKeys.leads, prev); };
    },
    onError: (err, _v, rollback) => { rollback?.(); onFail('Could not delete lead')(err); },
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.leads }),
  });
};

export const useCreateDeal = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (d: {
      companyId: string; productId: string | null; amountRequested: number | null; referrer: string | null;
      existingLenderId: string | null; assignedToId: string | null;
    }) => unwrap((await api.post<ApiEnvelope<ApiDeal>>('/api/v1/deals', d)).data),
    onError: onFail('Could not add deal'),
    onSettled: () => qc.invalidateQueries({ queryKey: queryKeys.deals, exact: true }),
  });
};

const useOwnership = (path: 'claim' | 'release', what: string) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dealId: string) =>
      unwrap((await api.post<ApiEnvelope<ApiDeal>>(`/api/v1/deals/${dealId}/${path}`)).data),
    onSuccess: (deal) => {
      qc.setQueryData<ApiDeal[]>(queryKeys.deals, (prev) => prev?.map((d) => (d.id === deal.id ? deal : d)));
    },
    onError: onFail(`Could not ${what}`),
    onSettled: () => {
      qc.invalidateQueries({ queryKey: queryKeys.deals, exact: true });
      qc.invalidateQueries({ queryKey: queryKeys.applications, exact: true });
      qc.invalidateQueries({ queryKey: queryKeys.disbursements, exact: true });
    },
  });
};
export const useSyncDrive = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      unwrap((await api.post<ApiEnvelope<{ updated: number }>>('/api/v1/deals/drive/sync')).data),
    onSuccess: ({ updated }) => {
      showToast(updated ? `${updated} document${updated === 1 ? '' : 's'} received from Drive` : 'No new files on Drive');
      qc.invalidateQueries({ queryKey: queryKeys.allCompanyDocuments });
      qc.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: onFail('Could not read Drive'),
  });
};

export const useEnsureDriveFolder = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (dealId: string) =>
      unwrap((await api.post<ApiEnvelope<ApiDeal>>(`/api/v1/deals/${dealId}/drive-folder`)).data),
    onSuccess: (deal) => {
      qc.setQueryData<ApiDeal[]>(queryKeys.deals, (prev) => prev?.map((d) => (d.id === deal.id ? deal : d)));
      showToast('Drive folder ready');
    },
    onError: onFail('Could not make the Drive folder'),
  });
};
export const useClaimDeal = () => useOwnership('claim', 'claim this customer');
export const useReleaseDeal = () => useOwnership('release', 'release this customer');

export interface MessageInput {
  channel: 'whatsapp' | 'email'; kind: string; companyId?: string | null; dealId?: string | null;
  applicationId?: string | null; lenderId?: string | null; recipient: string; subject: string | null; body: string;
}

const useMessageMutation = (path: string, failToast: string | null) => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (m: MessageInput) =>
      unwrap((await api.post<ApiEnvelope<{ id: string; companyId: string | null }>>(path, m)).data),
    onSuccess: (_saved, m) => {
      if (!m.dealId) return;
      const now = new Date().toISOString();
      const fx: Partial<ApiDeal> = m.kind === 'status' ? { lastStatusAt: now }
        : m.kind === 'mandate_forward' ? { mandateFwdAt: now }
        : m.kind === 'mandate' ? { mandateSentAt: now } : {};
      qc.setQueryData<ApiDeal[]>(queryKeys.deals, (prev) => prev?.map((d) => (d.id !== m.dealId ? d : {
        ...d, ...fx,
        ...(m.kind === 'mandate' && (!d.mandateStatus || ['pending', 'drafted'].includes(d.mandateStatus)) ? { mandateStatus: 'sent' } : {}),
      })));
    },
    onError: failToast ? onFail(failToast) : undefined,
    onSettled: (saved) => {
      if (saved?.companyId) qc.invalidateQueries({ queryKey: queryKeys.communications(saved.companyId) });
      qc.invalidateQueries({ queryKey: queryKeys.deals, exact: true });
    },
  });
};

export const useLogMessage = () => useMessageMutation('/api/v1/communications', 'Opened, but not recorded');
export const useSendEmail = () => useMessageMutation('/api/v1/communications/email', null);

