import { useState, type CSSProperties, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, isParked, stg } from '../../../types/pipeline';
import { EditableCell } from '../Editablecell';
import { StageSelect } from '../Stageselect';
import { DeclineReasons } from '../../shared/DeclineReasons';
import { PickCell } from '../../shared/PickCell';
import { Tranches } from '../../shared/Tranches';
import { IconArrow, IconChevD, IconChevR } from '../../icons/icon';
import type { ApiApplication, ApiDisbursement, ApiLender, ApiProduct } from '../../../lib/queries';
import { useChangeApplicationStatus, useDeleteApplication, useUpdateApplication, numOrNull, strOrNull } from '../../../lib/mutations';
import { lastActivity } from '../../../lib/lenderRows';

const DAY = 86400000;

interface Props {
  app: ApiApplication;
  /** Which deal the file is on; set only when the customer has several. */
  dealLabel?: string;
  lenders: ApiLender[];
  products: ApiProduct[];
  tranches: ApiDisbursement[];
  disbursed: number;
  canEdit: boolean;
  onOnePager: () => void;
}

export const LenderRow: FC<Props> = ({ app: a, dealLabel, lenders, products, tranches, disbursed, canEdit, onOnePager }) => {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const updateApp = useUpdateApplication();
  const changeStatus = useChangeApplicationStatus();
  const deleteApp = useDeleteApplication();
  const patch = (changes: Parameters<typeof updateApp.mutate>[0]['changes']) => updateApp.mutate({ app: a, changes });

  const parked = isParked(a.status);
  const lender = a.lenderName || 'Unassigned';
  const product = a.productName || (products.find((p) => p.id === a.productId)?.name ?? '');
  const last = lastActivity(a);

  return (
    <div className={`lendRow${parked ? ' off' : ''}`} style={{ '--sc': stg(a.status).c } as CSSProperties}>
      <div className="lendHead">
        <b>
          {canEdit
            ? <PickCell value={a.lenderId} options={lenders} placeholder={lender} title="Change the lender on this file" onPick={(v) => v && patch({ lenderId: v })} />
            : lender}
        </b>
        <StageSelect status={a.status} short disabled={!canEdit} onChange={(v) => changeStatus.mutate({ app: a, to: v })} />
        {canEdit
          ? <PickCell value={a.productId} options={products} placeholder={product || 'add product'} title="Change the product on this file" onPick={(v) => v && patch({ productId: v })} />
          : product && <span className="lendMut">{product}</span>}
        {dealLabel && <span className="recTag">{dealLabel}</span>}
        <span className="lendLast">{last ? `last activity ${fmtD(last)}` : 'no dated activity'}</span>
      </div>

      <div className="lendBody">
        <div>
          <span>Amounts, ₹ Cr</span>
          <p className="lendAmts">
            <span>Logged <EditableCell disabled={!canEdit} value={a.loggedAmount} type="num" onCommit={(v) => patch({ loggedAmount: numOrNull(v) })} /></span>
            <span>Sanctioned <EditableCell disabled={!canEdit} value={a.sanctionedAmount} type="num" onCommit={(v) => patch({ sanctionedAmount: numOrNull(v) })} /></span>
            {disbursed > 0 && <span>Disbursed <span className="mono" style={{ color: 'var(--gold)' }}>{fmtA(disbursed)}</span></span>}
          </p>
        </div>
        {(canEdit || a.lenderRemarks) && (
          <div>
            <span>{parked ? 'Why it stopped' : 'Lender said'}</span>
            <p><EditableCell disabled={!canEdit} value={a.lenderRemarks} placeholder={parked ? 'why did it stop?' : 'add a note'} width={300} onCommit={(v) => patch({ lenderRemarks: strOrNull(v) })} /></p>
          </div>
        )}
        {!parked && (canEdit || a.nextAction) && (
          <div>
            <span>Next</span>
            <p>
              <EditableCell disabled={!canEdit} value={a.nextAction} placeholder="add a step" width={220} onCommit={(v) => patch({ nextAction: strOrNull(v) })} />
              {a.nextAction && (canEdit || a.nextActionDate) && (
                <> · by <EditableCell disabled={!canEdit} value={a.nextActionDate} type="date" placeholder="add a date" muted onCommit={(v) => patch({ nextActionDate: strOrNull(v) })} /></>
              )}
            </p>
          </div>
        )}
      </div>

      {a.status === 'rejected' && <DeclineReasons app={a} canEdit={canEdit} />}

      {open && (
        <div className="lendMore">
          <div className="lendAmts">
            <span><span className="lbl">Login </span>{fmtD(a.loginDate)}</span>
            <span><span className="lbl">{a.status === 'rejected' ? 'Rejected ' : 'Sanctioned '}</span>{fmtD(a.outcomeDate)}</span>
            {a.loginDate && a.outcomeDate && (
              <span className="mono" style={{ color: 'var(--dim)' }}>
                TAT {Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / DAY)}d
              </span>
            )}
          </div>
          <div>
            <div className="lbl" style={{ marginBottom: 3 }}>Tranches</div>
            <Tranches compact disabled={!canEdit} app={a} tranches={tranches} />
          </div>
          {canEdit && (
            <button
              className="lnk" style={{ alignSelf: 'flex-start', fontSize: 11, color: 'var(--red)' }} disabled={deleteApp.isPending}
              onClick={() => { if (window.confirm(`Delete the ${lender} file? Use Park or Rejected instead if the lender simply said no.`)) deleteApp.mutate(a.id); }}
            >
              Delete this file
            </button>
          )}
        </div>
      )}

      <div className="lendFoot">
        <button className="btn gh" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <IconChevD /> : <IconChevR />}Dates and tranches</button>
        {!parked && <button className="btn gh" onClick={onOnePager}>One-pager</button>}
        <button className="btn gh" onClick={() => navigate(`/file/${a.id}`)}>Open file<IconArrow /></button>
      </div>
    </div>
  );
};
