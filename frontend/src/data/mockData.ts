// Shared test/dummy dataset — matches the REAL types used across the app
// (types/customer.ts, types/lender.ts, types/lead.ts, types/team.ts), not
// a separate mock shape. Every page imports from here so navigating
// between screens shows the same consistent data, the way the original
// HTML's seed() did. Delete this file's imports once the Spring Boot API
// exists — nothing here should ship to production.

import type { Customer, Application, CustomerRow } from '../types/customer';
import type { Lender } from '../types/lender';
import type { Lead, LeadChangeRequest } from '../types/lead';
import type { User } from '../types/team';
import type { DocRecord } from '../types/documents';

export const mockUsers: User[] = [
  { id: 'u_owner', name: 'You', username: 'admin', role: 'admin', pinHash: 'set', mustChange: false },
  { id: 'u1', name: 'Priya', username: 'priya', role: 'agent', pinHash: 'set', mustChange: false },
  { id: 'u2', name: 'Arjun', username: 'arjun', role: 'agent', pinHash: 'set', mustChange: false },
  { id: 'u3', name: 'Kavya', username: 'kavya', role: 'agent', pinHash: null, mustChange: true },
];

export const mockLenders: Lender[] = [
  { name: 'Tata Capital', spoc: 'Rohan Verma', email: 'rohan.verma@tatacapital.com', agrStatus: 'live', agrDate: '2025-04-10', agrValidityM: 24, payoutPct: 1.25 },
  { name: 'Bajaj Finserv', spoc: 'Neha Kulkarni', email: 'neha.k@bajajfinserv.in', agrStatus: 'signed', agrDate: '2025-08-02', agrValidityM: 12, payoutPct: 1.0 },
  { name: 'Piramal Capital', spoc: 'Suresh Iyer', email: 'suresh.iyer@piramal.com', agrStatus: 'live', agrDate: '2024-11-20', agrValidityM: 24, payoutPct: 1.5 },
  { name: 'ICICI Bank', spoc: 'Ananya Rao', email: 'ananya.rao@icicibank.com', agrStatus: 'sent', agrDate: null, agrValidityM: null, payoutPct: null },
  { name: 'HDFC Bank', spoc: 'Vikram Shah', email: 'vikram.shah@hdfcbank.com', agrStatus: 'pending', agrDate: null, agrValidityM: null, payoutPct: null },
  { name: 'Aditya Birla Finance', spoc: 'Meera Nair', email: 'meera.nair@adityabirlacapital.com', agrStatus: 'signed', agrDate: '2025-06-15', agrValidityM: 12, payoutPct: 1.1 },
];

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

