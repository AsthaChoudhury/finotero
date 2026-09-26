import { Fragment, useMemo, useState, type FC } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fmtA, fmtD, MANDATE_ST, PRODUCTS, stg, REN_ST, CADENCE, cadenceOf, MAND_TRIG, MAND_EXCL } from '../types/pipeline';
import { ENTITY_TYPE_LABELS } from '../types/company';
import { EditableCell } from '../components/customers/Editablecell';
import { StageSelect } from '../components/customers/Stageselect';
import { StatusSelect } from '../components/shared/StatusSelect';
import { DocChips } from '../components/shared/DocChips';
import { entityChecklist, type DocRecord } from '../types/documents';
import {
  IconPlus, IconWhatsapp, IconMail, IconSend, IconClock, IconArrow, IconChevR, IconChevD, IconX, IconRefresh, IconSpark,
} from '../components/icons/icon';
import {
  mockCompanies, mockDeals, mockApplications, mockDisbursements, mockUsers, mockCompanyDocs,
  lenderNameFor,
} from '../data/mockData';
import type { Deal, Application } from '../types/deal';
import type { Company } from '../types/company';
import { CommonActions } from '../components/shared/CommonActions';

const isSettled = (status: string) => status === 'disbursed' || ['hold', 'rejected', 'custrej'].includes(status);

