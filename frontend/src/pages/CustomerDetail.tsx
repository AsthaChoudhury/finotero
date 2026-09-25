import { useMemo, useState, type FC } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fmtA, fmtD, MANDATE_ST, PRODUCTS, stg, REN_ST, CADENCE, cadenceOf, guessPhone, MAND_TRIG, MAND_EXCL } from '../types/pipeline';
import { EditableCell } from '../components/customers/Editablecell';
import { StageSelect } from '../components/customers/Stageselect';
import { StatusSelect } from '../components/shared/StatusSelect';
import { DocChips } from '../components/shared/DocChips';
import { ENTITY_TYPE_LABELS } from '../types/pipeline';
import { entityChecklist, type DocRecord } from '../types/documents';
import {
  IconPlus, IconWhatsapp, IconMail, IconSend, IconClock, IconArrow, IconChevR, IconChevD, IconX, IconTrash, IconRefresh, IconSpark,
} from '../components/icons/icon';
import { mockCustomers, mockApplications, mockUsers, mockCustomerDocs } from '../data/mockData';
import type { Application, Disbursement } from '../types/customer';
import { CommonActions } from '../components/shared/CommonActions';

const isSettled = (status: string) => status === 'disbursed' || ['hold', 'rejected', 'custrej'].includes(status);