export const mockCustomers: Customer[] = [
  {
    id: 'c1', name: 'Meridian Textiles Pvt Ltd', entityType: 'private_limited_company', fi: 'HDFC Bank',
    amt: 5, product: 'TL', referredBy: 'Rakesh Shah', mandateStatus: 'signed', mandateFeePct: 1,
    mandateDate: '2026-06-10', mandateValidityM: 12, mandateMinFee: 2, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on a non-exclusive basis...',
    mandateApprovedAt: '2026-06-08', mandateSentAt: '2026-06-09', mandateFwdAt: '2026-06-10',
    renewalDate: '2027-03-15', renewalStatus: 'Due', remarks: '',
    email: 'accounts@meridiantextiles.in', phone: '9820045678', driveLink: 'https://drive.google.com/drive/folders/mock-c1',
    cadence: 'weekly', lastStatusAt: '2026-09-15', assignedTo: 'u1', assignedToName: 'Priya',
    createdAt: '2026-06-02',
  },
  {
    id: 'c2', name: 'Anjali Enterprises', entityType: 'sole_proprietorship', fi: '',
    amt: 1.2, product: 'WCDL', referredBy: '', mandateStatus: 'pending', mandateFeePct: null,
    mandateDate: null, mandateValidityM: null, mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: '', mandateApprovedAt: null, mandateSentAt: null, mandateFwdAt: null,
    renewalDate: null, renewalStatus: '', remarks: 'Waiting on GST returns',
    email: '', phone: '', driveLink: '',
    cadence: 'off', lastStatusAt: null, assignedTo: 'u2', assignedToName: 'Arjun',
    createdAt: '2026-09-18',
  },
  {
    id: 'c3', name: 'Kavali Logistics & Co', entityType: 'partnership_firm_llp', fi: 'ICICI Bank',
    amt: 8, product: 'LAP', referredBy: 'Suresh Menon', mandateStatus: 'sent', mandateFeePct: 1.5,
    mandateDate: null, mandateValidityM: null, mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-04-05', mandateSentAt: '2026-04-06', mandateFwdAt: null,
    renewalDate: null, renewalStatus: '', remarks: '',
    email: 'ops@kavalilogistics.com', phone: '', driveLink: '',
    cadence: 'fortnight', lastStatusAt: '2026-09-01', assignedTo: null, assignedToName: undefined,
    createdAt: '2026-04-01',
  },
  {
    id: 'c4', name: 'Sunrise Agro Exports', entityType: 'private_limited_company', fi: 'Axis Bank',
    amt: 12, product: 'Export Financing', referredBy: 'Deepak Joshi', mandateStatus: 'signed', mandateFeePct: 1,
    mandateDate: '2026-03-01', mandateValidityM: 24, mandateMinFee: 5, mandateTrigger: 'sanction', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-02-25', mandateSentAt: '2026-02-27', mandateFwdAt: '2026-03-01',
    renewalDate: '2026-12-01', renewalStatus: 'Under discussion', remarks: '',
    email: 'finance@sunriseagro.in', phone: '9845098450', driveLink: 'https://drive.google.com/drive/folders/mock-c4',
    cadence: 'weekly', lastStatusAt: '2026-09-10', assignedTo: 'u1', assignedToName: 'Priya',
    createdAt: '2026-02-14',
  },
  {
    id: 'c5', name: 'Om Sai Traders', entityType: 'sole_proprietorship', fi: '',
    amt: 0.6, product: 'WCDL', referredBy: '', mandateStatus: 'pending', mandateFeePct: null,
    mandateDate: null, mandateValidityM: null, mandateMinFee: null, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: '', mandateApprovedAt: null, mandateSentAt: null, mandateFwdAt: null,
    renewalDate: null, renewalStatus: '', remarks: '',
    email: '', phone: '9900112200', driveLink: '',
    cadence: 'off', lastStatusAt: null, assignedTo: 'u3', assignedToName: 'Kavya',
    createdAt: '2026-09-20',
  },
  {
    id: 'c6', name: 'Vertex Engineering Works LLP', entityType: 'partnership_firm_llp', fi: 'Bajaj Finserv',
    amt: 3.5, product: 'TL', referredBy: 'Rakesh Shah', mandateStatus: 'signed', mandateFeePct: 1.25,
    mandateDate: '2026-06-01', mandateValidityM: 12, mandateMinFee: 1.5, mandateTrigger: 'disbursement', mandateExclusive: 'Non-exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on a non-exclusive basis...',
    mandateApprovedAt: '2026-05-28', mandateSentAt: '2026-05-29', mandateFwdAt: '2026-06-01',
    renewalDate: null, renewalStatus: '', remarks: '',
    email: 'contact@vertexengg.co.in', phone: '', driveLink: '',
    cadence: 'monthly', lastStatusAt: '2026-08-20', assignedTo: 'u2', assignedToName: 'Arjun',
    createdAt: '2026-05-30',
  },
  {
    id: 'c7', name: 'Northline Cold Chain Pvt Ltd', entityType: 'private_limited_company', fi: '',
    amt: 20, product: 'TL', referredBy: 'Deepak Joshi', mandateStatus: 'drafted', mandateFeePct: 1,
    mandateDate: null, mandateValidityM: null, mandateMinFee: 3, mandateTrigger: 'sanction', mandateExclusive: 'Exclusive',
    mandateText: 'DRAFT MANDATE LETTER\n\nThis confirms Finotero is mandated on an exclusive basis...',
    mandateApprovedAt: '2026-09-12', mandateSentAt: null, mandateFwdAt: null,
    renewalDate: null, renewalStatus: '', remarks: 'Big ticket — move fast',
    email: '', phone: '', driveLink: '',
    cadence: 'weekly', lastStatusAt: null, assignedTo: 'u1', assignedToName: 'Priya',
    createdAt: '2026-09-10',
  },
];

