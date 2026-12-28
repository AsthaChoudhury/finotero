import { Fragment, useMemo, useState, type FC, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { MergeModal } from './MergeModal';
import { dealsWithoutAmount, placeholderFiles, similarCompanies } from '../../lib/dataQuality';
import { useAuth } from '../../context/AuthContext';
import { useApplications, useCompanies, useDeals, useDisbursements, type ApiCompany } from '../../lib/queries';

const SHOWN = 6;

const Finding: FC<{ title: string; note: string; items: { key: string; node: ReactNode }[] }> = ({ title, note, items }) => {
  const [all, setAll] = useState(false);
  return (
    <div className="dqRow">
      <div className="dqTitle">{title}</div>
      <div className="dqNote">{note}</div>
      <ul className="dqList">
        {(all ? items : items.slice(0, SHOWN)).map((i) => <li key={i.key}>{i.node}</li>)}
      </ul>
      {items.length > SHOWN && (
        <button type="button" className="btn gh dqMore" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Show fewer' : `Show all ${items.length}`}
        </button>
      )}
    </div>
  );
};

/** Lists what bends the figures and links to where each is fixed. Admins can merge customers from here. Hidden when there is nothing to fix. */
export const DataQualityPanel: FC = () => {
  const navigate = useNavigate();
  const isAdmin = useAuth().currentUser?.role === 'ADMIN';
  const [merging, setMerging] = useState<ApiCompany[] | null>(null);
  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const disbQ = useDisbursements();

  const found = useMemo(() => {
    if (!companiesQ.data || !dealsQ.data || !appsQ.data || !disbQ.data) return null;
    const noAmount = new Map<string, { id: string; name: string; deals: number }>();
    dealsWithoutAmount(dealsQ.data, appsQ.data).forEach((d) => {
      const row = noAmount.get(d.companyId) ?? { id: d.companyId, name: d.companyName, deals: 0 };
      noAmount.set(d.companyId, { ...row, deals: row.deals + 1 });
    });
    return {
      ...similarCompanies(companiesQ.data),
      noAmount: [...noAmount.values()],
      placeholders: placeholderFiles(appsQ.data, disbQ.data),
    };
  }, [companiesQ.data, dealsQ.data, appsQ.data, disbQ.data]);

  const failed = [companiesQ, dealsQ, appsQ, disbQ].filter((q) => q.isError);
  if (!found && !failed.length) return null;
  if (found && !found.same.length && !found.alike.length && !found.noAmount.length && !found.placeholders.length) return null;

  const link = (to: string, text: string) => <button type="button" className="dqLink" onClick={() => navigate(to)}>{text}</button>;
  const group = (list: ApiCompany[]) => ({
    key: list.map((c) => c.id).join('|'),
    node: (
      <>
        {list.map((c, i) => <Fragment key={c.id}>{i > 0 && ' / '}{link(`/customers/${c.id}`, c.name)}</Fragment>)}
        {isAdmin && (
          <button type="button" className="btn gh dqMerge" aria-label={`Merge ${list.map((c) => c.name).join(' and ')}`} onClick={() => setMerging(list)}>Merge…</button>
        )}
      </>
    ),
  });
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

  return (
    <div className="panel">
      <h3>
        Data quality
        <span className="stgSub">Things that make the figures read higher or lower than the truth</span>
      </h3>
      <div className="stgBody">
        {!found ? (
          <div className="empty" style={{ color: 'var(--red)', paddingLeft: 0 }}>
            Could not check the data.{' '}
            <button type="button" className="btn gh" onClick={() => failed.forEach((q) => q.refetch())}>Retry</button>
          </div>
        ) : (
          <>
            {found.placeholders.length > 0 && (
              <Finding
                title={n(found.placeholders.length, 'placeholder lender file', 'placeholder lender files')}
                note="No lender, amount, date or remark, on deals that do have real lenders. They still count as lender files."
                items={found.placeholders.map((f) => ({ key: f.id, node: link(`/file/${f.id}`, f.companyName) }))}
              />
            )}
            {found.same.length > 0 && (
              <Finding
                title={n(found.same.length, 'company is entered more than once', 'companies are entered more than once')}
                note="Their deals, documents and figures are split between the records."
                items={found.same.map(group)}
              />
            )}
            {found.alike.length > 0 && (
              <Finding
                title={n(found.alike.length, 'set of names looks alike', 'sets of names look alike')}
                note="Some of these will be separate companies. Worth a look, not a cleanup."
                items={found.alike.map(group)}
              />
            )}
            {found.noAmount.length > 0 && (
              <Finding
                title={n(found.noAmount.length, 'live customer has a deal with no amount', 'live customers have a deal with no amount')}
                note="The pipeline total leaves these deals out, so it reads lower than the real one."
                items={found.noAmount.map((c) => ({
                  key: c.id,
                  node: <>{link(`/customers/${c.id}?tab=details`, c.name)}{c.deals > 1 && ` (${c.deals} deals)`}</>,
                }))}
              />
            )}
          </>
        )}
      </div>
      {merging && <MergeModal companies={merging} deals={dealsQ.data ?? []} files={appsQ.data ?? []} onClose={() => setMerging(null)} />}
    </div>
  );
};
