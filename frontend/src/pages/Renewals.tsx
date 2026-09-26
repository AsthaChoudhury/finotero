import { useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, REN_ST } from '../types/pipeline';
import { EditableCell } from '../components/customers/Editablecell';
import { mockDeals, companyNameFor, lenderNameFor } from '../data/mockData';
import type { Deal } from '../types/deal';
import { CommonActions } from '../components/shared/CommonActions';

const daysUntil = (iso: string) => Math.round((new Date(iso).getTime() - Date.now()) / 86400000);

// Renewal date/status/requirement/remarks live on Deal now, not Company —
// one row per Deal, same grain as the Customers list.
// TODO: replace with real shared deal data once the backend/shared
// store exists — currently reads the same mock dataset as other pages.
export const Renewals: FC = () => {
  const navigate = useNavigate();
  const [deals, setDeals] = useState<Deal[]>(mockDeals);

  const rows = useMemo(
    () => deals
      .filter((d) => d.renewalDate)
      .map((d) => ({ d, days: daysUntil(d.renewalDate!) }))
      .sort((a, b) => a.days - b.days),
    [deals],
  );

  const patch = (id: string, changes: Partial<Deal>) => {
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, ...changes } : d)));
  };

  return (
    <>
      <div className="top">
        <div><h1>Renewals</h1><div className="subT">Every deal with a renewal date, soonest first</div></div>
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
                {rows.map(({ d, days }) => {
                  const existingLenderName = d.existingLenderId ? lenderNameFor(d.existingLenderId) : '';
                  return (
                    <tr key={d.id}>
                      <td className="nm">
                        <button style={{ fontWeight: 600 }} className="lnk" onClick={() => navigate(`/customers/${d.companyId}`)}>{companyNameFor(d.companyId)}</button>
                      </td>
                      <td>
                        {existingLenderName
                          ? <button className="heroLink" style={{ color: 'var(--mut)', fontSize: 12 }} onClick={() => navigate(`/lenders/${encodeURIComponent(existingLenderName)}`)}>{existingLenderName}</button>
                          : <span style={{ color: 'var(--dim)', fontSize: 12 }}>none on file</span>}
                      </td>
                      <td><EditableCell value={d.renewalDate} type="date" onCommit={(v) => patch(d.id, { renewalDate: v })} /></td>
                      <td className="mono" style={{ color: days < 0 ? 'var(--red)' : days <= 30 ? 'var(--gold)' : days <= 90 ? '#9C8420' : 'var(--dim)' }}>
                        {days < 0 ? `${-days}d overdue` : `${days}d`}
                      </td>
                      <td>
                        <select value={d.renewalStatus ?? ''} onChange={(e) => patch(d.id, { renewalStatus: e.target.value || null })} style={{ fontSize: 12 }}>
                          <option value="">—</option>
                          {REN_ST.map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>{fmtA(d.amountRequested)}</td>
                      <td><EditableCell value={d.remarks} muted width={180} onCommit={(v) => patch(d.id, { remarks: v })} /></td>
                    </tr>
                  );
                })}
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
