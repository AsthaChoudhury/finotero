import { useCallback, useState, type FC } from 'react';
import { errorMessage } from '../../lib/api';
import { industryText, investorKind, ticketText, type Investor } from '../../lib/investors';
import { useDeleteInvestor } from '../../lib/mutations';
import { useInvestors } from '../../lib/queries';
import { InvestorModal } from './InvestorModal';

/** Admins keep the list here. Every customer's Lender match tab checks against it. */
export const InvestorsPanel: FC = () => {
  const investorsQ = useInvestors();
  const remove = useDeleteInvestor();
  const [editing, setEditing] = useState<{ investor?: Investor } | null>(null);
  const close = useCallback(() => setEditing(null), []);
  const list = investorsQ.data ?? [];

  return (
    <div className="panel">
      <h3 style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 9px' }}>
        Investors
        <span className="stgSub">checked against each customer on the Lender match tab</span>
        {investorsQ.data && <button type="button" className="btn gh" style={{ marginLeft: 'auto' }} onClick={() => setEditing({})}>Add an investor</button>}
      </h3>
      {investorsQ.isError ? (
        <div className="empty" style={{ color: 'var(--red)' }}>Couldn't load investors: {errorMessage(investorsQ.error)} <button type="button" className="btn gh" onClick={() => investorsQ.refetch()}>Retry</button></div>
      ) : investorsQ.isPending ? <div className="empty">Loading…</div>
        : !list.length ? <div className="empty">No investors on the list yet.</div> : (
          <div className="debtTable">
            <table className="anlT invT">
              <thead><tr><th>Investor</th><th className="txt">Ticket</th><th className="txt">Industries</th><th className="txt">Stages and notes</th><th aria-label="Actions" /></tr></thead>
              <tbody>
                {list.map((v) => (
                  <tr key={v.id}>
                    <td>{v.name}<small>{investorKind(v.kind)}</small></td>
                    <td className="txt">{ticketText(v) ?? '—'}</td>
                    <td className="txt sec">{industryText(v.industries) || '—'}</td>
                    <td className="txt sec">{v.stages ?? (v.notes ? '' : '—')}{v.notes && <small>{v.notes}</small>}</td>
                    <td>
                      <span className="debtAct">
                        <button type="button" className="btn gh" aria-label={`Edit ${v.name}`} onClick={() => setEditing({ investor: v })}>Edit</button>
                        <button type="button" className="btn gh" aria-label={`Remove ${v.name}`} disabled={remove.isPending} onClick={() => { if (window.confirm(`Remove ${v.name} from the investor list?`)) remove.mutate(v.id); }}>Remove</button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      {editing && <InvestorModal investor={editing.investor} onClose={close} />}
    </div>
  );
};
