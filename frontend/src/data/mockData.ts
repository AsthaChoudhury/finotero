// Shared test/dummy dataset — matches the REAL types used across the app
// (types/company.ts, types/deal.ts, types/lender.ts, types/lead.ts,
// types/team.ts), not a separate mock shape. Every page imports from here
// so navigating between screens shows the same consistent data, the way
// the original HTML's seed() did. Delete this file's imports once the
// Spring Boot API exists — nothing here should ship to production.
//
// Rewritten for the Company -> Deal -> Application split (confirmed: one
// company can have several concurrent deals, e.g. Meridian Textiles below
// has a TL deal and a separate WCDL deal, same pattern as the Insolare
// case — PID mandated through Tap, Leasing not mandated through ORIX).

import type { Company } from '../types/company';
import type { Deal, Application, Disbursement, CompanyDeals } from '../types/deal';
import type { Lender } from '../types/lender';
import type { Lead, LeadChangeRequest } from '../types/lead';
import type { User } from '../types/team';
import type { DocRecord } from '../types/documents';
import type { Reminder } from '../types/reminder';

export const mockUsers: User[] = [
  { id: 'u_owner', name: 'You', username: 'admin', role: 'admin', pinHash: 'set', mustChange: false },
  { id: 'u1', name: 'Priya', username: 'priya', role: 'agent', pinHash: 'set', mustChange: false },
  { id: 'u2', name: 'Arjun', username: 'arjun', role: 'agent', pinHash: 'set', mustChange: false },
  { id: 'u3', name: 'Kavya', username: 'kavya', role: 'agent', pinHash: null, mustChange: true },
];

export const userNameFor = (userId: string | null): string | null =>
  userId ? mockUsers.find((u) => u.id === userId)?.name || null : null;

export const mockLenders: Lender[] = [
  { id: 'ln1', name: 'Tata Capital', spoc: 'Rohan Verma', email: 'rohan.verma@tatacapital.com', agrStatus: 'live', agrDate: '2025-04-10', agrValidityM: 24, payoutPct: 1.25 },
  { id: 'ln2', name: 'Bajaj Finserv', spoc: 'Neha Kulkarni', email: 'neha.k@bajajfinserv.in', agrStatus: 'signed', agrDate: '2025-08-02', agrValidityM: 12, payoutPct: 1.0 },
  { id: 'ln3', name: 'Piramal Capital', spoc: 'Suresh Iyer', email: 'suresh.iyer@piramal.com', agrStatus: 'live', agrDate: '2024-11-20', agrValidityM: 24, payoutPct: 1.5 },
  { id: 'ln4', name: 'ICICI Bank', spoc: 'Ananya Rao', email: 'ananya.rao@icicibank.com', agrStatus: 'sent', agrDate: null, agrValidityM: null, payoutPct: null },
  { id: 'ln5', name: 'HDFC Bank', spoc: 'Vikram Shah', email: 'vikram.shah@hdfcbank.com', agrStatus: 'pending', agrDate: null, agrValidityM: null, payoutPct: null },
  { id: 'ln6', name: 'Aditya Birla Finance', spoc: 'Meera Nair', email: 'meera.nair@adityabirlacapital.com', agrStatus: 'signed', agrDate: '2025-06-15', agrValidityM: 12, payoutPct: 1.1 },
];

export const lenderNameFor = (lenderId: string | null): string =>
  mockLenders.find((l) => l.id === lenderId)?.name || 'Unassigned';

export const mockLenderDocs: Record<string, Record<string, DocRecord>> = {
  'Tata Capital': {
    'DSA / Channel Partner Agreement': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2025-04-11' },
    'Payout & Commission Grid': { st: 'received', src: 'Email', link: '#', at: '2025-04-12' },
    'Empanelment Certificate': { st: 'sent', src: '', link: '', at: '' },
  },
  'Piramal Capital': {
    'DSA / Channel Partner Agreement': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2024-11-21' },
    'Payout & Commission Grid': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2024-11-21' },
    'Empanelment Certificate': { st: 'received', src: 'Email', link: '#', at: '2024-12-01' },
    'Firm PAN & GST': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2024-11-22' },
  },
};

