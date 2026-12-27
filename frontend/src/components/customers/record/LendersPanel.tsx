import { Fragment, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, stg } from '../../../types/pipeline';
import { EditableCell } from '../Editablecell';
import { StageSelect } from '../Stageselect';
import { PickCell } from '../../shared/PickCell';
import { Tranches } from '../../shared/Tranches';
import { IconArrow, IconChevD, IconChevR } from '../../icons/icon';
import { disbursedByApp, disbursedOf, type ApiApplication, type ApiDisbursement, type ApiLender, type ApiProduct } from '../../../lib/queries';
import { useChangeApplicationStatus, useDeleteApplication, useUpdateApplication, numOrNull, strOrNull } from '../../../lib/mutations';

const DAY = 86400000;

interface Props {
  applications: ApiApplication[];
  lenders: ApiLender[];
  products: ApiProduct[];
  tranches: ApiDisbursement[];
  /** Permission is still decided per deal, so it is asked per file. */
  canEdit: (a: ApiApplication) => boolean;
}

export const LendersPanel: FC<Props> = ({ applications, lenders, products, tranches, canEdit }) => {
  const navigate = useNavigate();
  const [expandedApp, setExpandedApp] = useState<Record<string, boolean>>({});
  const updateApp = useUpdateApplication();
  const changeStatus = useChangeApplicationStatus();
  const deleteApp = useDeleteApplication();
  const disbByApp = disbursedByApp(tranches);
  const onPatchApp = (a: ApiApplication, changes: Parameters<typeof updateApp.mutate>[0]['changes']) => updateApp.mutate({ app: a, changes });

  const appProduct = (a: ApiApplication) => a.productName || (products.find((p) => p.id === a.productId)?.name ?? '');
  const appLender = (a: ApiApplication) => a.lenderName || 'Unassigned';
  const lenderOpts = [...lenders].sort((a, b) => a.name.localeCompare(b.name));
  const productOpts = products.filter((p) => p.isActive !== false);
  const rej = applications.filter((a) => a.status === 'rejected');
  const custRej = applications.filter((a) => a.status === 'custrej');

  return (
    <div className="panel">
      <h3>Lenders · {applications.length}</h3>
      {applications.length ? (
        <div className="tw" style={{ maxHeight: 'none', border: 'none', borderRadius: 0 }}>
          <table style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th>Lender</th><th>Product</th><th>Stage</th>
                <th style={{ textAlign: 'right' }}>Logged</th><th style={{ textAlign: 'right' }}>Sanctioned</th>
                <th style={{ textAlign: 'right' }}>Disbursed</th><th>Next step</th><th style={{ textAlign: 'right' }}>File</th>
              </tr>
            </thead>
            <tbody>
                {applications.map((a) => {
                  const canLog = canEdit(a);
                  const d2 = disbursedOf(a, disbByApp);
                  const open = !!expandedApp[a.id];
                  return (
                    <Fragment key={a.id}>
                      <tr style={{ cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
                        <td style={{ minWidth: 150, fontWeight: 500 }} onClick={(e) => canLog && e.stopPropagation()}>
                          {canLog
                            ? <PickCell value={a.lenderId} options={lenderOpts} placeholder={appLender(a)} title="Change the lender on this file" onPick={(v) => v && onPatchApp(a, { lenderId: v })} />
                            : appLender(a)}
                        </td>
                        <td style={{ color: 'var(--mut)' }} onClick={(e) => canLog && e.stopPropagation()}>
                          {canLog
                            ? <PickCell value={a.productId} options={productOpts} placeholder={appProduct(a) || '—'} title="Change the product on this file" onPick={(v) => v && onPatchApp(a, { productId: v })} />
                            : appProduct(a) || '—'}
                        </td>
                        <td onClick={(e) => e.stopPropagation()}><StageSelect status={a.status} short disabled={!canLog} onChange={(v) => changeStatus.mutate({ app: a, to: v })} /></td>
                        <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <EditableCell disabled={!canLog} value={a.loggedAmount} type="num" onCommit={(v) => onPatchApp(a, { loggedAmount: numOrNull(v) })} />
                        </td>
                        <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <EditableCell disabled={!canLog} value={a.sanctionedAmount} type="num" onCommit={(v) => onPatchApp(a, { sanctionedAmount: numOrNull(v) })} />
                        </td>
                        <td className="mono" style={{ textAlign: 'right', color: d2 ? 'var(--gold)' : 'var(--dim)' }}>{fmtA(d2)}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <EditableCell disabled={!canLog} value={a.nextAction} placeholder="add a step" muted width={130} onCommit={(v) => onPatchApp(a, { nextAction: strOrNull(v) })} />
                          {a.nextAction && <EditableCell disabled={!canLog} value={a.nextActionDate} type="date" muted onCommit={(v) => onPatchApp(a, { nextActionDate: strOrNull(v) })} />}
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }} onClick={(e) => e.stopPropagation()}>
                          <button className="rowOpen" title="Open this file" onClick={() => navigate(`/file/${a.id}`)}>Open<IconArrow /></button>
                          <button style={{ color: 'var(--dim)', marginLeft: 6 }} title="Dates, remarks, tranches" onClick={() => setExpandedApp((prev) => ({ ...prev, [a.id]: !prev[a.id] }))}>
                            {open ? <IconChevD /> : <IconChevR />}
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr>
                          <td colSpan={8} style={{ background: 'var(--raise)', padding: '11px 8px', height: 'auto' }}>
                            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 12, marginBottom: 8 }}>
                              <span><span className="lbl">Login </span>{fmtD(a.loginDate)}</span>
                              <span><span className="lbl">{a.status === 'rejected' ? 'Rejected ' : 'Sanctioned '}</span>{fmtD(a.outcomeDate)}</span>
                              {a.loginDate && a.outcomeDate && (
                                <span className="mono" style={{ color: 'var(--dim)' }}>
                                  TAT {Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / DAY)}d
                                </span>
                              )}
                            </div>
                            <div style={{ marginBottom: 8 }}>
                              <span className="lbl">What the lender said </span>
                              <EditableCell disabled={!canLog} value={a.lenderRemarks} placeholder="add a note" muted width={300} onCommit={(v) => onPatchApp(a, { lenderRemarks: strOrNull(v) })} />
                            </div>
                            <div>
                              <div className="lbl" style={{ marginBottom: 3 }}>Tranches</div>
                              <Tranches compact disabled={!canLog} app={a} tranches={tranches.filter((t) => t.applicationId === a.id)} />
                            </div>
                            {canLog && (
                              <button
                                className="lnk" style={{ marginTop: 10, fontSize: 11, color: 'var(--red)' }} disabled={deleteApp.isPending}
                                onClick={() => { if (window.confirm(`Delete the ${appLender(a)} file? Use Park or Rejected instead if the lender simply said no.`)) deleteApp.mutate(a.id); }}
                              >
                                Delete this file
                              </button>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
            </tbody>
          </table>
        </div>
      ) : <div className="empty">Not logged with any lender yet.</div>}

      {(rej.length + custRej.length > 0) && (
        <div style={{ padding: '10px 17px 4px', borderTop: '1px solid var(--line)' }}>
          <h3 style={{ fontSize: 12 }}>Did not proceed · {rej.length + custRej.length}</h3>
          {[...rej, ...custRej].map((a) => {
            const canLog = canEdit(a);
            return (
            <div key={a.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                <button className="heroLink">{appLender(a)}</button>
                <span style={{ fontSize: 11, color: stg(a.status).c }}>{stg(a.status).short}</span>
                <span className="mono" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--dim)' }}>{fmtA(a.loggedAmount)}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--mut)', marginTop: 3, lineHeight: 1.5 }} onClick={(e) => e.stopPropagation()}>
                <EditableCell disabled={!canLog} value={a.lenderRemarks} placeholder="why did they pass?" muted width={300} onCommit={(v) => onPatchApp(a, { lenderRemarks: strOrNull(v) })} />
              </div>
            </div>
            );
          })}
        </div>
      )}

    </div>
  );
};
