import { useMemo, useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import { errorMessage } from '../../lib/api';
import { openAsk } from '../../lib/debt';
import { fmtAmount } from '../../lib/financials';
import { businessType } from '../../lib/businessTypes';
import { useApplications, useCompanies, useDeals } from '../../lib/queries';
import { isSettled } from '../../types/pipeline';

/** Every customer, each opening its own Analytics page. */
export const CustomerPicker: FC = () => {
  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const [find, setFind] = useState('');
  const rows = useMemo(() => {
    const apps = appsQ.data ?? [];
    const q = find.trim().toLowerCase();
    return (companiesQ.data ?? []).filter((c) => [c.name, ...(c.formerNames ?? [])].some((n) => n.toLowerCase().includes(q)))
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((c) => {
        const files = apps.filter((a) => a.companyId === c.id);
        return { c, ask: openAsk((dealsQ.data ?? []).filter((d) => d.companyId === c.id), files), live: files.filter((a) => !isSettled(a.status)).length };
      });
  }, [companiesQ.data, dealsQ.data, appsQ.data, find]);
  const failed = [companiesQ, dealsQ, appsQ].find((q) => q.isError && !q.data);

  return (
    <div className="panel">
      <h3>Customers</h3>
      <div style={{ padding: '0 17px 12px' }}>
        <input className="q" type="search" aria-label="Find a customer" placeholder="Find a customer" value={find} onChange={(e) => setFind(e.target.value)} />
      </div>
      {failed ? (
        <div className="empty" style={{ color: 'var(--red)' }}>
          Couldn't load the customers: {errorMessage(failed.error)} <button type="button" className="btn gh" onClick={() => failed.refetch()}>Retry</button>
        </div>
      ) : companiesQ.isPending || dealsQ.isPending || appsQ.isPending ? <div className="empty">Loading…</div>
        : !rows.length ? <div className="empty">{find ? 'No customer has that name.' : 'No customers yet.'}</div> : (
          <div className="debtTable">
            <table className="anlT">
              <thead><tr><th>Customer</th><th style={{ textAlign: 'left' }}>Type of business</th><th>Open ask</th><th>Live files</th></tr></thead>
              <tbody>
                {rows.map(({ c, ask, live }) => (
                  <tr key={c.id}>
                    <td><Link className="lnk" style={{ fontWeight: 600 }} to={`/analytics/${c.id}`}>{c.name}</Link></td>
                    <td style={{ textAlign: 'left' }}>{c.businessType ? businessType(c.businessType).name : '—'}</td>
                    <td className="mono">{fmtAmount(ask, 'auto')}</td><td className="mono">{live || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
    </div>
  );
};