// ---- companies: stable identity only ----------------------------------

export const mockCompanies: Company[] = [
  { id: 'c1', name: 'Meridian Textiles Pvt Ltd', entityType: 'PRIVATE_LIMITED_COMPANY', contactPhone: '9820045678', contactEmail: 'accounts@meridiantextiles.in', createdAt: '2026-06-02', updatedAt: '2026-06-02' },
  { id: 'c2', name: 'Anjali Enterprises', entityType: 'SOLE_PROPRIETORSHIP', contactPhone: '', contactEmail: '', createdAt: '2026-09-18', updatedAt: '2026-09-18' },
  { id: 'c3', name: 'Kavali Logistics & Co', entityType: 'PARTNERSHIP_FIRM_LLP', contactPhone: '', contactEmail: 'ops@kavalilogistics.com', createdAt: '2026-04-01', updatedAt: '2026-04-01' },
  { id: 'c4', name: 'Sunrise Agro Exports', entityType: 'PRIVATE_LIMITED_COMPANY', contactPhone: '9845098450', contactEmail: 'finance@sunriseagro.in', createdAt: '2026-02-14', updatedAt: '2026-02-14' },
  { id: 'c5', name: 'Om Sai Traders', entityType: 'SOLE_PROPRIETORSHIP', contactPhone: '9900112200', contactEmail: '', createdAt: '2026-09-20', updatedAt: '2026-09-20' },
  { id: 'c6', name: 'Vertex Engineering Works LLP', entityType: 'PARTNERSHIP_FIRM_LLP', contactPhone: '', contactEmail: 'contact@vertexengg.co.in', createdAt: '2026-05-30', updatedAt: '2026-05-30' },
  { id: 'c7', name: 'Northline Cold Chain Pvt Ltd', entityType: 'PRIVATE_LIMITED_COMPANY', contactPhone: '', contactEmail: '', createdAt: '2026-09-10', updatedAt: '2026-09-10' },
];

export const companyNameFor = (companyId: string): string =>
  mockCompanies.find((c) => c.id === companyId)?.name || '—';// ---- deals: one requirement/mandate per company, several possible ------
// c1 (Meridian) deliberately has two concurrent deals — the exact
// Insolare-shaped case (different product, different lender, different
// mandate status, same company) the whole Company/Deal split exists for.

