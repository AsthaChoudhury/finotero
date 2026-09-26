// Ported from exportCsv() in the HTML — same columns, same CSV-with-BOM
// approach (not a real .xlsx; Excel opens a BOM'd CSV fine, which is all
// the original ever did despite the button saying "Export Excel").
//
// Grain is now one row per Application, with Company (identity) and Deal
// (requirement/mandate) columns repeated per row — documents are company-
// level (they don't repeat per deal), everything else is deal-level.
import type { Company } from '../types/company';
import type { Deal, Application, Disbursement } from '../types/deal';
import type { Lender } from '../types/lender';
import { MANDATE_ST } from '../types/pipeline';
import { entityChecklist } from '../types/documents';
import { ENTITY_TYPE_LABELS } from '../types/company';
import type { DocRecord } from '../types/documents';

const HEAD = [
  'Customer', 'Existing FI', 'Requirement', 'Product', 'Referred by', 'Email', 'Phone',
  'Lender', 'Lender product', 'Status', 'Login Date', 'Days in stage', 'Logged Amt', 'Sanctioned Amt',
  'Disbursed Amt', 'Last disbursement', 'Payment reference', 'Sanction/Rejected Date', 'TAT (days)',
  'Next Action', 'Next Action Date', 'Remarks-Lender', 'Remarks',
  'Renewal Date', 'Renewal Status', 'Mandate Status', 'Mandate Fee %', 'Mandate Signed On',
  'Documents received', 'Documents required', 'Documents queried', 'Drive folder',
];

// Columns that get written as bare numbers, not quoted strings.
const NUM_COLS = new Set([2, 11, 12, 13, 14, 18, 26, 28, 29, 30]);

const ageOf = (a: Application, d?: Deal): number | '' => {
  const ref = a.stageAt || a.loginDate || d?.createdAt;
  return ref ? Math.round((Date.now() - new Date(ref).getTime()) / 86400000) : '';
};

const cell = (v: unknown, i: number): string => {
  const s = v == null ? '' : String(v);
  if (s === '') return '';
  if (NUM_COLS.has(i) && !isNaN(Number(s))) return s;
  return `"${s.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
};

export function exportBookCsv(
  companies: Company[],
  deals: Deal[],
  applications: Application[],
  lenders: Lender[],
  disbursements: Disbursement[],
  docsByCompany: Record<string, Record<string, DocRecord>>,
  query = '',
): number {
  const q = query.trim().toLowerCase();
  const companyById = new Map(companies.map((c) => [c.id, c]));
  const dealById = new Map(deals.map((d) => [d.id, d]));
  const lenderNameById = new Map(lenders.map((l) => [l.id, l.name]));
  const lenderNameFor = (id: string | null) => (id ? lenderNameById.get(id) : undefined) || 'Unassigned';

  const dealCompany = (d: Deal) => companyById.get(d.companyId);

  const filtered = q
    ? applications.filter((a) => {
      const d = dealById.get(a.dealId);
      const c = d && dealCompany(d);
      return c?.name.toLowerCase().includes(q);
    })
    : applications;
  const shownDeals = new Set(filtered.map((a) => a.dealId));

  const docStats = (c: Company) => {
    const need = entityChecklist(ENTITY_TYPE_LABELS[c.entityType]);
    const records = docsByCompany[c.id] || {};
    const inHand = need.filter((n) => ['received', 'sent'].includes((records[n] || {}).st || 'pending'));
    const query = need.filter((n) => (records[n] || {}).st === 'query');
    return { need, inHand, query };
  };

  const cRow = (c: Company, d: Deal) => [
    c.name, d.existingLenderId ? lenderNameFor(d.existingLenderId) : '', d.amountRequested, d.productId,
    d.referrer, c.contactEmail, c.contactPhone,
  ];
  const cTail = (c: Company, d: Deal) => {
    const ds = docStats(c);
    const mand = MANDATE_ST.find((m) => m.id === d.mandateStatus) || MANDATE_ST[0];
    return [d.remarks, d.renewalDate, d.renewalStatus, mand.n, d.mandateFeePct, d.mandateDate,
      ds.inHand.length, ds.need.length, ds.query.length, d.driveFolderUrl];
  };

  const rows: unknown[][] = [];
  filtered.forEach((a) => {
    const d = dealById.get(a.dealId);
    const c = d && dealCompany(d);
    if (!d || !c) return;
    const trs = disbursements.filter((x) => x.applicationId === a.id && (x.amount || x.date));
    const disb = trs.reduce((s, x) => s + (x.amount || 0), 0);
    const last = [...trs].sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
    const tat = a.loginDate && a.outcomeDate ? Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000) : '';
    rows.push([
      ...cRow(c, d), lenderNameFor(a.lenderId), a.productId, a.status, a.loginDate, ageOf(a, d) ?? '',
      a.loggedAmount, a.sanctionedAmount, disb || '', last?.date || '', last?.reference || '', a.outcomeDate, tat,
      a.nextAction, a.nextActionDate, a.lenderRemarks, ...cTail(c, d),
    ]);
  });

  // Deals with no lender file yet would otherwise vanish from the export.
  deals.filter((d) => !applications.some((a) => a.dealId === d.id) && (!q || !shownDeals.size || shownDeals.has(d.id))).forEach((d) => {
    const c = dealCompany(d);
    if (!c) return;
    if (q && !c.name.toLowerCase().includes(q)) return;
    rows.push([...cRow(c, d), '', '', 'No lender logged', '', '', '', '', '', '', '', '', '', '', '', '', ...cTail(c, d)]);
  });

  const csv = '﻿' + [HEAD, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const el = document.createElement('a');
  el.href = url;
  const today = new Date().toISOString().slice(0, 10);
  el.download = `finotero-${q ? 'filtered-' : ''}${today}.csv`;
  el.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