// customerId → [application] pairs, matched to mockCustomers above.
export const mockApplications: Application[] = [
  { id: 'a1', customerId: 'c1', lender: 'Tata Capital', product: 'TL', status: 'sanction', loginDate: '2026-07-02', loggedAmt: 5, sanctionedAmt: 4.5, outcomeDate: '2026-08-20', remarksLender: 'Awaiting disbursement schedule', disbursements: [] },
  { id: 'a2', customerId: 'c1', lender: 'Bajaj Finserv', product: 'WCDL', status: 'docs', loginDate: null, loggedAmt: 2, sanctionedAmt: null, outcomeDate: null, remarksLender: '', disbursements: [] },
  { id: 'a3', customerId: 'c2', lender: 'Unassigned', product: 'WCDL', status: 'meeting', loginDate: null, loggedAmt: null, sanctionedAmt: null, outcomeDate: null, remarksLender: '', disbursements: [] },
  { id: 'a4', customerId: 'c3', lender: 'Piramal Capital', product: 'LAP', status: 'disbursed', loginDate: '2026-04-11', loggedAmt: 8, sanctionedAmt: 7.5, outcomeDate: '2026-05-20', remarksLender: '', disbursements: [{ id: 'd1', applicationId: 'a4', date: '2026-06-01', amount: 7.5, utr: 'UTR2606011234' }] },
  { id: 'a5', customerId: 'c4', lender: 'ICICI Bank', product: 'Export Financing', status: 'feedback', loginDate: '2026-08-15', loggedAmt: 12, sanctionedAmt: null, outcomeDate: null, remarksLender: 'PD scheduled next week', disbursements: [] },
  { id: 'a6', customerId: 'c4', lender: 'Aditya Birla Finance', product: 'Export Financing', status: 'queries', loginDate: '2026-08-20', loggedAmt: 10, sanctionedAmt: null, outcomeDate: null, remarksLender: 'Query on collateral valuation', disbursements: [] },
  { id: 'a7', customerId: 'c5', lender: 'Unassigned', product: 'WCDL', status: 'meeting', loginDate: null, loggedAmt: null, sanctionedAmt: null, outcomeDate: null, remarksLender: '', disbursements: [] },
  { id: 'a8', customerId: 'c6', lender: 'Bajaj Finserv', product: 'TL', status: 'ts', loginDate: '2026-07-28', loggedAmt: 3.5, sanctionedAmt: 3.2, outcomeDate: '2026-09-01', remarksLender: 'Term sheet under review by promoter', disbursements: [] },
  { id: 'a9', customerId: 'c7', lender: 'Tata Capital', product: 'TL', status: 'pd', loginDate: '2026-09-15', loggedAmt: 20, sanctionedAmt: null, outcomeDate: null, remarksLender: '', disbursements: [] },
  { id: 'a10', customerId: 'c7', lender: 'HDFC Bank', product: 'TL', status: 'login', loginDate: '2026-09-18', loggedAmt: 18, sanctionedAmt: null, outcomeDate: null, remarksLender: '', disbursements: [] },
  { id: 'a11', customerId: 'c1', lender: 'ICICI Bank', product: 'TL', status: 'rejected', loginDate: '2026-06-10', loggedAmt: 5, sanctionedAmt: null, outcomeDate: '2026-06-25', remarksLender: 'Declined — sector exposure limit', disbursements: [] },
  { id: 'a12', customerId: 'c3', lender: 'Piramal Capital', product: 'LAP', status: 'disbpend', loginDate: '2026-08-01', loggedAmt: 4, sanctionedAmt: 3.8, outcomeDate: '2026-09-05', remarksLender: '', disbursements: [] },
];