export const mockDeals: Deal[] = [
  {
    id: 'd1', companyId: 'c1', existingLenderId: 'ln5', amountRequested: 5, productId: 'TL',
    referrer: 'Rakesh Shah', renewalDate: '2027-03-15', remarks: '',
    driveFolderId: null, driveFolderUrl: 'https://drive.google.com/drive/folders/mock-c1',
    assignedTo: 'u1', assignedAt: '2026-06-02T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: 'weekly', lastStatusAt: '2026-09-18',
    mandateStatus: 'signed', mandateDate: '2026-06-10', mandateFeePct: 1, mandateValidityMonths: 12,
    mandateMinFee: 2, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on a non-exclusive basis...',
    mandateApprovedAt: '2026-06-08', mandateSentAt: '2026-06-09', mandateFwdAt: '2026-06-10',
    createdAt: '2026-06-02', updatedAt: '2026-06-10',
  },
  {
    id: 'd1b', companyId: 'c1', existingLenderId: null, amountRequested: 2, productId: 'WCDL',
    referrer: 'Rakesh Shah', renewalDate: null, remarks: 'Second, separate requirement — working capital, not the TL deal',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: 'u1', assignedAt: '2026-07-01T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: 'off', lastStatusAt: null,
    mandateStatus: 'pending', mandateDate: null, mandateFeePct: null, mandateValidityMonths: null,
    mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive', mandateText: '',
    mandateApprovedAt: null, mandateSentAt: null, mandateFwdAt: null,
    createdAt: '2026-07-01', updatedAt: '2026-07-01',
  },
  {
    id: 'd2', companyId: 'c2', existingLenderId: null, amountRequested: 1.2, productId: 'WCDL',
    referrer: '', renewalDate: null, remarks: 'Waiting on GST returns',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: 'u2', assignedAt: '2026-09-18T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: 'off', lastStatusAt: null,
    mandateStatus: 'pending', mandateDate: null, mandateFeePct: null, mandateValidityMonths: null,
    mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive', mandateText: '',
    mandateApprovedAt: null, mandateSentAt: null, mandateFwdAt: null,
    createdAt: '2026-09-18', updatedAt: '2026-09-18',
  },
  {
    id: 'd3', companyId: 'c3', existingLenderId: 'ln4', amountRequested: 8, productId: 'LAP',
    referrer: 'Suresh Menon', renewalDate: null, remarks: '',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: null, assignedAt: null, assignedBy: null,
    renewalStatus: null, cadence: 'off', lastStatusAt: null,
    mandateStatus: 'sent', mandateDate: null, mandateFeePct: 1.5, mandateValidityMonths: null,
    mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-04-05', mandateSentAt: '2026-04-06', mandateFwdAt: null,
    createdAt: '2026-04-01', updatedAt: '2026-04-06',
  },
  {
    id: 'd4', companyId: 'c4', existingLenderId: 'ln4', amountRequested: 12, productId: 'Export Financing',
    referrer: 'Deepak Joshi', renewalDate: '2026-12-01', remarks: '',
    driveFolderId: null, driveFolderUrl: 'https://drive.google.com/drive/folders/mock-c4',
    assignedTo: 'u1', assignedAt: '2026-02-14T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: 'Due', cadence: 'monthly', lastStatusAt: '2026-09-10',
    mandateStatus: 'signed', mandateDate: '2026-03-01', mandateFeePct: 1, mandateValidityMonths: 24,
    mandateMinFee: 5, mandateTrigger: 'sanction', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-02-25', mandateSentAt: '2026-02-27', mandateFwdAt: '2026-03-01',
    createdAt: '2026-02-14', updatedAt: '2026-03-01',
  },
  {
    id: 'd5', companyId: 'c5', existingLenderId: null, amountRequested: 0.6, productId: 'WCDL',
    referrer: '', renewalDate: null, remarks: '',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: 'u3', assignedAt: '2026-09-20T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: 'off', lastStatusAt: null,
    mandateStatus: 'pending', mandateDate: null, mandateFeePct: null, mandateValidityMonths: null,
    mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive', mandateText: '',
    mandateApprovedAt: null, mandateSentAt: null, mandateFwdAt: null,
    createdAt: '2026-09-20', updatedAt: '2026-09-20',
  },
  {
    id: 'd6', companyId: 'c6', existingLenderId: 'ln2', amountRequested: 3.5, productId: 'TL',
    referrer: 'Rakesh Shah', renewalDate: null, remarks: '',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: 'u2', assignedAt: '2026-05-30T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: 'fortnight', lastStatusAt: '2026-09-01',
    mandateStatus: 'signed', mandateDate: '2026-06-01', mandateFeePct: 1.25, mandateValidityMonths: 12,
    mandateMinFee: 1.5, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on a non-exclusive basis...',
    mandateApprovedAt: '2026-05-28', mandateSentAt: '2026-05-29', mandateFwdAt: '2026-06-01',
    createdAt: '2026-05-30', updatedAt: '2026-06-01',
  },
  {
    id: 'd7', companyId: 'c7', existingLenderId: null, amountRequested: 20, productId: 'TL',
    referrer: 'Deepak Joshi', renewalDate: null, remarks: 'Big ticket — move fast',
    driveFolderId: null, driveFolderUrl: null,
    assignedTo: 'u1', assignedAt: '2026-09-10T00:00:00Z', assignedBy: 'u_owner',
    renewalStatus: null, cadence: '3day', lastStatusAt: '2026-09-19',
    mandateStatus: 'drafted', mandateDate: null, mandateFeePct: 1, mandateValidityMonths: null,
    mandateMinFee: 3, mandateTrigger: 'sanction', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-09-12', mandateSentAt: null, mandateFwdAt: null,
    createdAt: '2026-09-10', updatedAt: '2026-09-12',
  },
];