// TODO: replace with real shared data once the backend/shared store exists.
export const CustomerDetail: FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [customers, setCustomers] = useState(mockCustomers);
  const [apps, setApps] = useState<Application[]>(mockApplications);
  const [docs, setDocs] = useState<Record<string, Record<string, DocRecord>>>(mockCustomerDocs);
  const [expandedApp, setExpandedApp] = useState<Record<string, boolean>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mandOpen, setMandOpen] = useState(false);

  const c = customers.find((x) => x.id === id);
  const list = useMemo(() => apps.filter((a) => a.customerId === id), [apps, id]);
  const agentUsers = mockUsers.filter((u) => u.role === 'agent');
  const isAdmin = true; // TODO: from auth context

  const patchCustomer = (changes: Partial<typeof mockCustomers[number]>) => {
    setCustomers((prev) => prev.map((x) => (x.id === id ? { ...x, ...changes } : x)));
  };
  const patchApp = (appId: string, changes: Partial<Application>) => {
    setApps((prev) => prev.map((x) => (x.id === appId ? { ...x, ...changes } : x)));
  };
  const patchTranche = (appId: string, trancheId: string, changes: Partial<Disbursement>) => {
    setApps((prev) => prev.map((x) => (x.id === appId
      ? { ...x, disbursements: x.disbursements.map((d) => (d.id === trancheId ? { ...d, ...changes } : d)) }
      : x)));
  };

  if (!c) {
    return (
      <>
        <div className="top"><div><h1>Customer</h1></div></div>
        <div className="body"><div className="empty">Customer not found.</div></div>
      </>
    );
  }

  const live = list.filter((a) => !isSettled(a.status));
  const sanc = list.reduce((s, a) => s + (a.sanctionedAmt || 0), 0);
  const disb = list.reduce((s, a) => s + a.disbursements.reduce((x, d) => x + d.amount, 0), 0);
  const need = entityChecklist(ENTITY_TYPE_LABELS[c.entityType]);
  const records = docs[c.id] || {};
  const inHand = need.filter((n) => ['received', 'sent'].includes((records[n] || {}).st || 'pending'));
  const pending = need.filter((n) => !['received', 'sent', 'query'].includes((records[n] || {}).st || 'pending'));
  const query = need.filter((n) => (records[n] || {}).st === 'query');
  const mand = MANDATE_ST.find((m) => m.id === c.mandateStatus) || MANDATE_ST[0];

  const rej = list.filter((a) => a.status === 'rejected');
  const custRej = list.filter((a) => a.status === 'custrej');
  const tats = list.filter((a) => a.loginDate && a.outcomeDate).map((a) => Math.round((new Date(a.outcomeDate!).getTime() - new Date(a.loginDate!).getTime()) / 86400000)).filter((d) => d >= 0).sort((x, y) => x - y);
  const best = list.reduce((m, a) => Math.max(m, a.sanctionedAmt || 0), 0);
  const inBook = c.createdAt ? Math.round((Date.now() - new Date(c.createdAt).getTime()) / 86400000) : null;
  const firstLogin = list.map((a) => a.loginDate).filter(Boolean).sort()[0];

  const kpis: [string, string, string, string?][] = [
    ['Requirement', fmtA(c.amt), `${c.product || '—'}${c.referredBy ? ` · via ${c.referredBy}` : ''}`],
    ['Sanctioned', fmtA(sanc), `${live.length} live of ${list.length} files`, '#9C8420'],
    ['Disbursed', fmtA(disb), disb ? 'money has landed' : 'nothing yet', 'var(--gold)'],
    ['Documents', `${inHand.length}/${need.length}`, `${pending.length + query.length} outstanding`, query.length ? 'var(--red)' : undefined],
    ['Mandate', mand.s, c.mandateFeePct ? `${c.mandateFeePct}% fee` : 'no fee agreed yet', mand.c],
  ];

  const covBits: [string, string | number][] = [
    ['Lenders approached', list.length], ['Live now', live.length], ['Lender rejected', rej.length],
    ['Customer dropped', custRej.length], ['Best sanction', best ? fmtA(best) : '—'],
    ['Median TAT', tats.length ? `${tats[Math.floor(tats.length / 2)]}d` : '—'],
    ['In your book', inBook != null ? `${inBook}d` : '—'], ['First login', firstLogin ? fmtD(firstLogin) : 'not logged'],
  ];

  const setDocStatus = (name: string, status: string) => {
    setDocs((prev) => ({ ...prev, [c.id]: { ...(prev[c.id] || {}), [name]: { ...(prev[c.id]?.[name] || { src: '', link: '', at: '' }), st: status } } }));
  };

  return (
    <>

      <div className="top">
        <div><h1>{c.name}</h1><div className="subT">{ENTITY_TYPE_LABELS[c.entityType]}</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* ===== snapshot ===== */}
          <div className="kpis">
            {kpis.map(([l, v, s, col], i) => (
              <div className="kpi" key={i}>
                <div className="lbl">{l}</div>
                <div className="v mono" style={col ? { color: col, fontSize: 20 } : undefined}>{v}</div>
                <div className="s">{s}</div>
              </div>
            ))}
          </div>

          {/* ===== ownership ===== */}
          {isAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--mut)' }}>
              Assigned to
              <select
                style={{ fontSize: 12 }} value={c.assignedTo || ''}
                onChange={(e) => patchCustomer({ assignedTo: e.target.value || null, assignedToName: agentUsers.find((u) => u.id === e.target.value)?.name })}
              >
                <option value="">Unassigned</option>
                {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          )}

          {/* ===== actions ===== */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn pri" onClick={() => navigate('/deals')}><IconPlus />Add lenders</button>
            <button className="btn" style={{ color: '#1E8E5A' }}><IconWhatsapp />WhatsApp</button>
            <button className="btn"><IconMail />Email</button>
            <button className="btn"><IconSend />Send file to lender</button>
            <button className="btn"><IconClock />Status update to lender</button>
            <button
              className="btn gh" style={{ marginLeft: 'auto' }}
              onClick={() => list.forEach((a) => !isSettled(a.status) && patchApp(a.id, { status: 'hold' }))}
            >
              Park all on hold
            </button>
          </div>

          {/* ===== stat line ===== */}
          <div className="covLine">
            {covBits.map(([l, v], i) => <span key={i}><b className="mono">{v}</b>{l}</span>)}
          </div>

          <div className="recGrid" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 13, alignItems: 'start' }}>
            {/* ===== left column ===== */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {/* ---- lender files ---- */}
              <div className="panel">
                <h3>Lender files · {list.length}</h3>
                {list.length ? (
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
                        {list.map((a) => {
                          const d2 = a.disbursements.reduce((s, d) => s + d.amount, 0);
                          const open = !!expandedApp[a.id];
                          return (
                            <>
                              <tr key={a.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
                                <td style={{ minWidth: 150, fontWeight: 500 }}>{a.lender}</td>
                                <td onClick={(e) => e.stopPropagation()}>
                                  <select className="q" value={a.product} style={{ color: 'var(--mut)' }} onChange={(e) => patchApp(a.id, { product: e.target.value })}>
                                    {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                                  </select>
                                </td>
                                <td onClick={(e) => e.stopPropagation()}><StageSelect status={a.status} short onChange={(v) => patchApp(a.id, { status: v })} /></td>
                                <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                                  <EditableCell value={a.loggedAmt} type="num" onCommit={(v) => patchApp(a.id, { loggedAmt: Number(v) })} />
                                </td>
                                <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                                  <EditableCell value={a.sanctionedAmt} type="num" onCommit={(v) => patchApp(a.id, { sanctionedAmt: Number(v) })} />
                                </td>
                                <td className="mono" style={{ textAlign: 'right', color: d2 ? 'var(--gold)' : 'var(--dim)' }}>{fmtA(d2)}</td>
                                <td onClick={(e) => e.stopPropagation()}>
                                  <EditableCell value={a.nextAction} placeholder="add a step" muted width={130} onCommit={(v) => patchApp(a.id, { nextAction: v })} />
                                  {a.nextAction && <EditableCell value={a.nextDate} type="date" muted onCommit={(v) => patchApp(a.id, { nextDate: v })} />}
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
                                      <span><span className="lbl">Login </span><EditableCell value={a.loginDate} type="date" muted onCommit={(v) => patchApp(a.id, { loginDate: v })} /></span>
                                      <span><span className="lbl">{a.status === 'rejected' ? 'Rejected ' : 'Sanctioned '}</span><EditableCell value={a.outcomeDate} type="date" muted onCommit={(v) => patchApp(a.id, { outcomeDate: v })} /></span>
                                      {a.loginDate && a.outcomeDate && (
                                        <span className="mono" style={{ color: 'var(--dim)' }}>
                                          TAT {Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000)}d
                                        </span>
                                      )}
                                      <button style={{ marginLeft: 'auto', color: 'var(--dim)' }} onClick={() => setApps((prev) => prev.filter((x) => x.id !== a.id))}><IconTrash /></button>
                                    </div>
                                    <div style={{ marginBottom: 8 }}>
                                      <span className="lbl">What the lender said </span>
                                      <EditableCell value={a.remarksLender} placeholder="add a note" muted width={300} onCommit={(v) => patchApp(a.id, { remarksLender: v })} />
                                    </div>
                                    <div>
                                      <span className="lbl">Tranches </span>
                                      {a.sanctionedAmt != null && d2 < a.sanctionedAmt && (
                                        <span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{fmtA(a.sanctionedAmt - d2)} still to draw</span>
                                      )}
                                      {a.disbursements.map((x) => (
                                        <div key={x.id} style={{ display: 'flex', gap: 6, marginTop: 6, maxWidth: 520 }}>
                                          <input type="date" value={x.date} onChange={(e) => patchTranche(a.id, x.id, { date: e.target.value })} style={{ width: 126, padding: '4px 7px', fontSize: 12 }} />
                                          <input type="number" placeholder="Amount" value={x.amount || ''} onChange={(e) => patchTranche(a.id, x.id, { amount: Number(e.target.value) })} style={{ width: 86, padding: '4px 7px', fontSize: 12 }} />
                                          <input placeholder="Reference no." value={x.utr} onChange={(e) => patchTranche(a.id, x.id, { utr: e.target.value })} style={{ flex: 1, padding: '4px 7px', fontSize: 12 }} />
                                          <button style={{ color: 'var(--dim)' }} onClick={() => patchApp(a.id, { disbursements: a.disbursements.filter((d) => d.id !== x.id) })}><IconX /></button>
                                        </div>
                                      ))}
                                      <div>
                                        <button
                                          className="btn gh" style={{ marginTop: 6, fontSize: 11 }}
                                          onClick={() => patchApp(a.id, { disbursements: [...a.disbursements, { id: crypto.randomUUID(), applicationId: a.id, date: '', amount: 0, utr: '' }] })}
                                        >
                                          <IconPlus />Add tranche
                                        </button>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : <div className="empty">Not logged with any lender yet.</div>}
              </div>

              {/* ---- documents ---- */}
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  Documents
                  <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--amber)' }}>{pending.length + query.length} outstanding</span>
                  <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--teal)' }}><IconRefresh />Read new files</button>
                </h3>
                <div style={{ padding: '0 17px 15px' }}>
                  <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>Read automatically from Drive and email. Click one to view it or correct its status.</div>
                  <DocChips need={need} records={records} driveLink={c.driveLink || undefined} onSetStatus={setDocStatus} />
                  {pending.length > 0 && (
                    <div className="docHint" style={{ marginTop: 11 }}>
                      <IconMail />
                      <div style={{ flex: 1 }}>{pending.length} document{pending.length > 1 ? 's' : ''} still with the customer.</div>
                      <button className="btn gh" style={{ color: '#1E8E5A' }}><IconWhatsapp />Chase</button>
                    </div>
                  )}
                </div>
              </div>

              {/* ---- did not proceed ---- */}
              {(rej.length + custRej.length > 0) && (
                <div className="panel">
                  <h3>Did not proceed · {rej.length + custRej.length}</h3>
                  <div style={{ padding: '0 17px 14px' }}>
                    {[...rej, ...custRej].map((a) => (
                      <div key={a.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                          <button className="heroLink">{a.lender}</button>
                          <span style={{ fontSize: 11, color: stg(a.status).c }}>{stg(a.status).short}</span>
                          <span className="mono" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--dim)' }}>{fmtA(a.loggedAmt)}</span>
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--mut)', marginTop: 3, lineHeight: 1.5 }} onClick={(e) => e.stopPropagation()}>
                          <EditableCell value={a.remarksLender} placeholder="why did they pass?" muted width={300} onCommit={(v) => patchApp(a.id, { remarksLender: v })} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {/* ---- history timeline ---- */}
              {(() => {
                const ev: [string, string, string, string, string?][] = [];
                if (c.createdAt) ev.push([c.createdAt, 'Added to the book', '', '#6B7684']);
                list.forEach((a) => {
                  if (a.loginDate) ev.push([a.loginDate, `Logged with ${a.lender}`, `${a.product} · ${fmtA(a.loggedAmt)}`, '#1F8DA3', a.id]);
                  if (a.outcomeDate) ev.push([a.outcomeDate, a.status === 'rejected' ? `Rejected by ${a.lender}` : a.status === 'custrej' ? `Dropped — ${a.lender}` : `Decision from ${a.lender}`, a.sanctionedAmt ? `sanctioned ${fmtA(a.sanctionedAmt)}` : '', stg(a.status).c, a.id]);
                  a.disbursements.forEach((t) => { if (t.date) ev.push([t.date, `Disbursed by ${a.lender}`, `${fmtA(t.amount)}${t.utr ? ` · ref ${t.utr}` : ' · reference pending'}`, '#B7860B', a.id]); });
                });
                ([['mandateApprovedAt', 'Mandate drafted'], ['mandateSentAt', 'Mandate sent to customer'], ['mandateDate', 'Mandate signed'], ['mandateFwdAt', 'Mandate forwarded to lender']] as const)
                  .forEach(([k, l]) => { if (c[k]) ev.push([c[k] as string, l, '', '#0E8A80']); });
                ev.sort((x, y) => new Date(y[0]).getTime() - new Date(x[0]).getTime());
                if (!ev.length) return null;
                const show = historyOpen ? ev : ev.slice(0, 8);
                return (
                  <div className="panel">
                    <h3>History · {ev.length} events</h3>
                    <div style={{ padding: '4px 0 12px' }}>
                      {show.map(([dt, l, s, col, aid], i) => (
                        <div key={i} className={`tl${aid ? ' clk' : ''}`} onClick={aid ? () => navigate(`/file/${aid}`) : undefined}>
                          <span className="d mono">{fmtD(dt)}</span>
                          <span className="b"><i style={{ background: col }} /></span>
                          <span style={{ flex: 1 }}>
                            <div>{l}</div>
                            {s && <div style={{ fontSize: 11, color: 'var(--dim)' }}>{s}</div>}
                          </span>
                        </div>
                      ))}
                      {ev.length > 8 && (
                        <button className="li" style={{ justifyContent: 'center', color: 'var(--mut)', fontSize: 11, padding: 7 }} onClick={() => setHistoryOpen((o) => !o)}>
                          {historyOpen ? 'Show less' : `Show all ${ev.length} events`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })()}
            </div>

            {/* ===== right column ===== */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {/* ---- mandate ---- */}
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }} onClick={() => setMandOpen((o) => !o)}>
                  <span style={{ color: 'var(--dim)' }}>{mandOpen ? <IconChevD /> : <IconChevR />}</span>
                  Mandate
                  <span className="stpill" style={{ color: mand.c, background: mand.c + '1A', letterSpacing: 0, textTransform: 'none' }}>{mand.s}</span>
                  {c.mandateFeePct != null && <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--dim)' }}>{c.mandateFeePct}% fee</span>}
                  <span style={{ marginLeft: 'auto', fontSize: 11, letterSpacing: 0, textTransform: 'none', color: 'var(--dim)' }}>{mandOpen ? 'hide' : 'open'}</span>
                </h3>
                {mandOpen && (
                  <div style={{ padding: '0 17px 15px' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 9 }}>
                      <StatusSelect status={c.mandateStatus} list={MANDATE_ST} onChange={(v) => patchCustomer({ mandateStatus: v })} />
                      {c.mandateText ? (
                        <>
                          <button className="btn">View</button>
                          <button className="btn" style={{ color: 'var(--gold)' }}><IconSpark />Redraft</button>
                          <button className="btn"><IconMail />Email</button>
                        </>
                      ) : (
                        <button className="btn" style={{ color: 'var(--gold)' }}><IconSpark />Draft mandate</button>
                      )}
                      {(c.mandateStatus === 'signed') && (
                        <button className="btn pri"><IconSend />Forward to lender</button>
                      )}
                    </div>
                    {(c.mandateApprovedAt || c.mandateSentAt || c.mandateFwdAt) && (
                      <div className="mono" style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>
                        {[c.mandateApprovedAt && `drafted ${fmtD(c.mandateApprovedAt)}`, c.mandateSentAt && `sent ${fmtD(c.mandateSentAt)}`, c.mandateFwdAt && `forwarded ${fmtD(c.mandateFwdAt)}`].filter(Boolean).join(' · ')}
                      </div>
                    )}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Fee %</div>
                        <input type="number" step={0.05} value={c.mandateFeePct ?? ''} onChange={(e) => patchCustomer({ mandateFeePct: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
                      </label>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Signed on</div>
                        <input type="date" value={c.mandateDate ?? ''} onChange={(e) => patchCustomer({ mandateDate: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
                      </label>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Validity (months)</div>
                        <input type="number" value={c.mandateValidityM ?? ''} onChange={(e) => patchCustomer({ mandateValidityM: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
                      </label>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Minimum fee</div>
                        <input type="number" value={c.mandateMinFee ?? ''} onChange={(e) => patchCustomer({ mandateMinFee: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
                      </label>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Fee payable on</div>
                        <select value={c.mandateTrigger || 'disbursement'} onChange={(e) => patchCustomer({ mandateTrigger: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                          {MAND_TRIG.map((t) => <option key={t}>{t}</option>)}
                        </select>
                      </label>
                      <label style={{ display: 'block' }}>
                        <div className="lbl">Scope</div>
                        <select value={c.mandateExclusive || 'Non-exclusive'} onChange={(e) => patchCustomer({ mandateExclusive: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                          {MAND_EXCL.map((t) => <option key={t}>{t}</option>)}
                        </select>
                      </label>
                    </div>
                    {c.mandateDate && c.mandateValidityM && (() => {
                      const exp = new Date(c.mandateDate);
                      exp.setMonth(exp.getMonth() + c.mandateValidityM!);
                      const dl = Math.round((exp.getTime() - Date.now()) / 86400000);
                      return (
                        <div className="mono" style={{ fontSize: 11, marginTop: 8, color: dl < 0 ? 'var(--red)' : dl <= 30 ? 'var(--gold)' : 'var(--dim)' }}>
                          {dl < 0 ? `Mandate expired ${-dl}d ago` : `Mandate valid — ${dl}d left`}
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* ---- details ---- */}
              <div className="panel">
                {(() => {
                  const contact = [c.email, c.phone].filter(Boolean).length;
                  const gp = guessPhone(c);
                  return (
                    <>
                      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                        Details
                        {contact < 2 && <span style={{ fontWeight: 400, fontSize: 11, color: 'var(--amber)' }}>{contact ? `add a ${c.email ? 'phone' : 'email'}` : 'no contact on file'}</span>}
                        <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 400, color: 'var(--dim)' }}>click any value to edit</span>
                      </h3>
                      <div style={{ padding: '0 18px 16px' }}>
                        <div className="dRow"><span className="dK">Requirement</span><span className="dV"><EditableCell value={c.amt} type="num" placeholder="add amount" onCommit={(v) => patchCustomer({ amt: Number(v) })} /></span></div>
                        <div className="dRow"><span className="dK">Product</span><span className="dV">
                          <select className="q" value={c.product} onChange={(e) => patchCustomer({ product: e.target.value })}>
                            {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                          </select>
                        </span></div>
                        <div className="dRow"><span className="dK">Entity type</span><span className="dV">
                          <select className="q" value={ENTITY_TYPE_LABELS[c.entityType]} onChange={() => { }}>
                            {Object.entries(ENTITY_TYPE_LABELS).map(([, label]) => <option key={label}>{label}</option>)}
                          </select>
                        </span></div>
                        <div className="dRow"><span className="dK">Existing lender</span><span className="dV">
                          {c.fi
                            ? <button className="heroLink" onClick={() => navigate(`/lenders/${encodeURIComponent(c.fi)}`)}>{c.fi}</button>
                            : <EditableCell value={c.fi} placeholder="add lender" onCommit={(v) => patchCustomer({ fi: v })} />}
                        </span></div>
                        <div className="dRow"><span className="dK">Referred by</span><span className="dV"><EditableCell value={c.referredBy} placeholder="add source" width={150} onCommit={(v) => patchCustomer({ referredBy: v })} /></span></div>
                        <div className="dRow"><span className="dK">Update cadence</span><span className="dV">
                          <select className="q" value={c.cadence || 'off'} onChange={(e) => patchCustomer({ cadence: e.target.value })}>
                            {CADENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                          <span style={{ fontSize: 11, color: 'var(--dim)', marginLeft: 6 }}>
                            {cadenceOf(c).why}{cadenceOf(c).days ? ` · every ${cadenceOf(c).days}d` : ''}
                            {c.lastStatusAt ? ` · last update ${fmtD(c.lastStatusAt)}` : ''}
                          </span>
                        </span></div>
                        <div className="dRow"><span className="dK">Email</span><span className="dV"><EditableCell value={c.email} placeholder="add email — every mail action uses it" width={220} onCommit={(v) => patchCustomer({ email: v })} /></span></div>
                        <div className="dRow"><span className="dK">Phone</span><span className="dV">
                          <EditableCell value={c.phone} placeholder="add phone — WhatsApp uses it" width={170} onCommit={(v) => patchCustomer({ phone: v })} />
                          {!c.phone && gp && <button style={{ color: 'var(--gold)', fontSize: 11, textDecoration: 'underline', marginLeft: 6 }} onClick={() => patchCustomer({ phone: gp })}>use {gp}</button>}
                        </span></div>
                        <div className="dRow"><span className="dK">Renewal</span><span className="dV">
                          <EditableCell value={c.renewalDate} type="date" placeholder="add date" onCommit={(v) => patchCustomer({ renewalDate: v })} />
                          <select className="q" style={{ fontSize: 12, marginLeft: 6 }} value={c.renewalStatus} onChange={(e) => patchCustomer({ renewalStatus: e.target.value })}>
                            <option value="">—</option>
                            {REN_ST.map((p) => <option key={p}>{p}</option>)}
                          </select>
                        </span></div>
                        <div className="dRow"><span className="dK">Drive folder</span><span className="dV">
                          {c.driveLink
                            ? <><a href={c.driveLink} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>Open folder ↗</a> <EditableCell value={c.driveLink} muted width={220} onCommit={(v) => patchCustomer({ driveLink: v })} /></>
                            : <EditableCell value="" placeholder="paste the Drive folder link" width={240} onCommit={(v) => patchCustomer({ driveLink: v })} />}
                        </span></div>
                        <div style={{ marginTop: 12 }}>
                          <div className="lbl" style={{ marginBottom: 5 }}>Remarks</div>
                          <textarea rows={3} value={c.remarks} placeholder="what you need to remember about this customer" style={{ width: '100%', resize: 'vertical', fontSize: 12 }} onChange={(e) => patchCustomer({ remarks: e.target.value })} />
                        </div>
                      </div>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default CustomerDetail;
