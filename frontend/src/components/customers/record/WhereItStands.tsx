import type { FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, isSettled, stg } from '../../../types/pipeline';
import type { ApiApplication } from '../../../lib/queries';

interface Props {
  applications: ApiApplication[];
  requirement: number;
  sanctioned: number;
  disbursed: number;
  /** null when no checklist is set up, so it does not read as complete. */
  docsOutstanding: number | null;
}

export const WhereItStands: FC<Props> = ({ applications, requirement, sanctioned, disbursed, docsOutstanding }) => {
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
        <div className="covLine">
          <span><b className="mono">{fmtA(requirement)}</b>Requirement</span>
          <span><b className="mono">{fmtA(sanctioned)}</b>Sanctioned</span>
          <span><b className="mono">{fmtA(disbursed)}</b>Disbursed</span>
          <span><b className="mono">{live.length} of {applications.length}</b>Files live</span>
          <span><b className="mono">{docsOutstanding ?? '—'}</b>Documents outstanding</span>
        </div>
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
        {live.length > 0 && !steps.length && <div style={{ fontSize: 12, color: 'var(--dim)' }}>No next step is set on any live file.</div>}
      </div>
    </div>
  );
};
