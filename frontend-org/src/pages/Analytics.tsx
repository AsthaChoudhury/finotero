import { useState, type FC } from 'react';
import { Panel } from '../components/shared/Panel';
import {
    parseCredMatrix, anlCompute, anlInsights, fmtCr, SEV,
    type ParsedReport, type Computed, type Insight,
} from '../types/creditAnalysis';
import { CommonActions } from '../components/shared/CommonActions';

interface Analysis {
    id: string;
    name: string;
    customerId: string | null;
    at: string; // ISO
    d: ParsedReport;
    c: Computed;
    ins: Insight[];
}

const KV: FC<{ k: string; v: string; sub?: string }> = ({ k, v, sub }) => (
    <div className="panel" style={{ padding: '11px 13px', flex: 1, minWidth: 132 }}>
        <div style={{ fontSize: 11, color: 'var(--dim)' }}>{k}</div>
        <div style={{ fontSize: 17, fontWeight: 600, marginTop: 2 }}>{v}</div>
        {sub && <div style={{ fontSize: 10, color: 'var(--dim)', marginTop: 2 }}>{sub}</div>}
    </div>
);

const num = (v: number | null | undefined, suf?: string) =>
    v === null || v === undefined || isNaN(Number(v)) ? '—' : fmtCr(Number(v)) + (suf || '');

