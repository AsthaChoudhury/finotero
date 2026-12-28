import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { NO_GAP, fundingGap, type CreditFile } from '../../lib/creditRead';
import { fmtAmount } from '../../lib/financials';
import { RowBars } from '../customers/record/Charts';

const cr = (v: number) => fmtAmount(v, 'auto');

/** The financing diagnostic, worked out from the figures on file. */
export const FundingGap: FC<{ file: CreditFile; companyId: string; savedId?: string }> = ({ file, companyId, savedId }) => {
  const link = <Link className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} to={savedId ? `/analytics?diagnostic=${savedId}` : `/analytics?customer=${companyId}`}>{savedId ? 'Open the saved diagnostic' : 'Start a diagnostic'}</Link>;
  const head = <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>Funding gap{link}</h3>;
  const { family } = file.type;
  if (NO_GAP.includes(family)) {
    return (
      <div className="panel">{head}<div className="empty">{family === 'nbfc'
        ? 'A lender has no working-capital cycle. Its lines are sized on net worth, loan-book growth and asset quality.'
        : 'Real-estate funding is sized on the project, not on a working-capital gap.'}</div></div>
    );
  }
  const gap = fundingGap(file.fin, file.loans);
  if ('missing' in gap) return <div className="panel">{head}<div className="empty">To work out the gap, add {gap.missing.join(', ')} under Financials on the customer page.</div></div>;
  const { result: r, notes } = gap;
  const ask = file.ask.amount;
  const asked = !ask ? '' : r.gapFwd <= 0 ? 'no working-capital gap, so the ask needs another basis'
    : ask > r.gapFwd * 1.2 ? 'above the gap; show what else it funds' : ask < r.gapFwd * 0.6 ? `covers ${Math.round((ask / r.gapFwd) * 100)}% of the gap` : 'in line with the gap';
  const tiles: [string, string, string, string?][] = [
    ['Working capital needed', cr(r.wcFwd), `on ${cr(r.fwdRev)} of forward turnover, ${Math.round(r.ccc)}-day cycle`],
    ['Bank ceiling', cr(r.mpbf), 'Tandon Method II'],
    ['Limits today', cr(r.sanctioned), r.bankHeadroom >= 0 ? `${cr(r.bankHeadroom)} of bank headroom` : `${cr(-r.bankHeadroom)} above the ceiling`, r.bankHeadroom < 0 ? 'bad' : undefined],
    [r.gapFwd > 0 ? 'Funding gap' : 'No gap', cr(Math.abs(r.gapFwd)), r.gapFwd > 0 ? 'need less limits today' : 'limits beyond the need', r.gapFwd > 0 ? 'warn' : 'ok'],
    ['Beyond a bank', cr(r.wedge), 'to structure with an NBFC or discounting'],
    ...(ask ? [['The ask', cr(ask), asked] as [string, string, string]] : []),
  ];
  const levers = r.levers.filter((l) => l.amt > 0);
  return (
    <>
      <div className="panel">
        {head}
        <div className="lendGlance">
          {tiles.map(([label, value, note, tone]) => <div key={label}><span>{label}</span><b className={tone ? `tone-${tone}` : undefined}>{value}</b><em>{note}</em></div>)}
        </div>
        <div className="charts">
          <RowBars title="Need against what a bank will fund" format={cr} rows={[{ label: 'Working capital needed', value: Math.max(0, r.wcFwd) }, { label: 'Bank ceiling', value: r.mpbf }, { label: 'Limits today', value: r.sanctioned }]} />
          <RowBars title="Where the cash is tied up" format={(v) => `${Math.round(v)} days`} rows={[{ label: 'Debtors', value: r.dso }, { label: 'Stock', value: r.dio }, { label: 'Creditors, taken off', value: r.dpo }]} note={`${Math.round(r.ccc)} days in all`} />
        </div>
        <p className="ratioFoot" style={{ padding: '0 17px 15px' }}>{notes.join(' ')}</p>
      </div>
      {r.sig.length > 0 && (
        <div className="panel">
          <h3>What this means</h3>
          <ul className="finList">
            {r.sig.map((s) => <li key={s.id}><i className={s.sev === 3 ? 'bad' : s.sev === 2 ? 'warn' : ''}>{s.sev === 3 ? 'Act' : s.sev === 2 ? 'Watch' : 'Note'}</i><b>{s.head}</b><span>{s.body}</span><span>Could suit: {s.prod.join(', ')}</span></li>)}
          </ul>
        </div>
      )}
      {levers.length > 0 && (
        <div className="panel">
          <h3>Cash the business can release itself</h3>
          <div className="debtTable">
            <table className="anlT"><tbody>
              {levers.map((l) => <tr key={l.label}><td>{l.label}<small> · {l.from} to {l.to}</small></td><td className="mono">{cr(l.amt)}{l.annual && ' a year'}</td></tr>)}
            </tbody></table>
          </div>
        </div>
      )}
    </>
  );
};
