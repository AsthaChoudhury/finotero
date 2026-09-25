import { useState, type FC } from 'react';
import { useParams } from 'react-router-dom';
import { fmtA, fmtD } from '../types/pipeline';
import { LAGR_ST, type Lender } from '../types/lender';
import { StatusSelect } from '../components/shared/StatusSelect';
import { DocChips } from '../components/shared/DocChips';
import { LENDER_DOCS, type DocRecord } from '../types/Documents';
import { CommonActions } from '../components/shared/CommonActions';
import { IconSpark, IconMail, IconChevR, IconChevD, IconSend, IconDrive } from '../components/icons/icon';
import type { Application } from '../types/customer';

// TODO: replace with real shared data (`GET /api/lenders/{name}`,
// `GET /api/applications?lender=`) once the backend exists.
export const LenderDetail: FC = () => {
    const { name = '' } = useParams();
    // TODO: wire real editing (setLender + onChange handlers) once this reads
    // from and writes to the backend — inputs are read-only for now.
    const [lender] = useState<Lender>({ name, spoc: '', email: '', agrStatus: 'pending', agrDate: null, agrValidityM: null, payoutPct: null });
    const [files] = useState<Application[]>([]);
    const [docs, setDocs] = useState<Record<string, DocRecord>>({});
    const [agrOpen, setAgrOpen] = useState(false);

    const live = files.filter((a) => !['disbursed', 'rejected', 'custrej'].includes(a.status));
    const disb = files.reduce((s, a) => s + a.disbursements.reduce((x, d) => x + d.amount, 0), 0);
    const sanc = files.reduce((s, a) => s + (a.sanctionedAmt || 0), 0);
    const logged = files.reduce((s, a) => s + (a.loggedAmt || 0), 0);
    const tats = files.filter((a) => a.loginDate && a.outcomeDate).map((a) => Math.round((new Date(a.outcomeDate!).getTime() - new Date(a.loginDate!).getTime()) / 86400000));
    const tat = tats.length ? Math.round(tats.reduce((x, y) => x + y, 0) / tats.length) : null;
    const won = files.filter((a) => a.status === 'disbursed').length;
    const lost = files.filter((a) => ['rejected', 'custrej'].includes(a.status)).length;
    const st = LAGR_ST.find((m) => m.id === (lender.agrStatus || 'pending')) || LAGR_ST[0];

    const setDocStatus = (docName: string, status: string) => {
        setDocs((prev) => ({ ...prev, [docName]: { ...(prev[docName] || { st: 'pending', src: '', link: '', at: '' }), st: status } }));
    };
    const inHand = LENDER_DOCS.filter((n) => ['received', 'sent'].includes((docs[n] || {}).st || 'pending')).length;

    const kpis: [string, string | number, string, string?][] = [
        ['Files', files.length, `${live.length} live now`],
        ['Logged', fmtA(logged), 'value you have put in front of them'],
        ['Sanctioned', fmtA(sanc), `${won} won · ${lost} lost`, '#9C8420'],
        ['Disbursed', fmtA(disb), 'money actually released', 'var(--gold)'],
        ['Avg TAT', tat != null ? `${tat}d` : '—', 'login to outcome', tat != null && tat > 30 ? 'var(--red)' : undefined],
        ['Agreement', st.s, lender.payoutPct ? `${lender.payoutPct}% payout` : 'no payout agreed yet', st.c],
    ];

    return (
        <>
            <div className="top">
                <div><h1>{name}</h1><div className="subT">Lender relationship</div></div>
                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
                    <CommonActions />
                </div>
            </div>

            <div className="body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div className="kpis">
                        {kpis.map(([l, v, s, c], i) => (
                            <div className="kpi" key={i}>
                                <div className="lbl">{l}</div>
                                <div className="v mono" style={c ? { color: c, fontSize: 20 } : undefined}>{v}</div>
                                <div className="s">{s}</div>
                            </div>
                        ))}
                    </div>

                    <div className="recGrid" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 13, alignItems: 'start' }}>
                        {/* ===== files + empanelment documents ===== */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                            <div className="panel">
                                <h3>Files with {name}</h3>
                                {files.length ? (
                                    <div className="tw" style={{ maxHeight: 'none', border: 'none', borderRadius: 0 }}>
                                        <table style={{ minWidth: 560 }}>
                                            <thead>
                                                <tr>
                                                    <th>Customer</th><th>Product</th><th>Stage</th>
                                                    <th style={{ textAlign: 'right' }}>Logged</th><th style={{ textAlign: 'right' }}>Sanctioned</th>
                                                    <th>Login</th><th style={{ textAlign: 'right' }}>Email</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {files.map((a) => (
                                                    <tr key={a.id}>
                                                        <td style={{ fontWeight: 500 }}><button className="heroLink">{/* customer name */}</button></td>
                                                        <td>{a.product}</td>
                                                        <td>{a.status}</td>
                                                        <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.loggedAmt)}</td>
                                                        <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.sanctionedAmt)}</td>
                                                        <td>{fmtD(a.loginDate)}</td>
                                                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                            <button className="gearbtn" title={`Email documents to ${name}`} aria-label={`Email documents to ${name}`}><IconMail /></button>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : <div className="empty">No files logged with this lender yet.</div>}
                            </div>

                            <div className="panel">
                                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                    Empanelment documents
                                    <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--amber)' }}>{inHand} of {LENDER_DOCS.length} in hand</span>
                                    <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--teal)' }}><IconSend />Read new files</button>
                                </h3>
                                <div style={{ padding: '0 17px 15px' }}>
                                    <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>Read automatically from Drive and email. Click one to view it or correct its status.</div>
                                    <DocChips need={LENDER_DOCS} records={docs} onSetStatus={setDocStatus} />
                                    {!inHand && (
                                        <div className="docHint" style={{ marginTop: 11 }}>
                                            <IconDrive />
                                            <div style={{ flex: 1 }}>Nothing on file for this lender yet. The signed agreement, payout grid and empanelment certificate belong here.</div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* ===== agreement + contact ===== */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                            <div className="panel">
                                <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, cursor: 'pointer' }} onClick={() => setAgrOpen((o) => !o)}>
                                    <span style={{ color: 'var(--dim)' }}>{agrOpen ? <IconChevD /> : <IconChevR />}</span>
                                    Empanelment agreement
                                    <span className="stpill" style={{ color: st.c, background: st.c + '1A', letterSpacing: 0, textTransform: 'none' }}>{st.s}</span>
                                    {lender.payoutPct != null && <span className="mono" style={{ letterSpacing: 0, textTransform: 'none', fontSize: 11, color: 'var(--dim)' }}>{lender.payoutPct}% payout</span>}
                                    <span style={{ marginLeft: 'auto', fontSize: 11, letterSpacing: 0, textTransform: 'none', color: 'var(--dim)' }}>{agrOpen ? 'hide' : 'open'}</span>
                                </h3>
                                {agrOpen && (
                                    <div style={{ padding: '0 17px 15px' }}>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 9 }}>
                                            <StatusSelect status={lender.agrStatus} list={LAGR_ST} onChange={() => { }} />
                                            {/* TODO: "Draft agreement" / "Redraft" wire to the AI-drafting flow
                          (genmand() in the HTML) — a separate subsystem, not built yet. */}
                                            <button className="btn" style={{ color: 'var(--gold)' }}><IconSpark />Draft agreement</button>
                                        </div>
                                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 9 }}>
                                            <label style={{ display: 'block' }}>
                                                <div className="lbl">Payout %</div>
                                                <input type="number" step={0.05} value={lender.payoutPct ?? ''} style={{ width: '100%', marginTop: 4 }} readOnly />
                                            </label>
                                            <label style={{ display: 'block' }}>
                                                <div className="lbl">Signed on</div>
                                                <input type="date" value={lender.agrDate ?? ''} style={{ width: '100%', marginTop: 4 }} readOnly />
                                            </label>
                                            <label style={{ display: 'block' }}>
                                                <div className="lbl">Validity (months)</div>
                                                <input type="number" value={lender.agrValidityM ?? ''} style={{ width: '100%', marginTop: 4 }} readOnly />
                                            </label>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="panel">
                                <h3>Who you deal with</h3>
                                <div style={{ padding: '0 17px 15px', display: 'grid', gap: 9 }}>
                                    <label style={{ display: 'block' }}>
                                        <div className="lbl">SPOC</div>
                                        <input value={lender.spoc} placeholder="Who you actually call" style={{ width: '100%', marginTop: 4 }} readOnly />
                                    </label>
                                    <label style={{ display: 'block' }}>
                                        <div className="lbl">Email</div>
                                        <input value={lender.email} placeholder="Used when you email the agreement" style={{ width: '100%', marginTop: 4 }} readOnly />
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default LenderDetail;