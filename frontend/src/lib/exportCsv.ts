// Ported from exportCsv() in the HTML — same columns, same CSV-with-BOM
// approach (not a real .xlsx; Excel opens a BOM'd CSV fine, which is all
// the original ever did despite the button saying "Export Excel").
import type { Customer, Application } from '../types/customer';
import { MANDATE_ST } from '../types/pipeline';
import { entityChecklist } from '../types/documents';
import { ENTITY_TYPE_LABELS } from '../types/pipeline';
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

const ageOf = (a: Application, c?: Customer): number | '' => {
  const ref = a.stageAt || a.loginDate || c?.createdAt;
  return ref ? Math.round((Date.now() - new Date(ref).getTime()) / 86400000) : '';
};

const cell = (v: unknown, i: number): string => {
  const s = v == null ? '' : String(v);
  if (s === '') return '';
  if (NUM_COLS.has(i) && !isNaN(Number(s))) return s;
  return `"${s.replace(/"/g, '""').replace(/\r?\n/g, ' ')}"`;
};

export function exportBookCsv(
  customers: Customer[],
  applications: Application[],
  docsByCustomer: Record<string, Record<string, DocRecord>>,
  query = '',
): number {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? applications.filter((a) => customers.find((c) => c.id === a.customerId)?.name.toLowerCase().includes(q))
    : applications;
  const shownC = new Set(filtered.map((a) => a.customerId));

  const docStats = (c: Customer) => {
    const need = entityChecklist(ENTITY_TYPE_LABELS[c.entityType]);
    const records = docsByCustomer[c.id] || {};
    const inHand = need.filter((n) => ['received', 'sent'].includes((records[n] || {}).st || 'pending'));
    const query = need.filter((n) => (records[n] || {}).st === 'query');
    return { need, inHand, query };
  };

  const cRow = (c: Customer) => [c.name, c.fi, c.amt, c.product, c.referredBy, c.email, c.phone];
  const cTail = (c: Customer) => {
    const ds = docStats(c);
    const mand = MANDATE_ST.find((m) => m.id === c.mandateStatus) || MANDATE_ST[0];
    return [c.remarks, c.renewalDate, c.renewalStatus, mand.n, c.mandateFeePct, c.mandateDate,
      ds.inHand.length, ds.need.length, ds.query.length, c.driveLink];
  };

  const rows: unknown[][] = [];
  filtered.forEach((a) => {
    const c = customers.find((x) => x.id === a.customerId);
    if (!c) return;
    const trs = a.disbursements.filter((x) => x.amount || x.date);
    const disb = trs.reduce((s, x) => s + (x.amount || 0), 0);
    const last = [...trs].sort((x, y) => String(y.date).localeCompare(String(x.date)))[0];
    const tat = a.loginDate && a.outcomeDate ? Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000) : '';
    rows.push([
      ...cRow(c), a.lender, a.product, a.status, a.loginDate, ageOf(a, c) ?? '',
      a.loggedAmt, a.sanctionedAmt, disb || '', last?.date || '', last?.utr || '', a.outcomeDate, tat,
      a.nextAction, a.nextDate, a.remarksLender, ...cTail(c),
    ]);
  });

  // Customers with no lender file yet would otherwise vanish from the export.
  customers.filter((c) => !applications.some((a) => a.customerId === c.id) && (!q || !shownC.size || shownC.has(c.id))).forEach((c) => {
    if (q && !c.name.toLowerCase().includes(q)) return;
    rows.push([...cRow(c), '', '', 'No lender logged', '', '', '', '', '', '', '', '', '', '', '', '', ...cTail(c)]);
  });

  const csv = '\ufeff' + [HEAD, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
  const el = document.createElement('a');
  el.href = url;
  const today = new Date().toISOString().slice(0, 10);
  el.download = `finotero-${q ? 'filtered-' : ''}${today}.csv`;
  el.click();
  URL.revokeObjectURL(url);
  return rows.length;
}
