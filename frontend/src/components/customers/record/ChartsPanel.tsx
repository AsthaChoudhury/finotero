import type { FC } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorMessage } from '../../../lib/api';
import { filesByStage, limitsByLender } from '../../../lib/charts';
import { crore } from '../../../lib/debt';
import { fmtAmount, fyLabel, type Financials, type YearRow } from '../../../lib/financials';
import type { ApiApplication, ApiCompanyFacility, ApiFinancialYear } from '../../../lib/queries';
import { STAGES } from '../../../types/pipeline';
import { Donut, RowBars, YearBars, type Series } from './Charts';

interface Props {
  yearsQ: UseQueryResult<ApiFinancialYear[]>;
  facilitiesQ: UseQueryResult<ApiCompanyFacility[]>;
  fin?: Financials;
  applications: ApiApplication[];
  docs: { inHand: number; pending: number; query: number };
}

const [C1, C2, C3] = ['var(--ch1)', 'var(--ch2)', 'var(--ch3)'];

/** Pictures of what is on file. Projected years are left out. */
export const ChartsPanel: FC<Props> = ({ yearsQ, facilitiesQ, fin, applications, docs }) => {
  const failed = [yearsQ, facilitiesQ].filter((q) => q.isError && !q.data);
  if (!failed.length && (yearsQ.isPending || facilitiesQ.isPending)) return <div className="panel"><h3>Charts</h3><div className="empty">Loading…</div></div>;

  // The last eight years; more would not fit.
  const actual = (fin?.actual ?? []).slice(-8);
  const labels = actual.map(({ year }) => `${fyLabel(year.year)}${year.basis === 'PROVISIONAL' ? ' (P)' : ''}`);
  const lakh = fin?.scale === 'L';
  const series = (name: string, key: keyof YearRow, color: string, times = 1): Series => ({
    name, color, values: actual.map(({ row }) => (row[key] == null ? null : (row[key] as number) * times)),
  });
  const money = { axis: (v: number) => v.toLocaleString('en-IN'), format: (v: number) => fmtAmount(lakh ? v / 100 : v, fin?.scale ?? 'Cr') };
  const percent = { axis: (v: number) => `${v}%`, format: (v: number) => `${v.toFixed(1)}%` };
  const unit = lakh ? '₹ lakh' : '₹ crore';
  const times = lakh ? 100 : 1;
  const latest = fin?.latest;
  const cycle = latest ? ([['Debtor days', latest.row.dso], ['Inventory days', latest.row.dio], ['Creditor days', latest.row.dpo]] as const)
    .flatMap(([label, value]) => (value == null ? [] : [{ label, value }])) : [];
  const limits = limitsByLender(facilitiesQ.data ?? []);
  const needed = docs.inHand + docs.pending + docs.query;
  const hasMoney = actual.some(({ row }) => [row.revenue, row.opEbitda, row.pat, row.nw, row.debt].some((v) => v != null));

  return (
    <div className="panel">
      <h3>Charts</h3>
      {failed.map((q, i) => (
        <div key={i} className="empty" style={{ color: 'var(--red)' }}>
          Couldn't load everything: {errorMessage(q.error)} <button type="button" className="btn gh" onClick={() => q.refetch()}>Retry</button>
        </div>
      ))}
      {!failed.length && !hasMoney && !cycle.length && !limits.length && !applications.length && !needed && (
        <div className="empty">Nothing to chart yet. Add yearly figures under Financials.</div>
      )}
      <div className="charts">
        <YearBars
          title={`Turnover, operating EBITDA and PAT (${unit})`} labels={labels} {...money}
          series={[series('Turnover', 'revenue', C1, times), series('Operating EBITDA', 'opEbitda', C2, times), series('PAT', 'pat', C3, times)]}
          note={actual.some(({ year }) => year.basis === 'PROVISIONAL') ? '(P) = provisional' : undefined}
        />
        <YearBars title="Margins (%)" labels={labels} {...percent} series={[series('Operating EBITDA margin', 'ebM', C2, 100), series('PAT margin', 'patM', C3, 100)]} />
        <YearBars title={`Net worth and debt (${unit})`} labels={labels} {...money} series={[series('Net worth', 'nw', C1, times), series('Total debt', 'debt', C2, times)]} />
        <RowBars title={`Working-capital cycle${latest ? `, ${fyLabel(latest.year.year)}` : ''}`} rows={cycle} format={(v) => `${Math.round(v)} days`} note="Days of sales or cost, from the latest balance sheet" />
        <RowBars title="Existing limits by lender" rows={limits} format={(v) => `₹${crore(v)} Cr`} note="Sanctioned, else outstanding, from the debt schedule" />
        <Donut title="Lender files by stage" slices={filesByStage(applications, STAGES)} center={String(applications.length)} sub={applications.length === 1 ? 'lender file' : 'lender files'} />
        <Donut
          title="Documents" center={`${docs.inHand}/${needed}`} sub="in hand"
          slices={[{ label: 'In hand', value: docs.inHand, color: C3 }, { label: 'Queried', value: docs.query, color: C2 }, { label: 'Pending from them', value: docs.pending, color: '#8A93A0' }]}
        />
      </div>
    </div>
  );
};