// One row-group per Deal (confirmed grain — a company with two concurrent
// deals, e.g. Meridian Textiles' TL + WCDL, shows as two DealSections,
// same Insolare-shaped case the Company/Deal split exists for). KYC
// documents are company-level (they don't repeat per deal); mandate,
// lender files, assignment and everything else here is per-deal.
// TODO: fetch from `GET /api/v1/companies/:id` + `GET /api/v1/deals` once
// wired to the backend.
export const CustomerDetail: FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [companies, setCompanies] = useState<Company[]>(mockCompanies);
  const [deals, setDeals] = useState<Deal[]>(mockDeals);
  const [apps, setApps] = useState<Application[]>(mockApplications);
  const [docs, setDocs] = useState<Record<string, Record<string, DocRecord>>>(mockCompanyDocs);

  const company = companies.find((x) => x.id === id);
  const companyDeals = useMemo(() => deals.filter((d) => d.companyId === id), [deals, id]);
  const dealApps = useMemo(
    () => Object.fromEntries(companyDeals.map((d) => [d.id, apps.filter((a) => a.dealId === d.id)])),
    [companyDeals, apps],
  );
  const allApps = useMemo(() => companyDeals.flatMap((d) => dealApps[d.id] || []), [companyDeals, dealApps]);

  const patchCompany = (changes: Partial<Company>) => {
    setCompanies((prev) => prev.map((x) => (x.id === id ? { ...x, ...changes } : x)));
  };
  const patchDeal = (dealId: string, changes: Partial<Deal>) => {
    setDeals((prev) => prev.map((x) => (x.id === dealId ? { ...x, ...changes } : x)));
  };
  const patchApp = (appId: string, changes: Partial<Application>) => {
    setApps((prev) => prev.map((x) => (x.id === appId ? { ...x, ...changes } : x)));
  };
  const setDocStatus = (name: string, status: string) => {
    setDocs((prev) => ({ ...prev, [id]: { ...(prev[id] || {}), [name]: { ...(prev[id]?.[name] || { src: '', link: '', at: '' }), st: status } } }));
  };

  if (!company) {
    return (
      <>
        <div className="top"><div><h1>Customer</h1></div></div>
        <div className="body"><div className="empty">Company not found.</div></div>
      </>
    );
  }

  const need = entityChecklist(ENTITY_TYPE_LABELS[company.entityType]);
  const records = docs[company.id] || {};
  const inHand = need.filter((n) => ['received', 'sent'].includes((records[n] || {}).st || 'pending'));
  const pending = need.filter((n) => !['received', 'sent', 'query'].includes((records[n] || {}).st || 'pending'));
  const query = need.filter((n) => (records[n] || {}).st === 'query');

  const totalRequirement = companyDeals.reduce((s, d) => s + (d.amountRequested || 0), 0);
  const totalSanctioned = allApps.reduce((s, a) => s + (a.sanctionedAmount || 0), 0);
  const totalDisbursed = mockDisbursements
    .filter((ds) => allApps.some((a) => a.id === ds.applicationId))
    .reduce((s, ds) => s + ds.amount, 0);
  const liveApps = allApps.filter((a) => !isSettled(a.status));
  const earliestDeal = companyDeals.reduce<Deal | null>((m, d) => (!m || d.createdAt < m.createdAt ? d : m), null);
  const inBook = earliestDeal ? Math.round((Date.now() - new Date(earliestDeal.createdAt).getTime()) / 86400000) : null;

  const kpis: [string, string, string, string?][] = [
    ['Requirement', fmtA(totalRequirement), `${companyDeals.length} deal${companyDeals.length === 1 ? '' : 's'}`],
    ['Sanctioned', fmtA(totalSanctioned), `${liveApps.length} live of ${allApps.length} files`, '#9C8420'],
    ['Disbursed', fmtA(totalDisbursed), totalDisbursed ? 'money has landed' : 'nothing yet', 'var(--gold)'],
    ['Documents', `${inHand.length}/${need.length}`, `${pending.length + query.length} outstanding`, query.length ? 'var(--red)' : undefined],
  ];

  return (
    <>
      <div className="top">
        <div><h1>{company.name}</h1><div className="subT">{ENTITY_TYPE_LABELS[company.entityType]}{inBook != null ? ` · in book ${inBook}d` : ''}</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* ===== company snapshot ===== */}
          <div className="kpis">
            {kpis.map(([l, v, s, col], i) => (
              <div className="kpi" key={i}>
                <div className="lbl">{l}</div>
                <div className="v mono" style={col ? { color: col, fontSize: 20 } : undefined}>{v}</div>
                <div className="s">{s}</div>
              </div>
            ))}
          </div>

          {/* ===== contact actions ===== */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button className="btn pri" onClick={() => navigate('/deals')}><IconPlus />New deal</button>
            <button className="btn" style={{ color: '#1E8E5A' }}><IconWhatsapp />WhatsApp</button>
            <button className="btn"><IconMail />Email</button>
          </div>

          <div className="recGrid" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 13, alignItems: 'start' }}>
            {/* ===== left column: one section per deal ===== */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {companyDeals.length === 0 && (
                <div className="panel"><div className="empty">No deals yet for this company.</div></div>
              )}
              {companyDeals.map((deal) => (
                <DealSection
                  key={deal.id}
                  deal={deal}
                  applications={dealApps[deal.id] || []}
                  onPatchDeal={(changes) => patchDeal(deal.id, changes)}
                  onPatchApp={patchApp}
                  navigate={navigate}
                />
              ))}
            </div>

            {/* ===== right column: company-level ===== */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              {/* ---- documents (KYC docs don't repeat per deal) ---- */}
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  Documents
                  <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--amber)' }}>{pending.length + query.length} outstanding</span>
                  <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--teal)' }}><IconRefresh />Read new files</button>
                </h3>
                <div style={{ padding: '0 17px 15px' }}>
                  <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>Read automatically from Drive and email. Click one to view it or correct its status.</div>
                  <DocChips need={need} records={records} onSetStatus={setDocStatus} />
                  {pending.length > 0 && (
                    <div className="docHint" style={{ marginTop: 11 }}>
                      <IconMail />
                      <div style={{ flex: 1 }}>{pending.length} document{pending.length > 1 ? 's' : ''} still with the customer.</div>
                      <button className="btn gh" style={{ color: '#1E8E5A' }}><IconWhatsapp />Chase</button>
                    </div>
                  )}
                </div>
              </div>

              {/* ---- company details ---- */}
              <div className="panel">
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  Details
                  <span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 400, color: 'var(--dim)' }}>click any value to edit</span>
                </h3>
                <div style={{ padding: '0 18px 16px' }}>
                  <div className="dRow"><span className="dK">Entity type</span><span className="dV">
                    <select className="q" value={ENTITY_TYPE_LABELS[company.entityType]} onChange={() => { }}>
                      {Object.entries(ENTITY_TYPE_LABELS).map(([, label]) => <option key={label}>{label}</option>)}
                    </select>
                  </span></div>
                  <div className="dRow"><span className="dK">Email</span><span className="dV"><EditableCell value={company.contactEmail} placeholder="add email — every mail action uses it" width={220} onCommit={(v) => patchCompany({ contactEmail: v })} /></span></div>
                  <div className="dRow"><span className="dK">Phone</span><span className="dV"><EditableCell value={company.contactPhone} placeholder="add phone — WhatsApp uses it" width={170} onCommit={(v) => patchCompany({ contactPhone: v })} /></span></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

