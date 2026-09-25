import { useMemo, useState, type FC } from 'react';
import { fmtA, fmtD, REN_ST } from '../types/pipeline';
import { mockCustomers } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with real shared customer data once the backend exists —
// currently reuses the same mock dataset every other page reads from.
export const RenewalsPage: FC = () => {
  const [customers] = useState(mockCustomers);
  const todayISO = new Date().toISOString().slice(0, 10);
  const daysUntil = (iso: string) => Math.round((new Date(iso).getTime() - new Date(todayISO).getTime()) / 86400000);

  const rows = useMemo(
    () => customers
      .filter((c) => c.renewalDate)
      .map((c) => ({ c, d: daysUntil(c.renewalDate!) }))
      .sort((a, b) => a.d - b.d),
    [customers],
  );

  return (
    <>
      <div className="top">
        <div><h1>Renewals</h1><div className="subT">Every customer with a renewal date on file</div></div>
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
                    <td className="nm"><button className="heroLink" style={{ fontWeight: 600 }}>{c.name}</button></td>
                    <td style={{ fontSize: 12, color: 'var(--mut)' }}>{c.fi || '—'}</td>
                    <td>{fmtD(c.renewalDate)}</td>
                    <td className="mono" style={{ color: d < 0 ? 'var(--red)' : d <= 30 ? 'var(--gold)' : d <= 90 ? '#9C8420' : 'var(--dim)' }}>
                      {d < 0 ? `${-d}d overdue` : `${d}d`}
                    </td>
                    <td style={{ fontSize: 12 }}>{c.renewalStatus || <span style={{ color: 'var(--dim)' }}>—</span>}</td>
                    <td className="mono" style={{ textAlign: 'right' }}>{fmtA(c.amt)}</td>
                    <td style={{ fontSize: 12, color: 'var(--mut)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.remarks || '—'}</td>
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

export default RenewalsPage;