export const dealFor = (dealId: string): Deal | undefined => mockDeals.find((d) => d.id === dealId);
export const companyIdForDeal = (dealId: string): string => dealFor(dealId)?.companyId || '';
export const dealsForCompany = (companyId: string): Deal[] => mockDeals.filter((d) => d.companyId === companyId);

// ---- applications: one lender submission per row -----------------------

export const mockApplications: Application[] = [
  { id: 'a1', dealId: 'd1', lenderId: 'ln1', productId: 'TL', status: 'sanction', stageAt: '2026-08-20', loginDate: '2026-07-02', loggedAmount: 5, sanctionedAmount: 4.5, outcomeDate: '2026-08-20', lenderRemarks: 'Awaiting disbursement schedule', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-07-02', updatedAt: '2026-08-20' },
  { id: 'a11', dealId: 'd1', lenderId: 'ln4', productId: 'TL', status: 'rejected', stageAt: '2026-06-25', loginDate: '2026-06-10', loggedAmount: 5, sanctionedAmount: null, outcomeDate: '2026-06-25', lenderRemarks: 'Declined — sector exposure limit', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-06-10', updatedAt: '2026-06-25' },
  { id: 'a2', dealId: 'd1b', lenderId: 'ln2', productId: 'WCDL', status: 'docs', stageAt: '2026-07-01', loginDate: null, loggedAmount: 2, sanctionedAmount: null, outcomeDate: null, lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-07-01', updatedAt: '2026-07-01' },
  { id: 'a3', dealId: 'd2', lenderId: null, productId: 'WCDL', status: 'meeting', stageAt: '2026-09-18', loginDate: null, loggedAmount: null, sanctionedAmount: null, outcomeDate: null, lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-09-18', updatedAt: '2026-09-18' },
  { id: 'a4', dealId: 'd3', lenderId: 'ln3', productId: 'LAP', status: 'disbursed', stageAt: '2026-05-20', loginDate: '2026-04-11', loggedAmount: 8, sanctionedAmount: 7.5, outcomeDate: '2026-05-20', lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-04-11', updatedAt: '2026-05-20' },
  { id: 'a12', dealId: 'd3', lenderId: 'ln3', productId: 'LAP', status: 'disbpend', stageAt: '2026-09-05', loginDate: '2026-08-01', loggedAmount: 4, sanctionedAmount: 3.8, outcomeDate: '2026-09-05', lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-08-01', updatedAt: '2026-09-05' },
  { id: 'a5', dealId: 'd4', lenderId: 'ln4', productId: 'Export Financing', status: 'feedback', stageAt: '2026-08-15', loginDate: '2026-08-15', loggedAmount: 12, sanctionedAmount: null, outcomeDate: null, lenderRemarks: 'PD scheduled next week', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-08-15', updatedAt: '2026-08-15' },
  { id: 'a6', dealId: 'd4', lenderId: 'ln6', productId: 'Export Financing', status: 'queries', stageAt: '2026-08-20', loginDate: '2026-08-20', loggedAmount: 10, sanctionedAmount: null, outcomeDate: null, lenderRemarks: 'Query on collateral valuation', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-08-20', updatedAt: '2026-08-20' },
  { id: 'a7', dealId: 'd5', lenderId: null, productId: 'WCDL', status: 'meeting', stageAt: '2026-09-20', loginDate: null, loggedAmount: null, sanctionedAmount: null, outcomeDate: null, lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-09-20', updatedAt: '2026-09-20' },
  { id: 'a8', dealId: 'd6', lenderId: 'ln2', productId: 'TL', status: 'ts', stageAt: '2026-09-01', loginDate: '2026-07-28', loggedAmount: 3.5, sanctionedAmount: 3.2, outcomeDate: '2026-09-01', lenderRemarks: 'Term sheet under review by promoter', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-07-28', updatedAt: '2026-09-01' },
  { id: 'a9', dealId: 'd7', lenderId: 'ln1', productId: 'TL', status: 'pd', stageAt: '2026-09-15', loginDate: '2026-09-15', loggedAmount: 20, sanctionedAmount: null, outcomeDate: null, lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-09-15', updatedAt: '2026-09-15' },
  { id: 'a10', dealId: 'd7', lenderId: 'ln5', productId: 'TL', status: 'login', stageAt: '2026-09-18', loginDate: '2026-09-18', loggedAmount: 18, sanctionedAmount: null, outcomeDate: null, lenderRemarks: '', nextAction: '', nextActionDate: null, snoozeUntil: null, createdAt: '2026-09-18', updatedAt: '2026-09-18' },
];

// TODO: no `disbursements` table exists on the backend yet (flagged,
// agreed as a small additive migration same shape as V9's mandate fields —
// see types/deal.ts). Kept here so the tranche UI has something to render;
// nothing persists until that migration lands.
export const mockDisbursements: Disbursement[] = [
  { id: 'ds1', applicationId: 'a4', date: '2026-06-01', amount: 7.5, reference: 'UTR2606011234' },
];

export const disbursementsFor = (applicationId: string): Disbursement[] =>
  mockDisbursements.filter((d) => d.applicationId === applicationId);

export const mockCompanyDeals: CompanyDeals[] = mockCompanies.map((c) => ({
  companyId: c.id,
  deals: dealsForCompany(c.id).map((d) => ({
    ...d,
    applications: mockApplications.filter((a) => a.dealId === d.id),
  })),
}));

// ---- leads --------------------------------------------------------------

export const mockLeads: Lead[] = [
  { id: 'l1', name: 'Ramesh Kulkarni', phone: '9820011223', phone2: '', email: 'ramesh.k@example.com', company: 'Kulkarni Steel Traders', title: 'Director', city: 'Pune', industry: 'Steel trading', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: 'u1', nextAt: null, note: '', companyId: null },
  { id: 'l2', name: 'Farida Sheikh', phone: '9873322110', phone2: '', email: 'farida.s@example.com', company: 'Sheikh Exports', title: 'Proprietor', city: 'Surat', industry: 'Textiles', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'contacted', assignedTo: 'u2', nextAt: '2026-09-25', note: 'Called, asked to follow up next week', companyId: null },
  { id: 'l3', name: 'Manoj Pillai', phone: '9845567788', phone2: '9845567789', email: 'manoj.pillai@example.com', company: 'Pillai Cold Storage', title: 'Managing Partner', city: 'Kochi', industry: 'Cold chain logistics', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'interested', assignedTo: 'u1', nextAt: '2026-09-24', note: 'Wants a term loan for expansion, send product note', companyId: null },
  { id: 'l4', name: 'Sunita Reddy', phone: '9900112233', phone2: '', email: 'sunita.reddy@example.com', company: 'Reddy AgriTech', title: 'Founder', city: 'Hyderabad', industry: 'Agritech', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'qualified', assignedTo: 'u2', nextAt: '2026-09-26', note: 'Ready to log — waiting on GST returns from them', companyId: null },
  { id: 'l5', name: 'Vikas Agarwal', phone: '9911223344', phone2: '', email: 'vikas.a@example.com', company: 'Agarwal Timber Mart', title: 'Owner', city: 'Jaipur', industry: 'Timber trading', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'junk', assignedTo: 'u1', nextAt: null, note: 'Not looking for funding currently', companyId: null },
  { id: 'l6', name: 'Deepa Chandran', phone: '9822334455', phone2: '', email: 'deepa.c@example.com', company: 'Chandran Fabrics', title: 'Director', city: 'Coimbatore', industry: 'Textiles', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: null, nextAt: null, note: '', companyId: null },
  { id: 'l7', name: 'Irfan Baig', phone: '9833445566', phone2: '', email: 'irfan.baig@example.com', company: 'Baig Auto Components', title: 'Partner', city: 'Aurangabad', industry: 'Auto components', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: null, nextAt: null, note: '', companyId: null },
  { id: 'l8', name: 'Priyanka Deshmukh', phone: '9844556677', phone2: '', email: 'priyanka.d@example.com', company: 'Deshmukh Constructions', title: 'Director', city: 'Nagpur', industry: 'Construction', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'contacted', assignedTo: 'u3', nextAt: '2026-09-23', note: 'Left voicemail', companyId: null },
];

export const mockLeadRequests: LeadChangeRequest[] = [
  {
    id: 'r1', leadId: 'l3', by: 'Priya', status: 'pending',
    changes: { stage: { from: 'contacted', to: 'interested' }, note: { from: '', to: 'Wants a term loan for expansion, send product note' } },
    reason: 'Spoke to him this morning',
  },
];

// ---- documents ------------------------------------------------------------
// companyId -> docName -> DocRecord, keyed against that company's real
// entity-type checklist (types/documents.ts). Only c1 and c4 have any
// records — the rest are genuinely undocumented, a realistic mix.
export const mockCompanyDocs: Record<string, Record<string, DocRecord>> = {
  c1: {
    'Self-attested COI (Certificate of Incorporation)': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2026-06-05' },
    'Self-attested MOA (Memorandum of Association)': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2026-06-05' },
    'Self-attested Company PAN card': { st: 'received', src: 'Email', link: '#', at: '2026-06-06' },
    'Cancelled cheque — company name, Current A/C, name printed on cheque': { st: 'query', src: 'Drive · auto-read', link: '#', at: '2026-06-07' },
  },
  c4: {
    'Self-attested COI (Certificate of Incorporation)': { st: 'received', src: 'Email', link: '#', at: '2026-02-16' },
    'Self-attested MOA (Memorandum of Association)': { st: 'received', src: 'Email', link: '#', at: '2026-02-16' },
    'Self-attested AOA (Articles of Association)': { st: 'received', src: 'Email', link: '#', at: '2026-02-16' },
    'Self-attested Company PAN card': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2026-02-17' },
    'Cancelled cheque — company name, Current A/C, name printed on cheque': { st: 'received', src: 'Drive · auto-read', link: '#', at: '2026-02-17' },
    'Self-attested GST certificate (3-page PDF)': { st: 'sent', src: '', link: '', at: '' },
  },
};

// ---- Home summary, derived from the same companies/deals/applications ----
// (mirrors what vHome()'s big derive() pass computes from S.customers/S.apps
// in the HTML — recomputed here once from the mock data rather than kept
// empty, so Home has something real to show while testing.)

interface Meeting { id: string; date: string; time: string; title: string; note: string }
export const mockMeetings: Meeting[] = [
  { id: 'm1', date: '2026-09-24', time: '11:00', title: 'Call — Manoj Pillai (lead)', note: 'Discuss term loan for cold storage expansion' },
  { id: 'm2', date: '2026-09-25', time: '15:30', title: 'Meeting — Sunrise Agro Exports', note: 'Review PD feedback from ICICI' },
];

const todayISO = new Date().toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
const isSettledStatus = (s: string) => s === 'disbursed' || ['hold', 'rejected', 'custrej'].includes(s);
const monthKey = (iso: string | null) => (iso ? iso.slice(0, 7) : '');
const thisMonthKey = todayISO.slice(0, 7);

export const mockHomeSummary = (() => {
  const apps = mockApplications;
  const dealName = (dealId: string) => companyNameFor(companyIdForDeal(dealId));
  const lenderName = (lenderId: string | null) => lenderNameFor(lenderId);

  const waitingApps = apps.filter((a) => a.status === 'disbpend');
  const waiting = waitingApps.map((a) => ({
    appId: a.id, companyId: companyIdForDeal(a.dealId), customerName: dealName(a.dealId), lender: lenderName(a.lenderId), status: a.status,
    outcomeDate: a.outcomeDate, ageDays: a.outcomeDate ? daysBetween(a.outcomeDate, todayISO) : null,
    value: a.sanctionedAmount || a.loggedAmount || 0,
  }));
  const waitingVal = waiting.reduce((s, w) => s + w.value, 0);
  const oldestDays = waiting.reduce((m, w) => Math.max(m, w.ageDays || 0), 0);

  const closingApps = apps.filter((a) => ['sanction', 'ts'].includes(a.status));
  const closing = closingApps.map((a) => ({
    appId: a.id, companyId: companyIdForDeal(a.dealId), customerName: dealName(a.dealId), lender: lenderName(a.lenderId), status: a.status,
    value: a.sanctionedAmount || a.loggedAmount || 0,
  }));
  const likelyVal = closing.reduce((s, c) => s + c.value, 0);

  const disbMTD = mockDisbursements.filter((d) => monthKey(d.date) === thisMonthKey).reduce((s, d) => s + d.amount, 0);
  const disbFY = mockDisbursements.reduce((s, d) => s + d.amount, 0);

  const live = apps.filter((a) => !isSettledStatus(a.status));
  const pipeVal = live.reduce((s, a) => s + (a.loggedAmount || 0), 0);

  const stuck = live.filter((a) => {
    const ref = a.stageAt || a.loginDate;
    return ref && daysBetween(ref, todayISO) > 7 && !a.nextActionDate;
  });
  const due = live.filter((a) => a.nextActionDate && a.nextActionDate <= todayISO);

  const needs = [
    ...due.map((a) => ({
      appId: a.id, companyId: companyIdForDeal(a.dealId), customerName: dealName(a.dealId), lender: lenderName(a.lenderId), status: a.status,
      nextAction: a.nextAction, kind: 'due' as const, daysUntilOrQuiet: daysBetween(todayISO, a.nextActionDate!),
    })),
    ...stuck.map((a) => ({
      appId: a.id, companyId: companyIdForDeal(a.dealId), customerName: dealName(a.dealId), lender: lenderName(a.lenderId), status: a.status,
      nextAction: a.nextAction, kind: 'quiet' as const, daysUntilOrQuiet: daysBetween(a.stageAt || a.loginDate!, todayISO),
    })),
  ];

  const renewals = mockDeals.filter((d) => d.renewalDate).map((d) => ({
    companyId: d.companyId, customerName: companyNameFor(d.companyId), lender: lenderNameFor(d.existingLenderId),
    renewalStatus: '', daysUntil: daysBetween(todayISO, d.renewalDate!),
  })).filter((r) => r.daysUntil <= 90);

  const freshCompanies = mockCompanies
    .filter((c) => {
      const deal = dealsForCompany(c.id)[0];
      return deal?.createdAt && daysBetween(deal.createdAt, todayISO) <= 7 && daysBetween(deal.createdAt, todayISO) >= 0;
    })
    .map((c) => {
      const deal = dealsForCompany(c.id)[0];
      return {
        id: c.id, name: c.name, product: deal?.productId || '', amt: deal?.amountRequested ?? null,
        lenderCount: mockApplications.filter((a) => dealsForCompany(c.id).some((d) => d.id === a.dealId)).length,
        daysAgo: deal ? daysBetween(deal.createdAt!, todayISO) : 0,
      };
    });

  const schedule = mockMeetings.map((m) => ({ ...m, daysUntil: daysBetween(todayISO, m.date) })).filter((m) => m.daysUntil >= 0);

  const monthLogins = apps.filter((a) => monthKey(a.loginDate) === thisMonthKey).length;
  const monthSanc = apps.filter((a) => monthKey(a.outcomeDate) === thisMonthKey && a.sanctionedAmount).length;
  const won = apps.filter((a) => a.status === 'disbursed').length;
  const lost = apps.filter((a) => ['rejected', 'custrej'].includes(a.status)).length;
  const tats = apps.filter((a) => a.loginDate && a.outcomeDate).map((a) => daysBetween(a.loginDate!, a.outcomeDate!)).sort((x, y) => x - y);
  const medianTat = tats.length ? tats[Math.floor(tats.length / 2)] : null;

  return {
    waitingVal, waitingCount: waiting.length, oldestDays,
    likelyVal, likelyCount: closing.length, disbPendCount: waiting.length,
    disbMTD, disbFY, liveCount: live.length, pipeVal,
    stuckCount: stuck.length, dueCount: due.length,
    freshCustomers: freshCompanies, waiting, needs, closing, renewals, schedule,
    customerCount: mockCompanies.length, openDeals: live.length,
    docPendingCount: mockCompanies.length, overdueFollowups: due.length, missingContactCount: 0,
    kpi: {
      loginsM: monthLogins, loginsLM: 0, sancM: monthSanc, sancLM: 0, disbLM: 0,
      winRate: won + lost ? Math.round((won / (won + lost)) * 100) : 0, wonCount: won, lostCount: lost,
      medianTatDays: medianTat,
    },
  };
})();

// ---- Reminders, derived the same way for the Reminders page ------------

export const mockReminders: Reminder[] = [
  ...mockApplications
    .filter((a) => a.nextActionDate)
    .map((a): Reminder => ({
      id: `rem-${a.id}`, kind: 'followup', title: `${companyNameFor(companyIdForDeal(a.dealId))} × ${lenderNameFor(a.lenderId)}`,
      sub: a.nextAction, due: a.nextActionDate, late: daysBetween(todayISO, a.nextActionDate!),
      cid: companyIdForDeal(a.dealId), appId: a.id, lender: lenderNameFor(a.lenderId),
    })),
  ...mockApplications
    .filter((a) => !isSettledStatus(a.status) && !a.nextActionDate && (a.stageAt || a.loginDate) && daysBetween(a.stageAt || a.loginDate!, todayISO) > 7)
    .map((a): Reminder => ({
      id: `quiet-${a.id}`, kind: 'quiet', title: `${companyNameFor(companyIdForDeal(a.dealId))} × ${lenderNameFor(a.lenderId)}`,
      sub: `No movement in ${daysBetween(a.stageAt || a.loginDate!, todayISO)} days`, due: todayISO, late: 0,
      cid: companyIdForDeal(a.dealId), appId: a.id, lender: lenderNameFor(a.lenderId),
    })),
  ...mockDeals
    .filter((d) => d.renewalDate)
    .map((d): Reminder => ({
      id: `renewal-${d.id}`, kind: 'renewal', title: companyNameFor(d.companyId), sub: 'Renewal due',
      due: d.renewalDate, late: daysBetween(todayISO, d.renewalDate!), cid: d.companyId,
    })),
  ...mockMeetings.map((m): Reminder => ({
    id: `meet-${m.id}`, kind: 'meeting', title: m.title, sub: m.note, due: m.date, time: m.time,
    late: daysBetween(todayISO, m.date), cid: null,
  })),
];