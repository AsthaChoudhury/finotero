import { useMemo, useState, type FC } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { fmtA, PRODUCTS, MANDATE_ST, stg } from '../types/pipeline';
import { LAGR_ST } from '../types/lender';
import { StageSelect } from '../components/customers/Stageselect';
import { IconArrow, IconBank, IconFile, IconMail, IconClock, IconPlus, IconX, IconWhatsapp } from '../components/icons/icon';
import { mockApplications, mockCustomers, mockLenders } from '../data/mockData';
import type { Application, Disbursement } from '../types/customer';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with real shared data once the backend/shared store exists.
export const FileDetail: FC = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [apps, setApps] = useState<Application[]>(mockApplications);

  const a = apps.find((x) => x.id === id);
  const c = a ? mockCustomers.find((x) => x.id === a.customerId) : undefined;
  const l = a ? mockLenders.find((x) => x.name === a.lender) : undefined;
  const sibs = useMemo(() => (a ? apps.filter((x) => x.customerId === a.customerId && x.id !== a.id) : []), [apps, a]);
  const tat = a?.loginDate && a?.outcomeDate ? Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000) : null;

  const patch = (changes: Partial<Application>) => {
    if (!a) return;
    setApps((prev) => prev.map((x) => (x.id === a.id ? { ...x, ...changes } : x)));
  };
  const patchTranche = (trancheId: string, changes: Partial<Disbursement>) => {
    if (!a) return;
    setApps((prev) => prev.map((x) => (x.id === a.id
      ? { ...x, disbursements: x.disbursements.map((d) => (d.id === trancheId ? { ...d, ...changes } : d)) }
      : x)));
  };
  const addTranche = () => {
    if (!a) return;
    patch({ disbursements: [...a.disbursements, { id: crypto.randomUUID(), applicationId: a.id, date: '', amount: 0, utr: '' }] });
  };
  const delTranche = (trancheId: string) => {
    if (!a) return;
    patch({ disbursements: a.disbursements.filter((d) => d.id !== trancheId) });
  };

  const NEXT_STEPS: Record<string, { label: string; to: string }[]> = {
    meeting: [{ label: 'Mandate signed', to: 'mandate' }, { label: 'Not interested', to: 'custrej' }],
    mandate: [{ label: 'Mandate signed', to: 'docs' }, { label: 'Not interested', to: 'custrej' }],
    docs: [{ label: 'Docs complete', to: 'login' }, { label: 'Park', to: 'hold' }],
    login: [{ label: 'Awaiting feedback', to: 'feedback' }, { label: 'Rejected', to: 'rejected' }],
    feedback: [{ label: 'Queries raised', to: 'queries' }, { label: 'Sanctioned', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
    queries: [{ label: 'Queries answered', to: 'feedback' }, { label: 'PD call set', to: 'pd' }, { label: 'Rejected', to: 'rejected' }],
    pd: [{ label: 'PD done', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
    legal: [{ label: 'Vetting done', to: 'sanction' }, { label: 'Park', to: 'hold' }],
    sanction: [{ label: 'Term sheet in', to: 'ts' }, { label: 'Rejected', to: 'rejected' }, { label: 'Park', to: 'hold' }],
    ts: [{ label: 'TS accepted', to: 'disbpend' }, { label: 'Customer dropped', to: 'custrej' }],
    disbpend: [{ label: 'Money received', to: 'disbursed' }, { label: 'Park', to: 'hold' }],
  };

  if (!a || !c) {
    return (
      <>
        <div className="top"><div><h1>File</h1></div></div>
        <div className="body"><div className="empty">File not found.</div></div>
      </>
    );
  }

  const disbursed = a.disbursements.reduce((s, d) => s + d.amount, 0);
  const mand = MANDATE_ST.find((m) => m.id === c.mandateStatus) || MANDATE_ST[0];
  const agr = LAGR_ST.find((m) => m.id === (l?.agrStatus || 'pending')) || LAGR_ST[0];
  const steps = NEXT_STEPS[a.status] || [];

  return (
    <>
      <div className="top">
        <div><h1>{c.name} × {a.lender}</h1><div className="subT">{a.product}</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>

      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* ===== both parties, equal weight ===== */}
          <div className="pairRow">
            <div className="pairCard" onClick={() => navigate(`/customers/${c.id}`)} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="lbl">Customer</span>
                <span className="openTag">Open customer<IconArrow /></span>
              </div>
              <div className="pn">{c.name}</div>
              <div className="ps">{c.product || '—'}{c.amt ? ` · needs ${fmtA(c.amt)}` : ''}{c.referredBy ? ` · via ${c.referredBy}` : ''}</div>
              <div className="ps" style={{ marginTop: 5, color: mand.c }}>Mandate {mand.s.toLowerCase()}</div>
              <div className="pairActs">
                <button className="pAct" onClick={(e) => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}>Customer page</button>
                <button className="pAct" onClick={(e) => e.stopPropagation()}><IconWhatsapp />WhatsApp</button>
                <button className="pAct" onClick={(e) => e.stopPropagation()}><IconMail />Email</button>
              </div>
            </div>

            <div className="pairMid">
              <span className="stpill" style={{ color: stg(a.status).c, background: stg(a.status).c + '14' }}>
                <i style={{ width: 6, height: 6, borderRadius: '50%', background: stg(a.status).c }} />{stg(a.status).name}
              </span>
              <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 9, color: disbursed ? 'var(--gold)' : undefined }}>
                {fmtA(a.sanctionedAmt || a.loggedAmt)}
              </div>
              <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
                {disbursed ? `${fmtA(disbursed)} disbursed` : a.sanctionedAmt ? 'sanctioned' : 'logged'}
              </div>
            </div>

            <div className="pairCard" onClick={() => l && navigate(`/lenders/${encodeURIComponent(l.name)}`)} style={{ cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="lbl">Lender</span>
                <span className="openTag">Open lender<IconArrow /></span>
              </div>
              <div className="pn">{a.lender}</div>
              <div className="ps">{l?.spoc || 'no SPOC on record'}{l?.payoutPct ? ` · ${l.payoutPct}% payout` : ''}</div>
              <div className="ps" style={{ marginTop: 5, color: agr.c }}>Empanelment {agr.s.toLowerCase()}</div>
              <div className="pairActs">
                <button className="pAct" onClick={(e) => { e.stopPropagation(); l && navigate(`/lenders/${encodeURIComponent(l.name)}`); }}><IconBank />Lender page</button>
                <button className="pAct" onClick={(e) => e.stopPropagation()}><IconFile />Agreement</button>
                <button className="pAct" onClick={(e) => e.stopPropagation()}><IconMail />Email docs to {a.lender}</button>
                <button className="pAct" onClick={(e) => e.stopPropagation()}><IconClock />Status update to {a.lender}</button>
                <button className="pAct" onClick={(e) => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}><IconPlus />Another lender</button>
              </div>
            </div>
          </div>

          {/* ===== next step + fields ===== */}
          <div className="panel">
            <div style={{ padding: '14px 17px', display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="lbl" style={{ marginRight: 2 }}>Next step</span>
              {steps.map((s) => (
                <button
                  key={s.to}
                  className={s.to === 'disbursed' ? 'step go' : ['rejected', 'custrej'].includes(s.to) ? 'step no' : 'step'}
                  onClick={() => patch({ status: s.to })}
                >
                  {s.label}
                </button>
              ))}
              <span style={{ marginLeft: 'auto', display: 'flex', gap: 6, alignItems: 'center' }}>
                <button className="quiet" title="Not today — hide until tomorrow" aria-label="Not today — hide until tomorrow"><IconClock /></button>
              </span>
            </div>
            <div style={{ padding: '0 17px 15px', display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 9 }}>
              <label style={{ display: 'block' }}>
                <div className="lbl">Stage</div>
                <div style={{ marginTop: 4 }}><StageSelect status={a.status} onChange={(v) => patch({ status: v })} /></div>
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Product</div>
                <select value={a.product} onChange={(e) => patch({ product: e.target.value })} style={{ width: '100%', marginTop: 4 }}>
                  {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                </select>
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Logged amount</div>
                <input type="number" value={a.loggedAmt ?? ''} onChange={(e) => patch({ loggedAmt: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Sanctioned</div>
                <input type="number" value={a.sanctionedAmt ?? ''} onChange={(e) => patch({ sanctionedAmt: Number(e.target.value) })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Login date</div>
                <input type="date" value={a.loginDate ?? ''} onChange={(e) => patch({ loginDate: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">{a.status === 'rejected' ? 'Rejected on' : 'Sanction / decision date'}</div>
                <input type="date" value={a.outcomeDate ?? ''} onChange={(e) => patch({ outcomeDate: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">Next action</div>
                <input value={a.nextAction} placeholder="what moves this forward" onChange={(e) => patch({ nextAction: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <label style={{ display: 'block' }}>
                <div className="lbl">On</div>
                <input type="date" value={a.nextDate ?? ''} onChange={(e) => patch({ nextDate: e.target.value })} style={{ width: '100%', marginTop: 4 }} />
              </label>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block' }}>
                  <div className="lbl">What the lender said</div>
                  <textarea
                    rows={3} value={a.remarksLender} placeholder="queries, conditions, why they passed"
                    onChange={(e) => patch({ remarksLender: e.target.value })}
                    style={{ width: '100%', marginTop: 4, resize: 'vertical' }}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="recGrid" style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 13, alignItems: 'start' }}>
            {/* ===== money released ===== */}
            <div className="panel">
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                Money released
                {a.sanctionedAmt != null && disbursed < a.sanctionedAmt && (
                  <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--amber)' }}>
                    {fmtA(a.sanctionedAmt - disbursed)} still to draw
                  </span>
                )}
                <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={addTranche}><IconPlus />Add tranche</button>
              </h3>
              <div style={{ padding: '0 17px 15px' }}>
                {a.disbursements.length ? a.disbursements.map((x) => (
                  <div key={x.id} style={{ display: 'flex', gap: 7, marginBottom: 7, alignItems: 'center' }}>
                    <input type="date" value={x.date} onChange={(e) => patchTranche(x.id, { date: e.target.value })} style={{ width: 132 }} />
                    <input type="number" placeholder="Amount" value={x.amount || ''} onChange={(e) => patchTranche(x.id, { amount: Number(e.target.value) })} style={{ width: 96 }} />
                    <input placeholder="Reference no." value={x.utr} onChange={(e) => patchTranche(x.id, { utr: e.target.value })} style={{ flex: 1 }} />
                    <button style={{ color: 'var(--dim)' }} onClick={() => delTranche(x.id)}><IconX /></button>
                  </div>
                )) : <div style={{ fontSize: 12, color: 'var(--dim)', padding: '6px 0' }}>Nothing released yet on this file.</div>}
              </div>
            </div>

            {/* ===== same customer, other lenders ===== */}
            <div className="panel">
              <h3>Same customer, other lenders · {sibs.length}</h3>
              {sibs.length ? sibs.map((x) => (
                <div key={x.id} className="li" onClick={() => navigate(`/file/${x.id}`)} style={{ cursor: 'pointer' }}>
                  <span className="stpill" style={{ color: stg(x.status).c, background: stg(x.status).c + '14', flex: '0 0 auto' }}>{stg(x.status).short}</span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <button className="hname" onClick={(e) => { e.stopPropagation(); navigate(`/lenders/${encodeURIComponent(x.lender)}`); }}>{x.lender}</button>
                    <div className="hsub">{x.product}</div>
                  </div>
                  <span className="mono" style={{ fontSize: 12 }}>{fmtA(x.sanctionedAmt || x.loggedAmt)}</span>
                </div>
              )) : <div className="empty">This is the only lender on this customer.</div>}
              {tat != null && (
                <div style={{ padding: '10px 17px', borderTop: '1px solid var(--line)', fontSize: 11, color: 'var(--dim)' }}>
                  Turnaround on this file: <b className="mono" style={{ color: 'var(--text)' }}>{tat} days</b> from login to decision
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default FileDetail;
