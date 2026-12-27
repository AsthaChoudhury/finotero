import { useState,type FC } from 'react';
import { fmtA,fmtD,MANDATE_ST,isSettled } from '../../../types/pipeline';
import { IconPlus,IconTrash,IconSend,IconClock } from '../../icons/icon';
import { LogFileModal } from '../LogFileModal';
import { showToast } from '../../shared/Toast';
import { LenderComposer } from '../../shared/Composers';
import type { ApiApplication,ApiDeal,ApiLender,ApiProduct,ApiUser } from '../../../lib/queries';
import {
useChangeApplicationStatus,useClaimDeal,useReleaseDeal,useDeleteDeal,useUpdateDeal
} from '../../../lib/mutations';

const DAY = 86400000;
const plural = (n: number, noun: string) => (n ? `${n} ${noun}${n === 1 ? '' : 's'}` : '');

interface DealSectionProps {
  deal: ApiDeal;
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  users: ApiUser[] | undefined;
  isAdmin: boolean;
  currentUserId: string | undefined;
}

/** One deal at a glance with its actions. Its mandate and fields are in DealDetailsPanel. */
export const DealPanel: FC<DealSectionProps> = ({ deal: d, applications: list, lenders, products, users, isAdmin, currentUserId }) => {
  const [logOpen, setLogOpen] = useState(false);
  const canLog = isAdmin || (!!currentUserId && d.assignedToId === currentUserId);
  const [lenderMsg, setLenderMsg] = useState<'file_to_lender' | 'lender_status' | null>(null);

  const updateDeal = useUpdateDeal();
  const changeStatus = useChangeApplicationStatus();
  const deleteDeal = useDeleteDeal();
  const claim = useClaimDeal();
  const release = useReleaseDeal();
  const onPatchDeal = (changes: Partial<ApiDeal>) => {
    if (!isAdmin && d.assignedToId !== currentUserId) { showToast('Claim this customer first to make changes'); return; }
    updateDeal.mutate({ deal: d, changes });
  };

  const agentUsers = (users ?? []).filter((u) => u.role === 'AGENT' && u.isActive !== false);
  const productName = (id: string | null) => products.find((p) => p.id === id)?.name ?? '';

  const rej = list.filter((a) => a.status === 'rejected');
  const custRej = list.filter((a) => a.status === 'custrej');
  const live = list.filter((a) => !isSettled(a.status));
  const tats = list.filter((a) => a.loginDate && a.outcomeDate).map((a) => Math.round((new Date(a.outcomeDate!).getTime() - new Date(a.loginDate!).getTime()) / DAY)).filter((v) => v >= 0).sort((x, y) => x - y);
  const best = list.reduce((m, a) => Math.max(m, a.sanctionedAmount || 0), 0);
  const firstLogin = list.map((a) => a.loginDate).filter(Boolean).sort()[0];
  const mand = MANDATE_ST.find((m) => m.id === d.mandateStatus) || MANDATE_ST[0];
  const assignedName = d.assignedToId ? (users?.find((u) => u.id === d.assignedToId)?.name ?? 'Assigned') : null;

  const covBits: [string, string | number][] = [
    ['Lenders approached', list.length], ['Live now', live.length], ['Lender rejected', rej.length],
    ['Customer dropped', custRej.length], ['Best sanction', best ? fmtA(best) : '—'],
    ['Median TAT', tats.length ? `${tats[Math.floor(tats.length / 2)]}d` : '—'],
    ['First login', firstLogin ? fmtD(firstLogin) : 'not logged'],
  ];

  return (
    <div className="panel">
      {logOpen && (
        <LogFileModal
          deal={d} companyName={d.companyName} applications={list}
          lenders={lenders} products={products} isAdmin={isAdmin}
          onClose={() => setLogOpen(false)}
        />
      )}
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
        {productName(d.productId) || 'Deal'} <span className="mono" style={{ fontSize: 13, color: 'var(--mut)' }}>{fmtA(d.amountRequested)}</span>
        <span className="stpill" style={{ color: mand.c, background: mand.c + '1A', letterSpacing: 0, textTransform: 'none' }}>{mand.s} mandate</span>
        {isAdmin && (
          <select
            style={{ fontSize: 11, marginLeft: 'auto' }} value={d.assignedToId || ''}
            disabled={!users}
            title={users ? undefined : 'Team list unavailable'}
            onChange={(e) => onPatchDeal({ assignedToId: e.target.value || null })}
          >
            <option value="">Unassigned</option>
            {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            {d.assignedToId && !agentUsers.some((u) => u.id === d.assignedToId) && <option value={d.assignedToId}>{assignedName}</option>}
          </select>
        )}
        {!isAdmin && (assignedName
          ? <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
              <span className="ownTag" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--mut)' }}>{d.assignedToId === currentUserId ? 'Yours' : assignedName}</span>
              {d.assignedToId === currentUserId && (
                <button
                  className="lnk" style={{ fontSize: 11, fontWeight: 400, letterSpacing: 0, textTransform: 'none' }} disabled={release.isPending}
                  onClick={() => { if (window.confirm('Hand this deal back to the unclaimed pool?')) release.mutate(d.id); }}
                >
                  Release
                </button>
              )}
            </span>
          : <span style={{ display: 'inline-flex', gap: 6, alignItems: 'center', marginLeft: 'auto' }}>
              <span className="ownTag" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--amb)' }}>Unassigned</span>
              <button className="btn pri" style={{ fontSize: 11, letterSpacing: 0, textTransform: 'none' }} disabled={claim.isPending} onClick={() => claim.mutate(d.id)}>Claim</button>
            </span>)}
      </h3>

      <div style={{ padding: '0 17px 13px' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 9 }}>
          <button
            className="btn pri" disabled={!canLog} onClick={() => setLogOpen(true)}
            title={canLog ? undefined : 'Only the assigned agent or an admin can log files on this deal'}
          >
            <IconPlus />Add lenders
          </button>
          <button className="btn" disabled={!canLog} onClick={() => setLenderMsg('file_to_lender')}><IconSend />Send file to lender</button>
          <button className="btn" disabled={!canLog} onClick={() => setLenderMsg('lender_status')}><IconClock />Status update to lender</button>
          {lenderMsg && <LenderComposer dealId={d.id} kind={lenderMsg} onClose={() => setLenderMsg(null)} />}
          <button
            className="btn gh" style={{ marginLeft: 'auto' }}
            disabled={!canLog || !live.length}
            onClick={() => live.forEach((a) => changeStatus.mutate({ app: a, to: 'hold', reason: 'Parked all on hold' }))}
          >
            Park all on hold
          </button>
          {canLog && (
            <button
              className="btn gh" style={{ color: 'var(--red)' }} disabled={deleteDeal.isPending}
              title="Delete this deal and its lender files"
              onClick={() => {
                const label = productName(d.productId) || 'this deal';
                if (window.confirm(`Delete ${label}${list.length ? ` and its ${plural(list.length, 'lender file')}` : ''}? This can't be undone from the app.`)) deleteDeal.mutate(d.id);
              }}
            >
              <IconTrash />Delete deal
            </button>
          )}
        </div>
        <div className="covLine">
          {covBits.map(([l, v], i) => <span key={i}><b className="mono">{v}</b>{l}</span>)}
        </div>
      </div>
    </div>
  );
};
