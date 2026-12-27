import { useState,type FC,type FocusEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA,fmtD,MANDATE_ST,REN_ST,CADENCE,cadenceOf,MAND_TRIG,MAND_EXCL,isSettled } from '../../../types/pipeline';
import { EditableCell } from '../Editablecell';
import { StatusSelect } from '../../shared/StatusSelect';
import {
IconPlus,IconTrash,IconMail,IconSend,IconClock,IconChevR,IconChevD,IconSpark
} from '../../icons/icon';
import { LogFileModal } from '../LogFileModal';
import { showToast } from '../../shared/Toast';
import { PickCell } from '../../shared/PickCell';
import { LenderComposer } from '../../shared/Composers';
import { ComposeModal } from '../../shared/ComposeModal';
import { MandateModal } from '../MandateModal';
import { lenderEmails,mandateEmail,mandateForward } from '../../../lib/messages';
import {
useDriveStatus,type ApiApplication,type ApiDeal,type ApiLender,type ApiProduct,type ApiUser
} from '../../../lib/queries';
import {
useChangeApplicationStatus,useClaimDeal,useEnsureDriveFolder,useReleaseDeal,useDeleteDeal,useUpdateDeal,
numOrNull,strOrNull
} from '../../../lib/mutations';

const DAY = 86400000;
const plural = (n: number, noun: string) => (n ? `${n} ${noun}${n === 1 ? '' : 's'}` : '');

interface DealSectionProps {
  deal: ApiDeal;
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  companyEmail: string | null;
  users: ApiUser[] | undefined;
  isAdmin: boolean;
  currentUserId: string | undefined;
}