export const mockCustomerRows: CustomerRow[] = mockCustomers.map((customer) => ({
  customer,
  applications: mockApplications.filter((a) => a.customerId === customer.id),
}));

// applicationId → customer name, so pages that only have the application
// (Deals, LenderDetail, ProductDetail) can display it without a join.
export const custNameFor = (customerId: string): string =>
  mockCustomers.find((c) => c.id === customerId)?.name || '—';

export const mockLeads: Lead[] = [
  { id: 'l1', name: 'Ramesh Kulkarni', phone: '9820011223', phone2: '', email: 'ramesh.k@example.com', company: 'Kulkarni Steel Traders', title: 'Director', city: 'Pune', industry: 'Steel trading', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: 'u1', nextAt: null, note: '', customerId: null },
  { id: 'l2', name: 'Farida Sheikh', phone: '9873322110', phone2: '', email: 'farida.s@example.com', company: 'Sheikh Exports', title: 'Proprietor', city: 'Surat', industry: 'Textiles', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'contacted', assignedTo: 'u2', nextAt: '2026-09-25', note: 'Called, asked to follow up next week', customerId: null },
  { id: 'l3', name: 'Manoj Pillai', phone: '9845567788', phone2: '9845567789', email: 'manoj.pillai@example.com', company: 'Pillai Cold Storage', title: 'Managing Partner', city: 'Kochi', industry: 'Cold chain logistics', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'interested', assignedTo: 'u1', nextAt: '2026-09-24', note: 'Wants a term loan for expansion, send product note', customerId: null },
  { id: 'l4', name: 'Sunita Reddy', phone: '9900112233', phone2: '', email: 'sunita.reddy@example.com', company: 'Reddy AgriTech', title: 'Founder', city: 'Hyderabad', industry: 'Agritech', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'qualified', assignedTo: 'u2', nextAt: '2026-09-26', note: 'Ready to log — waiting on GST returns from them', customerId: null },
  { id: 'l5', name: 'Vikas Agarwal', phone: '9911223344', phone2: '', email: 'vikas.a@example.com', company: 'Agarwal Timber Mart', title: 'Owner', city: 'Jaipur', industry: 'Timber trading', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'junk', assignedTo: 'u1', nextAt: null, note: 'Not looking for funding currently', customerId: null },
  { id: 'l6', name: 'Deepa Chandran', phone: '9822334455', phone2: '', email: 'deepa.c@example.com', company: 'Chandran Fabrics', title: 'Director', city: 'Coimbatore', industry: 'Textiles', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: null, nextAt: null, note: '', customerId: null },
  { id: 'l7', name: 'Irfan Baig', phone: '9833445566', phone2: '', email: 'irfan.baig@example.com', company: 'Baig Auto Components', title: 'Partner', city: 'Aurangabad', industry: 'Auto components', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'new', assignedTo: null, nextAt: null, note: '', customerId: null },
  { id: 'l8', name: 'Priyanka Deshmukh', phone: '9844556677', phone2: '', email: 'priyanka.d@example.com', company: 'Deshmukh Constructions', title: 'Director', city: 'Nagpur', industry: 'Construction', country: 'India', website: '', linkedin: '', source: 'Imported list', stage: 'contacted', assignedTo: 'u3', nextAt: '2026-09-23', note: 'Left voicemail', customerId: null },
];

export const mockLeadRequests: LeadChangeRequest[] = [
  {
    id: 'r1', leadId: 'l3', by: 'Priya', status: 'pending',
    changes: { stage: { from: 'contacted', to: 'interested' }, note: { from: '', to: 'Wants a term loan for expansion, send product note' } },
    reason: 'Spoke to him this morning',
  },
];