// ===== one deal's worth of the old single-customer page: lender files,
// mandate, details, did-not-proceed, history — everything that varies per
// requirement rather than per company. =====
interface DealSectionProps {
  deal: Deal;
  applications: Application[];
  onPatchDeal: (changes: Partial<Deal>) => void;
  onPatchApp: (appId: string, changes: Partial<Application>) => void;
  navigate: (path: string) => void;
}

const DealSection: FC<DealSectionProps> = ({ deal: d, applications: list, onPatchDeal, onPatchApp, navigate }) => {
  const [expandedApp, setExpandedApp] = useState<Record<string, boolean>>({});
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mandOpen, setMandOpen] = useState(false);
  const [disbursements, setDisbursements] = useState(mockDisbursements);

  const agentUsers = mockUsers.filter((u) => u.role === 'agent');
  const isAdmin = true; // TODO: from auth context

  const patchTranche = (trancheId: string, changes: { date?: string; amount?: number; reference?: string }) => {
    setDisbursements((prev) => prev.map((x) => (x.id === trancheId ? { ...x, ...changes } : x)));
  };
  const removeTranche = (trancheId: string) => setDisbursements((prev) => prev.filter((x) => x.id !== trancheId));
  const addTranche = (appId: string) => setDisbursements((prev) => [...prev, { id: crypto.randomUUID(), applicationId: appId, date: '', amount: 0, reference: '' }]);

  const rej = list.filter((a) => a.status === 'rejected');
  const custRej = list.filter((a) => a.status === 'custrej');
  const live = list.filter((a) => !isSettled(a.status));
  const tranchesFor = (appId: string) => disbursements.filter((ds) => ds.applicationId === appId);
  const tats = list.filter((a) => a.loginDate && a.outcomeDate).map((a) => Math.round((new Date(a.outcomeDate!).getTime() - new Date(a.loginDate!).getTime()) / 86400000)).filter((v) => v >= 0).sort((x, y) => x - y);
  const best = list.reduce((m, a) => Math.max(m, a.sanctionedAmount || 0), 0);
  const firstLogin = list.map((a) => a.loginDate).filter(Boolean).sort()[0];
  const mand = MANDATE_ST.find((m) => m.id === d.mandateStatus) || MANDATE_ST[0];
  const assignedName = agentUsers.find((u) => u.id === d.assignedTo)?.name || null;
  const existingLenderName = d.existingLenderId ? lenderNameFor(d.existingLenderId) : '';

  const covBits: [string, string | number][] = [
    ['Lenders approached', list.length], ['Live now', live.length], ['Lender rejected', rej.length],
    ['Customer dropped', custRej.length], ['Best sanction', best ? fmtA(best) : '—'],
    ['Median TAT', tats.length ? `${tats[Math.floor(tats.length / 2)]}d` : '—'],
    ['First login', firstLogin ? fmtD(firstLogin) : 'not logged'],
  ];

  return (
    <div className="panel">
      {/* ---- deal sub-header ---- */}
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
        {d.productId || 'Deal'} <span className="mono" style={{ fontSize: 13, color: 'var(--mut)' }}>{fmtA(d.amountRequested)}</span>
        <span className="stpill" style={{ color: mand.c, background: mand.c + '1A', letterSpacing: 0, textTransform: 'none' }}>{mand.s} mandate</span>
        {isAdmin && (
          <select
            style={{ fontSize: 11, marginLeft: 'auto' }} value={d.assignedTo || ''}
            onChange={(e) => onPatchDeal({ assignedTo: e.target.value || null })}
          >
            <option value="">Unassigned</option>
            {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        )}
        {!isAdmin && (assignedName
          ? <span className="ownTag" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--mut)' }}>{assignedName}</span>
          : <span className="ownTag" style={{ fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--amb)' }}>Unassigned</span>)}
      </h3>

      <div style={{ padding: '0 17px 13px' }}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 9 }}>
          <button className="btn pri" onClick={() => navigate('/deals')}><IconPlus />Add lenders</button>
          <button className="btn"><IconSend />Send file to lender</button>
          <button className="btn"><IconClock />Status update to lender</button>
          <button
            className="btn gh" style={{ marginLeft: 'auto' }}
            onClick={() => list.forEach((a) => !isSettled(a.status) && onPatchApp(a.id, { status: 'hold' }))}
          >
            Park all on hold
          </button>
        </div>
        <div className="covLine">
          {covBits.map(([l, v], i) => <span key={i}><b className="mono">{v}</b>{l}</span>)}
        </div>
      </div>

      {/* ---- lender files ---- */}
      <div style={{ padding: '0 0 4px' }}>
        <h3 style={{ fontSize: 12 }}>Lender files · {list.length}</h3>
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
                  const trs = tranchesFor(a.id);
                  const d2 = trs.reduce((s, t) => s + t.amount, 0);
                  const open = !!expandedApp[a.id];
                  return (
                    <Fragment key={a.id}>
                      <tr style={{ cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
                        <td style={{ minWidth: 150, fontWeight: 500 }}>{lenderNameFor(a.lenderId)}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <select className="q" value={a.productId ?? ''} style={{ color: 'var(--mut)' }} onChange={(e) => onPatchApp(a.id, { productId: e.target.value })}>
                            {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                          </select>
                        </td>
                        <td onClick={(e) => e.stopPropagation()}><StageSelect status={a.status} short onChange={(v) => onPatchApp(a.id, { status: v })} /></td>
                        <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <EditableCell value={a.loggedAmount} type="num" onCommit={(v) => onPatchApp(a.id, { loggedAmount: Number(v) })} />
                        </td>
                        <td className="mono" style={{ textAlign: 'right' }} onClick={(e) => e.stopPropagation()}>
                          <EditableCell value={a.sanctionedAmount} type="num" onCommit={(v) => onPatchApp(a.id, { sanctionedAmount: Number(v) })} />
                        </td>
                        <td className="mono" style={{ textAlign: 'right', color: d2 ? 'var(--gold)' : 'var(--dim)' }}>{fmtA(d2)}</td>
                        <td onClick={(e) => e.stopPropagation()}>
                          <EditableCell value={a.nextAction} placeholder="add a step" muted width={130} onCommit={(v) => onPatchApp(a.id, { nextAction: v })} />
                          {a.nextAction && <EditableCell value={a.nextActionDate} type="date" muted onCommit={(v) => onPatchApp(a.id, { nextActionDate: v })} />}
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
                              <span><span className="lbl">Login </span><EditableCell value={a.loginDate} type="date" muted onCommit={(v) => onPatchApp(a.id, { loginDate: v })} /></span>
                              <span><span className="lbl">{a.status === 'rejected' ? 'Rejected ' : 'Sanctioned '}</span><EditableCell value={a.outcomeDate} type="date" muted onCommit={(v) => onPatchApp(a.id, { outcomeDate: v })} /></span>
                              {a.loginDate && a.outcomeDate && (
                                <span className="mono" style={{ color: 'var(--dim)' }}>
                                  TAT {Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000)}d
                                </span>
                              )}
                            </div>
                            <div style={{ marginBottom: 8 }}>
                              <span className="lbl">What the lender said </span>
                              <EditableCell value={a.lenderRemarks} placeholder="add a note" muted width={300} onCommit={(v) => onPatchApp(a.id, { lenderRemarks: v })} />
                            </div>
                            <div>
                              <span className="lbl">Tranches </span>
                              {a.sanctionedAmount != null && d2 < a.sanctionedAmount && (
                                <span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{fmtA(a.sanctionedAmount - d2)} still to draw</span>
                              )}
                              {trs.map((t) => (
                                <div key={t.id} style={{ display: 'flex', gap: 6, marginTop: 6, maxWidth: 520 }}>
                                  <input type="date" value={t.date} onChange={(e) => patchTranche(t.id, { date: e.target.value })} style={{ width: 126, padding: '4px 7px', fontSize: 12 }} />
                                  <input type="number" placeholder="Amount" value={t.amount || ''} onChange={(e) => patchTranche(t.id, { amount: Number(e.target.value) })} style={{ width: 86, padding: '4px 7px', fontSize: 12 }} />
                                  <input placeholder="Reference no." value={t.reference} onChange={(e) => patchTranche(t.id, { reference: e.target.value })} style={{ flex: 1, padding: '4px 7px', fontSize: 12 }} />
                                  <button style={{ color: 'var(--dim)' }} onClick={() => removeTranche(t.id)}><IconX /></button>
                                </div>
                              ))}
                              <div>
                                <button className="btn gh" style={{ marginTop: 6, fontSize: 11 }} onClick={() => addTranche(a.id)}>
                                  <IconPlus />Add tranche
                                </button>
                              </div>
                            </div>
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
      </div>

      {/* ---- did not proceed ---- */}
      {(rej.length + custRej.length > 0) && (
        <div style={{ padding: '10px 17px 4px', borderTop: '1px solid var(--line)' }}>
          <h3 style={{ fontSize: 12 }}>Did not proceed · {rej.length + custRej.length}</h3>
          {[...rej, ...custRej].map((a) => (
            <div key={a.id} style={{ padding: '8px 0', borderTop: '1px solid var(--line)', cursor: 'pointer' }} onClick={() => navigate(`/file/${a.id}`)}>
              <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                <button className="heroLink">{lenderNameFor(a.lenderId)}</button>
                <span style={{ fontSize: 11, color: stg(a.status).c }}>{stg(a.status).short}</span>
                <span className="mono" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--dim)' }}>{fmtA(a.loggedAmount)}</span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--mut)', marginTop: 3, lineHeight: 1.5 }} onClick={(e) => e.stopPropagation()}>
                <EditableCell value={a.lenderRemarks} placeholder="why did they pass?" muted width={300} onCommit={(v) => onPatchApp(a.id, { lenderRemarks: v })} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ---- mandate ---- */}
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
              <StatusSelect status={d.mandateStatus} list={MANDATE_ST} onChange={(v) => onPatchDeal({ mandateStatus: v })} />
              {d.mandateText ? (
                <>
                  <button className="btn">View</button>
                  <button className="btn" style={{ color: 'var(--gold)' }}><IconSpark />Redraft</button>
                  <button className="btn"><IconMail />Email</button>
                </>
              ) : (
                <button className="btn" style={{ color: 'var(--gold)' }}><IconSpark />Draft mandate</button>
              )}
              {d.mandateStatus === 'signed' && (
                <button className="btn pri"><IconSend />Forward to lender</button>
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
                <input type="number" step={0.05} value={d.mandateFeePct ?? ''} onChange={(e) => onPatchDeal({ mandateFeePct: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Signed on</div>
                <input type="date" value={d.mandateDate ?? ''} onChange={(e) => onPatchDeal({ mandateDate: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Validity (months)</div>
                <input type="number" value={d.mandateValidityMonths ?? ''} onChange={(e) => onPatchDeal({ mandateValidityMonths: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Minimum fee</div>
                <input type="number" value={d.mandateMinFee ?? ''} onChange={(e) => onPatchDeal({ mandateMinFee: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Fee payable on</div>
                <select value={d.mandateTrigger || 'disbursement'} onChange={(e) => onPatchDeal({ mandateTrigger: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  {MAND_TRIG.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Scope</div>
                <select value={d.mandateExclusive || 'Non-exclusive'} onChange={(e) => onPatchDeal({ mandateExclusive: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  {MAND_EXCL.map((t) => <option key={t}>{t}</option>)}
                </select>
              </label>
            </div>
            {d.mandateDate && d.mandateValidityMonths && (() => {
              const exp = new Date(d.mandateDate!);
              exp.setMonth(exp.getMonth() + d.mandateValidityMonths!);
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

      {/* ---- deal details ---- */}
      <div style={{ borderTop: '1px solid var(--line)', padding: '10px 17px 4px' }}>
        <h3 style={{ fontSize: 12, marginBottom: 6 }}>Details</h3>
        <div className="dRow"><span className="dK">Requirement</span><span className="dV"><EditableCell value={d.amountRequested} type="num" placeholder="add amount" onCommit={(v) => onPatchDeal({ amountRequested: Number(v) })} /></span></div>
        <div className="dRow"><span className="dK">Product</span><span className="dV">
          <select className="q" value={d.productId ?? ''} onChange={(e) => onPatchDeal({ productId: e.target.value })}>
            {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </span></div>
        <div className="dRow"><span className="dK">Existing lender</span><span className="dV">
          {existingLenderName
            ? <button className="heroLink" onClick={() => navigate(`/lenders/${encodeURIComponent(existingLenderName)}`)}>{existingLenderName}</button>
            : <span style={{ color: 'var(--dim)', fontSize: 12 }}>none on file</span>}
        </span></div>
        <div className="dRow"><span className="dK">Referred by</span><span className="dV"><EditableCell value={d.referrer} placeholder="add source" width={150} onCommit={(v) => onPatchDeal({ referrer: v })} /></span></div>
        <div className="dRow"><span className="dK">Update cadence</span><span className="dV">
          <select className="q" value={d.cadence || 'off'} onChange={(e) => onPatchDeal({ cadence: e.target.value })}>
            {CADENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <span style={{ fontSize: 11, color: 'var(--dim)', marginLeft: 6 }}>
            {cadenceOf(d).why}{cadenceOf(d).days ? ` · every ${cadenceOf(d).days}d` : ''}
            {d.lastStatusAt ? ` · last update ${fmtD(d.lastStatusAt)}` : ''}
          </span>
        </span></div>
        <div className="dRow"><span className="dK">Renewal</span><span className="dV">
          <EditableCell value={d.renewalDate} type="date" placeholder="add date" onCommit={(v) => onPatchDeal({ renewalDate: v })} />
          <select className="q" style={{ fontSize: 12, marginLeft: 6 }} value={d.renewalStatus ?? ''} onChange={(e) => onPatchDeal({ renewalStatus: e.target.value || null })}>
            <option value="">—</option>
            {REN_ST.map((p) => <option key={p}>{p}</option>)}
          </select>
        </span></div>
        <div className="dRow"><span className="dK">Drive folder</span><span className="dV">
          {d.driveFolderUrl
            ? <><a href={d.driveFolderUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12 }}>Open folder ↗</a> <EditableCell value={d.driveFolderUrl} muted width={220} onCommit={(v) => onPatchDeal({ driveFolderUrl: v })} /></>
            : <EditableCell value="" placeholder="paste the Drive folder link" width={240} onCommit={(v) => onPatchDeal({ driveFolderUrl: v })} />}
        </span></div>
        <div style={{ margin: '12px 0' }}>
          <div className="lbl" style={{ marginBottom: 5 }}>Remarks</div>
          <textarea rows={3} value={d.remarks} placeholder="what you need to remember about this deal" style={{ width: '100%', resize: 'vertical', fontSize: 12 }} onChange={(e) => onPatchDeal({ remarks: e.target.value })} />
        </div>
      </div>

      {/* ---- history timeline ---- */}
      {(() => {
        const ev: [string, string, string, string, string?][] = [];
        ev.push([d.createdAt, 'Deal opened', '', '#6B7684']);
        list.forEach((a) => {
          const lName = lenderNameFor(a.lenderId);
          if (a.loginDate) ev.push([a.loginDate, `Logged with ${lName}`, `${a.productId} · ${fmtA(a.loggedAmount)}`, '#1F8DA3', a.id]);
          if (a.outcomeDate) ev.push([a.outcomeDate, a.status === 'rejected' ? `Rejected by ${lName}` : a.status === 'custrej' ? `Dropped — ${lName}` : `Decision from ${lName}`, a.sanctionedAmount ? `sanctioned ${fmtA(a.sanctionedAmount)}` : '', stg(a.status).c, a.id]);
          tranchesFor(a.id).forEach((t) => { if (t.date) ev.push([t.date, `Disbursed by ${lName}`, `${fmtA(t.amount)}${t.reference ? ` · ref ${t.reference}` : ' · reference pending'}`, '#B7860B', a.id]); });
        });
        ([['mandateApprovedAt', 'Mandate drafted'], ['mandateSentAt', 'Mandate sent to customer'], ['mandateDate', 'Mandate signed'], ['mandateFwdAt', 'Mandate forwarded to lender']] as const)
          .forEach(([k, l]) => { if (d[k]) ev.push([d[k] as string, l, '', '#0E8A80']); });
        ev.sort((x, y) => new Date(y[0]).getTime() - new Date(x[0]).getTime());
        const show = historyOpen ? ev : ev.slice(0, 8);
        return (
          <div style={{ borderTop: '1px solid var(--line)' }}>
            <h3 style={{ fontSize: 12 }}>History · {ev.length} events</h3>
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
  );
};

export default CustomerDetail;
