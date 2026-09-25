import { useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA } from '../types/pipeline';
import { LAGR_ST, type Lender, type LenderStats } from '../types/lender';
import { StatusSelect } from '../components/shared/StatusSelect';
import { CommonActions } from '../components/shared/CommonActions';
import type { Application } from '../types/customer';

// TODO: replace with real shared data — Lenders needs the lender master
// list (`GET /api/lenders`) and applications (`GET /api/applications`,
// shared with Deals/Customers) once the backend exists. Empty for now.
export const Lenders: FC = () => {
    const navigate = useNavigate();
    const [lenders] = useState<Lender[]>([]);
    const [apps] = useState<Application[]>([]);

    // Matches vLenders()'s aggregation — one row per lender name, derived
    // from applications, not from the lender master list directly.
    const leaderboard = useMemo<LenderStats[]>(() => {
        const m: Record<string, LenderStats> = {};
        apps.forEach((a) => {
            const o = m[a.lender] || (m[a.lender] = { lender: a.lender, n: 0, logged: 0, sanc: 0, disb: 0, avgTat: null, won: 0, lost: 0 });
            o.n++;
            o.logged += Number(a.loggedAmt) || 0;
            o.sanc += Number(a.sanctionedAmt) || 0;
            o.disb += (a.disbursements || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
        });
        return Object.values(m).sort((a, b) => b.logged - a.logged);
    }, [apps]);

    const byName = (name: string): Lender =>
        lenders.find((l) => l.name === name) || { name, spoc: '', email: '', agrStatus: 'pending', agrDate: null, agrValidityM: null, payoutPct: null };

    return (
        <>
            <div className="top">
                <div>
                    <h1>Lenders</h1>
                    <div className="subT">Every empanelled lender, and how they perform</div>
                </div>
                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
                    <CommonActions />
                </div>
            </div>

            <div className="body">
                {leaderboard.length ? (
                    <div className="tw" style={{ maxHeight: 'none' }}>
                        <table className="lendT" style={{ minWidth: 940 }}>
                            <thead>
                                <tr>
                                    <th className="nm">Lender</th>
                                    <th>Agreement</th>
                                    <th>Docs</th>
                                    <th style={{ textAlign: 'right' }}>Files</th>
                                    <th style={{ textAlign: 'right' }}>Logged</th>
                                    <th style={{ textAlign: 'right' }}>Sanctioned</th>
                                    <th style={{ textAlign: 'right' }}>Disbursed</th>
                                    <th style={{ textAlign: 'right' }}>Avg TAT</th>
                                    <th>Sanctioned vs rejected</th>
                                </tr>
                            </thead>
                            <tbody>
                                {leaderboard.map((l) => {
                                    const rec = byName(l.lender);
                                    const total = Math.max(l.won + l.lost, 1);
                                    return (
                                        <tr key={l.lender}>
                                            <td className="nm" style={{ fontWeight: 600 }}>
                                                <button className="lname" style={{ fontWeight: 600, textAlign: 'left' }} title={rec.spoc ? `${l.lender} · ${rec.spoc}` : l.lender} onClick={() => navigate(`/lenders/${encodeURIComponent(l.lender)}`)}>
                                                    {l.lender}
                                                </button>
                                            </td>
                                            <td>
                                                <StatusSelect status={rec.agrStatus} list={LAGR_ST} compact onChange={() => { }} />
                                            </td>
                                            <td>{/* TODO: DocButton once lender-scoped document checklist exists */}—</td>
                                            <td className="mono" style={{ textAlign: 'right' }}>{l.n}</td>
                                            <td className="mono" style={{ textAlign: 'right' }}>{fmtA(l.logged)}</td>
                                            <td className="mono" style={{ textAlign: 'right' }}>{fmtA(l.sanc)}</td>
                                            <td className="mono" style={{ textAlign: 'right', color: l.disb ? 'var(--gold)' : 'inherit' }}>{fmtA(l.disb)}</td>
                                            <td className="mono" style={{ textAlign: 'right', color: l.avgTat != null && l.avgTat > 30 ? 'var(--red)' : 'var(--mut)' }}>
                                                {l.avgTat != null ? `${l.avgTat}d` : '—'}
                                            </td>
                                            <td>
                                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                                    <span style={{ display: 'flex', width: 88, height: 4, borderRadius: 2, overflow: 'hidden', background: 'var(--raise)' }}>
                                                        <i style={{ width: `${(l.won / total) * 100}%`, background: 'var(--gold)' }} />
                                                        <i style={{ width: `${(l.lost / total) * 100}%`, background: 'var(--red)', opacity: 0.7 }} />
                                                    </span>
                                                    <span className="mono" style={{ fontSize: 11, color: 'var(--mut)' }}>{l.won}W · {l.lost}L</span>
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                ) : (
                    <div className="empty">No files logged with any lender yet.</div>
                )}
            </div>
        </>
    );
};

export default Lenders;