// customerId -> docName -> DocRecord, keyed against that customer's real
// entity-type checklist (types/documents.ts). Only c1 and c4 have any
// records — the rest are genuinely undocumented, a realistic mix.
export const mockCustomerDocs: Record<string, Record<string, DocRecord>> = {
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

// ---- Home summary, derived from the same customers/applications above ----
// (mirrors what vHome()'s big derive() pass computes from S.customers/S.apps
// in the HTML — recomputed here once from the mock data rather than kept
// empty, so Home has something real to show while testing.)

interface Meeting { id: string; date: string; time: string; title: string; note: string }
export const mockMeetings: Meeting[] = [
  { id: 'm1', date: '2026-09-24', time: '11:00', title: 'Call — Manoj Pillai (lead)', note: 'Discuss term loan for cold storage expansion' },
  { id: 'm2', date: '2026-09-25', time: '15:30', title: 'Meeting — Sunrise Agro Exports', note: 'Review PD feedback from ICICI' },
];

const today = new Date();
const todayISO = today.toISOString().slice(0, 10);
const daysBetween = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 86400000);
const isSettledStatus = (s: string) => s === 'disbursed' || ['hold', 'rejected', 'custrej'].includes(s);
const monthKey = (iso: string | null) => (iso ? iso.slice(0, 7) : '');
const thisMonthKey = todayISO.slice(0, 7);

export const mockHomeSummary = (() => {
  const apps = mockApplications;
  const custName = (id: string) => custNameFor(id);

  const waitingApps = apps.filter((a) => a.status === 'disbpend');
  const waiting = waitingApps.map((a) => ({
    appId: a.id, customerId: a.customerId, customerName: custName(a.customerId), lender: a.lender, status: a.status,
    outcomeDate: a.outcomeDate, ageDays: a.outcomeDate ? daysBetween(a.outcomeDate, todayISO) : null,
    value: a.sanctionedAmt || a.loggedAmt || 0,
  }));
  const waitingVal = waiting.reduce((s, w) => s + w.value, 0);
  const oldestDays = waiting.reduce((m, w) => Math.max(m, w.ageDays || 0), 0);

  const closingApps = apps.filter((a) => ['sanction', 'ts'].includes(a.status));
  const closing = closingApps.map((a) => ({
    appId: a.id, customerId: a.customerId, customerName: custName(a.customerId), lender: a.lender, status: a.status,
    value: a.sanctionedAmt || a.loggedAmt || 0,
  }));
  const likelyVal = closing.reduce((s, c) => s + c.value, 0);

  const disbApps = apps.filter((a) => a.disbursements.length);
  const disbMTD = disbApps.reduce((s, a) => s + a.disbursements.filter((d) => monthKey(d.date) === thisMonthKey).reduce((x, d) => x + d.amount, 0), 0);
  const disbFY = disbApps.reduce((s, a) => s + a.disbursements.reduce((x, d) => x + d.amount, 0), 0);

  const live = apps.filter((a) => !isSettledStatus(a.status));
  const pipeVal = live.reduce((s, a) => s + (a.loggedAmt || 0), 0);

  const stuck = live.filter((a) => {
    const ref = a.stageAt || a.loginDate;
    return ref && daysBetween(ref, todayISO) > 7 && !a.nextDate;
  });
  const due = live.filter((a) => a.nextDate && a.nextDate <= todayISO);

  const needs = [
    ...due.map((a) => ({
      appId: a.id, customerId: a.customerId, customerName: custName(a.customerId), lender: a.lender, status: a.status,
      nextAction: a.nextAction, kind: 'due' as const, daysUntilOrQuiet: daysBetween(todayISO, a.nextDate!),
    })),
    ...stuck.map((a) => ({
      appId: a.id, customerId: a.customerId, customerName: custName(a.customerId), lender: a.lender, status: a.status,
      nextAction: a.nextAction, kind: 'quiet' as const, daysUntilOrQuiet: daysBetween(a.stageAt || a.loginDate!, todayISO),
    })),
  ];

  const renewals = mockCustomers.filter((c) => c.renewalDate).map((c) => ({
    customerId: c.id, customerName: c.name, lender: c.fi, renewalStatus: c.renewalStatus, daysUntil: daysBetween(todayISO, c.renewalDate!),
  })).filter((r) => r.daysUntil <= 90);

  const freshCustomers = mockCustomers
    .filter((c) => c.createdAt && daysBetween(c.createdAt, todayISO) <= 7 && daysBetween(c.createdAt, todayISO) >= 0)
    .map((c) => ({
      id: c.id, name: c.name, product: c.product, amt: c.amt,
      lenderCount: mockApplications.filter((a) => a.customerId === c.id).length, daysAgo: daysBetween(c.createdAt!, todayISO),
    }));

  const schedule = mockMeetings.map((m) => ({ ...m, daysUntil: daysBetween(todayISO, m.date) })).filter((m) => m.daysUntil >= 0);

  const monthLogins = apps.filter((a) => monthKey(a.loginDate) === thisMonthKey).length;
  const monthSanc = apps.filter((a) => monthKey(a.outcomeDate) === thisMonthKey && a.sanctionedAmt).length;
  const won = apps.filter((a) => a.status === 'disbursed').length;
  const lost = apps.filter((a) => ['rejected', 'custrej'].includes(a.status)).length;
  const tats = apps.filter((a) => a.loginDate && a.outcomeDate).map((a) => daysBetween(a.loginDate!, a.outcomeDate!)).sort((x, y) => x - y);
  const medianTat = tats.length ? tats[Math.floor(tats.length / 2)] : null;

  return {
    waitingVal, waitingCount: waiting.length, oldestDays,
    likelyVal, likelyCount: closing.length, disbPendCount: waiting.length,
    disbMTD, disbFY, liveCount: live.length, pipeVal,
    stuckCount: stuck.length, dueCount: due.length,
    freshCustomers, waiting, needs, closing, renewals, schedule,
    customerCount: mockCustomers.length, openDeals: live.length,
    docPendingCount: mockCustomers.length, overdueFollowups: due.length, missingContactCount: 0,
    kpi: {
      loginsM: monthLogins, loginsLM: 0, sancM: monthSanc, sancLM: 0, disbLM: 0,
      winRate: won + lost ? Math.round((won / (won + lost)) * 100) : 0, wonCount: won, lostCount: lost,
      medianTatDays: medianTat,
    },
  };
})();