export const DealPanel: FC<DealSectionProps> = ({ deal: d, applications: list, lenders, products, companyEmail, users, isAdmin, currentUserId }) => {
  const navigate = useNavigate();
  const [logOpen, setLogOpen] = useState(false);
  const canLog = isAdmin || (!!currentUserId && d.assignedToId === currentUserId);
  const [mandOpen, setMandOpen] = useState(false);
  const [lenderMsg, setLenderMsg] = useState<'file_to_lender' | 'lender_status' | null>(null);
  const [mandateView, setMandateView] = useState<'draft' | 'view' | null>(null);
  const [mandateSend, setMandateSend] = useState<{ kind: 'mandate' | 'mandate_forward'; letter: string } | null>(null);
  const [nowTs] = useState(() => Date.now());

  const updateDeal = useUpdateDeal();
  const changeStatus = useChangeApplicationStatus();
  const deleteDeal = useDeleteDeal();
  const claim = useClaimDeal();
  const release = useReleaseDeal();
  const driveStatus = useDriveStatus();
  const ensureDrive = useEnsureDriveFolder();
  const onPatchDeal = (changes: Partial<ApiDeal>) => {
    if (!isAdmin && d.assignedToId !== currentUserId) { showToast('Claim this customer first to make changes'); return; }
    updateDeal.mutate({ deal: d, changes });
  };

  const agentUsers = (users ?? []).filter((u) => u.role === 'AGENT' && u.isActive !== false);
  const productName = (id: string | null) => products.find((p) => p.id === id)?.name ?? '';
  const appLender = (a: ApiApplication) => a.lenderName || 'Unassigned';

  const lenderOpts = [...lenders].sort((a, b) => a.name.localeCompare(b.name));
  const rej = list.filter((a) => a.status === 'rejected');
  const custRej = list.filter((a) => a.status === 'custrej');
  const live = list.filter((a) => !isSettled(a.status));
  const tats = list.filter((a) => a.loginDate && a.outcomeDate).map((a) => Math.round((new Date(a.outcomeDate!).getTime() - new Date(a.loginDate!).getTime()) / DAY)).filter((v) => v >= 0).sort((x, y) => x - y);
  const best = list.reduce((m, a) => Math.max(m, a.sanctionedAmount || 0), 0);
  const firstLogin = list.map((a) => a.loginDate).filter(Boolean).sort()[0];
  const mand = MANDATE_ST.find((m) => m.id === d.mandateStatus) || MANDATE_ST[0];
  const assignedName = d.assignedToId ? (users?.find((u) => u.id === d.assignedToId)?.name ?? 'Assigned') : null;
  const existingLenderName = lenders.find((l) => l.id === d.existingLenderId)?.name ?? '';

  const covBits: [string, string | number][] = [
    ['Lenders approached', list.length], ['Live now', live.length], ['Lender rejected', rej.length],
    ['Customer dropped', custRej.length], ['Best sanction', best ? fmtA(best) : '—'],
    ['Median TAT', tats.length ? `${tats[Math.floor(tats.length / 2)]}d` : '—'],
    ['First login', firstLogin ? fmtD(firstLogin) : 'not logged'],
  ];

  const blurNum = (field: keyof ApiDeal) => (e: FocusEvent<HTMLInputElement>) => {
    const v = numOrNull(e.target.value);
    if (v !== d[field]) onPatchDeal({ [field]: v });
  };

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

      <div style={{ borderTop: '1px solid var(--line)' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer', fontSize: 12 }} onClick={() => setMandOpen((o) => !o)}>
          <span style={{ color: 'var(--dim)' }}>{mandOpen ? <IconChevD /> : <IconChevR />}</span>
          Mandate
          {d.mandateFeePct != null && <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--dim)' }}>{d.mandateFeePct}% fee</span>}
          <span style={{ marginLeft: 'auto', fontSize: 11, letterSpacing: 0, textTransform: 'none', color: 'var(--dim)' }}>{mandOpen ? 'hide' : 'open'}</span>
        </h3>
        {mandOpen && (
          <div style={{ padding: '0 17px 15px' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 9 }}>
              <StatusSelect disabled={!canLog} status={d.mandateStatus ?? 'pending'} list={MANDATE_ST} onChange={(v) => onPatchDeal({ mandateStatus: v })} />
              {d.mandateText ? (
                <>
                  <button className="btn" onClick={() => setMandateView('view')}>View</button>
                  <button className="btn" style={{ color: 'var(--gold)' }} disabled={!canLog} onClick={() => setMandateView('draft')}><IconSpark />Redraft</button>
                  <button className="btn" disabled={!canLog} onClick={() => setMandateSend({ kind: 'mandate', letter: d.mandateText! })}><IconMail />Email</button>
                </>
              ) : (
                <button className="btn" style={{ color: 'var(--gold)' }} disabled={!canLog} onClick={() => setMandateView('draft')}><IconSpark />Draft mandate</button>
              )}
              {d.mandateStatus === 'signed' && (
                <button className="btn pri" disabled={!canLog} onClick={() => setMandateSend({ kind: 'mandate_forward', letter: d.mandateText ?? '' })}><IconSend />Forward to lender</button>
              )}
              {mandateView && (
                <MandateModal
                  deal={d} company={{ name: d.companyName }} productName={productName(d.productId)} mode={mandateView} canEdit={canLog}
                  onEmail={(letter) => { setMandateView(null); setMandateSend({ kind: 'mandate', letter }); }}
                  onClose={() => setMandateView(null)}
                />
              )}
              {mandateSend && (
                <ComposeModal
                  title={mandateSend.kind === 'mandate' ? 'Email the mandate' : 'Forward the signed mandate'} who={d.companyName}
                  channels={['email']} initialKind={mandateSend.kind}
                  draft={(k) => (k === 'mandate'
                    ? mandateEmail({ company: { name: d.companyName }, letter: mandateSend.letter })
                    : mandateForward({
                      company: { name: d.companyName }, deal: d, productName: productName(d.productId),
                      lenders: live.map(appLender), letter: mandateSend.letter || null,
                    }))}
                  to={{ email: mandateSend.kind === 'mandate' ? companyEmail : lenderEmails(list, lenders).join(', ') }}
                  context={{ companyId: d.companyId, dealId: d.id }}
                  onClose={() => setMandateSend(null)}
                />
              )}
            </div>
            {(d.mandateApprovedAt || d.mandateSentAt || d.mandateFwdAt) && (
              <div className="mono" style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>
                {[d.mandateApprovedAt && `drafted ${fmtD(d.mandateApprovedAt)}`, d.mandateSentAt && `sent ${fmtD(d.mandateSentAt)}`, d.mandateFwdAt && `forwarded ${fmtD(d.mandateFwdAt)}`].filter(Boolean).join(' · ')}
              </div>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
              <label style={{ display: 'block' }}>
                <div className="lbl">Fee %</div>
                <input disabled={!canLog} key={`fee-${d.mandateFeePct}`} type="number" step={0.05} defaultValue={d.mandateFeePct ?? ''} onBlur={blurNum('mandateFeePct')} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Signed on</div>
                <input disabled={!canLog} type="date" value={d.mandateDate ?? ''} onChange={(e) => onPatchDeal({ mandateDate: strOrNull(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Validity (months)</div>
                <input disabled={!canLog} key={`val-${d.mandateValidityMonths}`} type="number" defaultValue={d.mandateValidityMonths ?? ''} onBlur={blurNum('mandateValidityMonths')} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Minimum fee</div>
                <input disabled={!canLog} key={`min-${d.mandateMinFee}`} type="number" defaultValue={d.mandateMinFee ?? ''} onBlur={blurNum('mandateMinFee')} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Fee payable on</div>
                <select disabled={!canLog} value={d.mandateTrigger || 'disbursement'} onChange={(e) => onPatchDeal({ mandateTrigger: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  {MAND_TRIG.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Scope</div>
                <select disabled={!canLog} value={d.mandateExclusive || 'Non-exclusive'} onChange={(e) => onPatchDeal({ mandateExclusive: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  {MAND_EXCL.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            </div>
            {d.mandateDate && d.mandateValidityMonths && (() => {
              const exp = new Date(d.mandateDate!);
              exp.setMonth(exp.getMonth() + d.mandateValidityMonths!);
              const dl = Math.round((exp.getTime() - nowTs) / DAY);
              return (
                <div className="mono" style={{ fontSize: 11, marginTop: 8, color: dl < 0 ? 'var(--red)' : dl <= 30 ? 'var(--gold)' : 'var(--dim)' }}>
                  {dl < 0 ? `Mandate expired ${-dl}d ago` : `Mandate valid — ${dl}d left`}
                </div>
              );
            })()}
          </div>
        )}
      </div>

      <div style={{ borderTop: '1px solid var(--line)', padding: '10px 17px 4px' }}>
        <h3 style={{ fontSize: 12, marginBottom: 6 }}>Details</h3>
        <div className="dRow"><span className="dK">Requirement</span><span className="dV"><EditableCell disabled={!canLog} value={d.amountRequested} type="num" placeholder="add amount" onCommit={(v) => onPatchDeal({ amountRequested: numOrNull(v) })} /></span></div>
        <div className="dRow"><span className="dK">Product</span><span className="dV">
          <select className="q" disabled={!canLog} value={d.productId ?? ''} onChange={(e) => onPatchDeal({ productId: e.target.value || null })}>
            <option value="">—</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </span></div>
        <div className="dRow"><span className="dK">Existing lender</span><span className="dV">
          <PickCell
            disabled={!canLog}
            value={d.existingLenderId} options={lenderOpts} placeholder="none on file" blankLabel="None"
            title="Who the customer banks with today" onPick={(v) => onPatchDeal({ existingLenderId: v })}
          />
          {existingLenderName && (
            <button className="lnk" style={{ fontSize: 11, marginLeft: 6 }} onClick={() => navigate(`/lenders/${encodeURIComponent(existingLenderName)}`)}>open</button>
          )}
        </span></div>
        <div className="dRow"><span className="dK">Referred by</span><span className="dV"><EditableCell disabled={!canLog} value={d.referrer} placeholder="add source" width={150} onCommit={(v) => onPatchDeal({ referrer: strOrNull(v) })} /></span></div>
        <div className="dRow"><span className="dK">Update cadence</span><span className="dV">
          <select className="q" disabled={!canLog} value={d.cadence || 'off'} onChange={(e) => onPatchDeal({ cadence: e.target.value })}>
            {CADENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <span style={{ fontSize: 11, color: 'var(--dim)', marginLeft: 6 }}>
            {cadenceOf({ cadence: d.cadence ?? undefined }).why}{cadenceOf({ cadence: d.cadence ?? undefined }).days ? ` · every ${cadenceOf({ cadence: d.cadence ?? undefined }).days}d` : ''}
            {d.lastStatusAt ? ` · last update ${fmtD(d.lastStatusAt)}` : ''}
          </span>
        </span></div>
        <div className="dRow"><span className="dK">Renewal</span><span className="dV">
          <EditableCell disabled={!canLog} value={d.renewalDate} type="date" placeholder="add date" onCommit={(v) => onPatchDeal({ renewalDate: strOrNull(v) })} />
          <select className="q" disabled={!canLog} style={{ fontSize: 12, marginLeft: 6 }} value={d.renewalStatus ?? ''} onChange={(e) => onPatchDeal({ renewalStatus: e.target.value || null })}>
            <option value="">—</option>
            {REN_ST.map((p) => <option key={p}>{p}</option>)}
          </select>
        </span></div>
        <div className="dRow"><span className="dK">Drive folder</span><span className="dV">
          {d.driveFolderUrl
            ? <a href={d.driveFolderUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>Open folder ↗</a>
            : <span style={{ color: 'var(--dim)', fontSize: 12 }}>not linked</span>}
          {driveStatus.data?.enabled && canLog && (
            <button
              className="lnk" style={{ fontSize: 12, marginLeft: 10 }} disabled={ensureDrive.isPending}
              title={d.driveFolderUrl ? 'Add folders for documents added to the checklist since' : 'Make a folder with a subfolder per document and share it with the customer'}
              onClick={() => ensureDrive.mutate(d.id)}
            >
              {ensureDrive.isPending ? 'Working…' : d.driveFolderUrl ? 'Refresh folders' : 'Create Drive folder'}
            </button>
          )}
        </span></div>
        <div style={{ margin: '12px 0' }}>
          <div className="lbl" style={{ marginBottom: 5 }}>Remarks</div>
          <textarea
            disabled={!canLog}
            key={`rem-${d.remarks ?? ''}`} rows={3} defaultValue={d.remarks ?? ''}
            placeholder="what you need to remember about this deal" style={{ width: '100%', resize: 'vertical', fontSize: 12 }}
            onBlur={(e) => { const v = strOrNull(e.target.value); if (v !== d.remarks) onPatchDeal({ remarks: v }); }}
          />
        </div>
      </div>

      
    </div>
  );
};
