import type { FC } from 'react';
import { errorMessage } from '../../../lib/api';
import type { Family } from '../../../lib/businessTypes';
import { investorKind, matchInvestors } from '../../../lib/investors';
import { useInvestors } from '../../../lib/queries';

const TONE = { pass: 'ok', fail: 'bad', unknown: undefined };
const LABEL = { pass: 'Fits', fail: 'Does not fit', unknown: 'Not known' };

/** The investor list against this deal's ask and the customer's industry. */
export const InvestorMatch: FC<{ ask: number | null; family: Family }> = ({ ask, family }) => {
  const investorsQ = useInvestors();
  const fits = matchInvestors(investorsQ.data ?? [], { ask, family });
  return (
    <div className="panel">
      <h3>Investors {fits.length > 0 && <span className="matchCount">{fits.length}</span>}</h3>
      {investorsQ.isError ? (
        <div className="empty" style={{ color: 'var(--red)' }}>Couldn't load investors: {errorMessage(investorsQ.error)} <button type="button" className="btn gh" onClick={() => investorsQ.refetch()}>Retry</button></div>
      ) : investorsQ.isPending ? <div className="empty">Loading…</div>
        : !fits.length ? <p className="finHint">No investors on file yet. An admin can add them in Settings.</p> : (
          <>
            <p className="finHint">Checked on ticket size and industry only, from what is typed in Settings.</p>
            <ul className="finList invList">
              {fits.map(({ investor: v, checks }) => (
                <li key={v.id}>
                  <b>{v.name}</b> <small>{investorKind(v.kind)}</small>
                  {checks.map((c) => <div key={c.text}><i className={TONE[c.status]}>{LABEL[c.status]}</i>{c.text}</div>)}
                  {v.stages && <span>Stages: {v.stages}</span>}
                  {v.notes && <span>{v.notes}</span>}
                </li>
              ))}
            </ul>
          </>
        )}
    </div>
  );
};
