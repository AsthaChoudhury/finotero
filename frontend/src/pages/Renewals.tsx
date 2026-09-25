import { useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, REN_ST } from '../types/pipeline';
import { EditableCell } from '../components/customers/Editablecell';
import { mockCustomers } from '../data/mockData';
import type { Customer } from '../types/customer';
import { CommonActions } from '../components/shared/CommonActions';

const daysUntil = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86400000);

// TODO: replace with real shared customer data once the backend/shared
// store exists — currently reads the same mock dataset as other pages.
export const Renewals: FC = () => {
  const navigate = useNavigate();
  const [customers, setCustomers] = useState<Customer[]>(mockCustomers);

  const rows = useMemo(
    () => customers
      .filter((c) => c.renewalDate)
      .map((c) => ({ c, d: daysUntil(c.renewalDate!) }))
      .sort((a, b) => a.d - b.d),
    [customers],
  );

  const patch = (id: string, changes: Partial<Customer>) => {
    setCustomers((prev) => prev.map((c) => (c.id === id ? { ...c, ...changes } : c)));
  };

  return (
    <>
      <div className="top">
        <div><h1>Renewals</h1><div className="subT">Every customer with a renewal date, soonest first</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        {rows.length ? (
          <div className="tw" style={{ maxHeight: 'none' }}>
            <table style={{ minWidth: 760 }}>
              <thead>
                <tr>
                  <th className="nm">Customer</th>
                  <th>FI</th>
                  <th>Renewal date</th>
                  <th>Days</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Requirement</th>
                  <th>Remarks</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ c, d }) => (
                  <tr key={c.id}>
                    <td className="nm">
                      <button style={{ fontWeight: 600 }} className="lnk" onClick={() => navigate(`/customers/${c.id}`)}>{c.name}</button>
                    </td>
                    <td>
                      {c.fi
                        ? <button className="heroLink" style={{ color: 'var(--mut)', fontSize: 12 }} onClick={() => navigate(`/lenders/${encodeURIComponent(c.fi)}`)}>{c.fi}</button>
                        : <EditableCell value={c.fi} muted onCommit={(v) => patch(c.id, { fi: v })} />}
                    </td>
                    <td><EditableCell value={c.renewalDate} type="date" onCommit={(v) => patch(c.id, { renewalDate: v })} /></td>
                    <td className="mono" style={{ color: d < 0 ? 'var(--red)' : d <= 30 ? 'var(--gold)' : d <= 90 ? '#9C8420' : 'var(--dim)' }}>
                      {d < 0 ? `${-d}d overdue` : `${d}d`}
                    </td>
                    <td>
                      <select value={c.renewalStatus} onChange={(e) => patch(c.id, { renewalStatus: e.target.value })} style={{ fontSize: 12 }}>
                        <option value="">—</option>
                        {REN_ST.map((s) => <option key={s} value={s}>{s}</option>)}
                      </select>
                    </td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fmtA(c.amt)}</td>
                    <td><EditableCell value={c.remarks} muted width={180} onCommit={(v) => patch(c.id, { remarks: v })} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel"><div className="empty">No renewal dates set yet.</div></div>
        )}
      </div>
    </>
  );
};

export default Renewals;