// ---- Reminders, derived the same way for the Reminders page ----
import type { Reminder } from '../types/reminder';

export const mockReminders: Reminder[] = [
  ...mockApplications
    .filter((a) => a.nextDate)
    .map((a): Reminder => ({
      id: `rem-${a.id}`, kind: 'followup', title: `${custNameFor(a.customerId)} × ${a.lender}`,
      sub: a.nextAction, due: a.nextDate, late: daysBetween(todayISO, a.nextDate!),
      cid: a.customerId, appId: a.id, lender: a.lender,
    })),
  ...mockApplications
    .filter((a) => !isSettledStatus(a.status) && !a.nextDate && (a.stageAt || a.loginDate) && daysBetween(a.stageAt || a.loginDate!, todayISO) > 7)
    .map((a): Reminder => ({
      id: `quiet-${a.id}`, kind: 'quiet', title: `${custNameFor(a.customerId)} × ${a.lender}`,
      sub: `No movement in ${daysBetween(a.stageAt || a.loginDate!, todayISO)} days`, due: todayISO, late: 0,
      cid: a.customerId, appId: a.id, lender: a.lender,
    })),
  ...mockCustomers
    .filter((c) => c.renewalDate)
    .map((c): Reminder => ({
      id: `renewal-${c.id}`, kind: 'renewal', title: c.name, sub: `Renewal — ${c.renewalStatus || 'Due'}`,
      due: c.renewalDate, late: daysBetween(todayISO, c.renewalDate!), cid: c.id,
    })),
  ...mockMeetings.map((m): Reminder => ({
    id: `meet-${m.id}`, kind: 'meeting', title: m.title, sub: m.note, due: m.date, time: m.time,
    late: daysBetween(todayISO, m.date), cid: null,
  })),
];