export const Analytics: FC = () => {
    // TODO: persist analyses via `POST/GET /api/analyses` once the backend
    // exists — in-memory only for now, matches the no-fabricated-data pattern
    // used across the other pages.
    const [analyses, setAnalyses] = useState<Analysis[]>([]);
    const [current, setCurrent] = useState<Analysis | null>(null);
    const [pasted, setPasted] = useState('');
    const [name, setName] = useState('');

    const runAnalysis = () => {
        if (!pasted.trim()) return;
        const d = parseCredMatrix(pasted);
        const c = anlCompute(d);
        const ins = anlInsights(d, c);
        const a: Analysis = {
            id: crypto.randomUUID(), name: name || d.company || 'Untitled',
            customerId: null, at: new Date().toISOString(), d, c, ins,
        };
        setAnalyses((prev) => [a, ...prev]);
        setCurrent(a);
        setPasted(''); setName('');
    };

    if (current) {
        const { d, c, ins } = current;
        return (
            <>
                <div className="top">
                    <div>
                        <h1>Analytics</h1>
                        <div className="subT">Credit report reader</div>
                    </div>
                    <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>

                        <CommonActions />
                    </div>
                </div>
                <div className="top">
                    <div>
                        <h1>Analytics</h1>
                        <div className="subT">Credit report reader</div>
                    </div>
                    <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>

                        <CommonActions />
                    </div>
                </div>
                <div className="body">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12, flexWrap: 'wrap' }}>
                        <button className="btn gh" onClick={() => setCurrent(null)}>‹ All reads</button>
                        <div style={{ fontWeight: 600, fontSize: 16, flex: 1 }}>{current.name || 'Credit read'}</div>
                    </div>

                    <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginBottom: 12 }}>
                        <KV k="Revenue" v={`₹${num(d.revenue)} Cr`} />
                        <KV k="EBITDA" v={`₹${num(d.ebitda)} Cr`} sub={d.ebitdaMargin ? `${num(d.ebitdaMargin)}% margin` : undefined} />
                        <KV k="PAT" v={`₹${num(d.pat)} Cr`} />
                        <KV k="Net worth" v={`₹${num(d.netWorth)} Cr`} />
                        <KV k="Debt / equity" v={`${num(d.de)}x`} />
                        <KV k="Interest cover" v={`${num(c.icrCalc !== undefined ? c.icrCalc : d.icr)}x`} />
                        <KV k="Current ratio" v={`${num(c.crNow ?? d.currentRatio)}x`} sub="benchmark 1.33" />
                        <KV k="Quick ratio" v={`${num(c.quick !== undefined ? c.quick : d.quickRatio)}x`} sub={c.quickBasis} />
                    </div>

                    <Panel title="What the banker will compute">
                        <div style={{ padding: '0 16px 16px' }}>
                            <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 10 }}>
                                Tandon Method II is the standard above small limits: 75% of current assets, less current
                                liabilities other than bank borrowings. It is built to leave the borrower at a 1.33 current ratio.
                            </div>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                <tbody>
                                    {[
                                        ['Current assets', `₹${num(d.ca)} Cr`],
                                        ['Current liabilities', `₹${num(d.cl)} Cr`],
                                        ['Less: existing short-term bank borrowing', `₹${num(d.stDebt)} Cr`],
                                        ['Other current liabilities (the MPBF base)', `₹${num(c.ocl)} Cr`],
                                        ['Working capital gap', `₹${num(c.wcGap)} Cr`],
                                        ['Promoter margin required (25% of current assets)', `₹${num(c.margin25)} Cr`],
                                        ['MPBF, Method II', `₹${num(c.mpbf2)} Cr`],
                                        ['Method I, for comparison', `₹${num(c.mpbf1)} Cr`],
                                        ['Against drawings of', `₹${num(d.stDebt)} Cr`],
                                        [(c.stVsMpbf || 0) > 0 ? 'Excess over the ceiling' : 'Headroom', `₹${num(Math.abs(c.stVsMpbf || 0))} Cr`],
                                    ].map(([label, val], i) => (
                                        <tr key={i} style={{ borderTop: '1px solid var(--line)' }}>
                                            <td style={{ padding: '6px 10px', color: 'var(--mut)' }}>{label}</td>
                                            <td className="mono" style={{ padding: '6px 10px', textAlign: 'right' }}>{val}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </Panel>

                    <Panel title="The cash cycle you are funding">
                        <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', padding: '0 16px 16px' }}>
                            <KV k="Debtor days" v={num(d.debtorDays ?? c.dsoCalc)} />
                            <KV k="Inventory days" v={num(d.invDays ?? c.dioCalc)} />
                            <KV k="Creditor days" v={num(d.credDays ?? c.dpoCalc)} />
                            <KV k="Net cycle" v={`${num(d.wcCycle ?? c.cccCalc)} days`} />
                            <KV k="Working capital" v={`₹${num(c.wcGap)} Cr`} sub={c.wcToRev !== undefined ? `${num(c.wcToRev)}% of revenue` : undefined} />
                        </div>
                    </Panel>

                    <Panel title={`${ins.length} things that will move this file`}>
                        <div style={{ padding: '0 16px 16px' }}>
                            <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 11 }}>
                                Only what changes a decision. What the report already says plainly is left out.
                            </div>
                            {ins.length ? ins.map((x, i) => {
                                const sv = SEV[x.sev];
                                return (
                                    <div key={i} style={{ borderTop: '1px solid var(--line)', padding: '11px 0' }}>
                                        <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
                                            <span style={{ fontSize: 10, padding: '1px 7px', borderRadius: 9, border: `1px solid ${sv[1]}`, color: sv[1] }}>{sv[0]}</span>
                                            <span style={{ fontWeight: 600, fontSize: 13 }}>{x.title}</span>
                                        </div>
                                        <div style={{ fontSize: 12, color: 'var(--mut)', marginTop: 5, lineHeight: 1.65 }}>{x.body}</div>
                                        <div style={{ fontSize: 12, marginTop: 5, lineHeight: 1.65, paddingLeft: 10, borderLeft: `2px solid ${sv[1]}` }}>{x.action}</div>
                                    </div>
                                );
                            }) : <div style={{ fontSize: 12, color: 'var(--mut)' }}>Nothing flagged on the figures found. If only part of the report pasted, some numbers above may be missing.</div>}
                        </div>
                    </Panel>

                    <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 11, lineHeight: 1.7, maxWidth: 680 }}>
                        Computed from the figures in the pasted report. MPBF follows Tandon Committee Method II; the 1.33
                        current-ratio benchmark is the arithmetic result of that method and the level RBI has long carried
                        for bank-financed accounts. The turnover (Nayak) computation is shown only where it applies — MSE
                        borrowers up to roughly ₹5 crore of limits. None of this is a sanction or a credit decision; it is
                        the arithmetic a credit officer will run, surfaced early.
                    </div>
                </div>
            </>
        );
    }

    return (
        <>
            <div className="top">
                <div>
                    <h1>Analytics</h1>
                    <div className="subT">Credit report reader</div>
                </div>
                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>

                    <CommonActions />
                </div>
            </div>
            <div className="body">
                <Panel>
                    <div style={{ padding: 18 }}>
                        <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>Read a credit report</div>
                        <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 11, maxWidth: 640, lineHeight: 1.7 }}>
                            Paste a CredMatrix report — the credit report, the financial ratios report, or both one after
                            the other. The figures are pulled out and run through the working-capital and coverage maths a
                            credit officer applies, so you know where the file will be questioned before it is submitted.
                        </div>
                        <textarea
                            className="mono" placeholder="Paste the report text here"
                            style={{ width: '100%', height: 150, fontSize: 11 }}
                            value={pasted} onChange={(e) => setPasted(e.target.value)}
                        />
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 9, flexWrap: 'wrap' }}>
                            <input placeholder="Company name (optional)" style={{ fontSize: 12, minWidth: 200 }} value={name} onChange={(e) => setName(e.target.value)} />
                            <select style={{ fontSize: 12 }} defaultValue="">
                                <option value="">Not linked to a customer</option>
                                {/* TODO: real customer list, once Customers has shared/backend data */}
                            </select>
                            <button className="btn pri" onClick={runAnalysis} disabled={!pasted.trim()}>Analyse</button>
                        </div>
                    </div>
                </Panel>

                {analyses.length > 0 && (
                    <Panel title="Earlier reads">
                        <div style={{ overflowX: 'auto', padding: '0 16px 16px' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', fontSize: 11, color: 'var(--dim)' }}>
                                        <th style={{ padding: '6px 10px' }}>Company</th>
                                        <th style={{ padding: '6px 10px' }}>Revenue</th>
                                        <th style={{ padding: '6px 10px' }}>Flags</th>
                                        <th style={{ padding: '6px 10px' }}>Read on</th>
                                        <th />
                                    </tr>
                                </thead>
                                <tbody>
                                    {analyses.map((a) => {
                                        const bad = a.ins.filter((i) => i.sev === 'bad').length;
                                        const warn = a.ins.filter((i) => i.sev === 'warn').length;
                                        return (
                                            <tr key={a.id} style={{ borderTop: '1px solid var(--line)' }}>
                                                <td style={{ padding: '8px 10px' }}>
                                                    <button className="lnk" style={{ fontWeight: 600 }} onClick={() => setCurrent(a)}>{a.name || 'Untitled'}</button>
                                                </td>
                                                <td className="mono" style={{ padding: '8px 10px', fontSize: 12 }}>{a.d.revenue ? `₹${fmtCr(a.d.revenue)} Cr` : '—'}</td>
                                                <td style={{ padding: '8px 10px', fontSize: 12 }}>
                                                    {bad > 0 && <span style={{ color: 'var(--red)' }}>{bad} act</span>} {warn > 0 && <span style={{ color: 'var(--amb)' }}>{warn} watch</span>}
                                                    {!bad && !warn && '—'}
                                                </td>
                                                <td style={{ padding: '8px 10px', fontSize: 12, color: 'var(--mut)' }}>{a.at.slice(0, 10)}</td>
                                                <td style={{ padding: '8px 10px' }}>
                                                    <button className="btn gh" style={{ fontSize: 11 }} onClick={() => setAnalyses((prev) => prev.filter((x) => x.id !== a.id))}>Delete</button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </Panel>
                )}
            </div>
        </>
    );
};

export default Analytics;