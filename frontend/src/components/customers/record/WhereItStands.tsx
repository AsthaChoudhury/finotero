import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtD, isSettled, stg } from '../../../types/pipeline';
import type { ApiApplication } from '../../../lib/queries';

/** Next steps on the live files. The totals are in CustomerHeader. */
export const WhereItStands: FC<{ applications: ApiApplication[] }> = ({ applications }) => {
  const navigate = useNavigate();
  const today = new Date().toLocaleDateString('en-CA'); // local date as YYYY-MM-DD
  const live = applications.filter((a) => !isSettled(a.status));
  // Dated steps first, earliest at the top; undated steps last.
  const steps = live
    .filter((a) => a.nextAction)
    .sort((x, y) => (x.nextActionDate || '9999').localeCompare(y.nextActionDate || '9999'));

  return (
    <div className="panel">
      <h3>Where it stands</h3>
      <div style={{ padding: '0 17px 14px' }}>
        {steps.slice(0, 5).map((a) => {
          const late = !!a.nextActionDate && a.nextActionDate.slice(0, 10) < today;
          return (
            <div key={a.id} className="dRow" style={{ cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
              <span className="dK">{a.lenderName || 'Unassigned'} · {stg(a.status).short}</span>
              <span className="dV" style={late ? { color: 'var(--red)' } : undefined}>
                {a.nextAction}{a.nextActionDate ? ` · ${late ? 'was due' : 'due'} ${fmtD(a.nextActionDate)}` : ''}
              </span>
            </div>
          );
        })}
        {!steps.length && (
          <div style={{ fontSize: 12, color: 'var(--dim)' }}>{live.length ? 'No next step is set on any live file.' : 'No live lender files.'}</div>
        )}
      </div>
    </div>
  );
};
