import { useMemo, useRef, useState, type FC } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Panel } from '../components/shared/Panel';
import { fmtA, stg } from '../types/pipeline';
import {
  parseCredMatrix, anlCompute, anlInsights, fmtCr, SEV,
  type ParsedReport, type Computed, type Insight,
} from '../types/creditAnalysis';
import { CommonActions } from '../components/shared/CommonActions';
import { IconCheck, IconClock, IconFile, IconX } from '../components/icons/icon';
import { DiagnosticBoard, DiagnosticEditor } from '../components/analytics/Diagnostic';
import { CustomerPicker } from '../components/analytics/CustomerPicker';
import { isDiag } from '../lib/diagnostic';
import { fileToLines } from '../lib/statementReader';
import { errorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useApplications, useCreditAnalyses, useDeals, useProducts, type ApiCreditAnalysis } from '../lib/queries';
import { useDeleteCreditAnalysis, useSaveCreditAnalysis } from '../lib/mutations';

type StoredAnalysis = ApiCreditAnalysis<ParsedReport, Computed, Insight[]>;
const toAnalysis = (a: StoredAnalysis): Analysis => ({
  id: a.id,
  name: a.name,
  customerId: a.companyId,
  createdById: a.createdById,
  at: a.createdAt,
  d: a.parsedData,
  c: a.computed,
  ins: a.insights ?? [],
});

interface Analysis {
  id: string;
  name: string;
  customerId: string | null;
  createdById: string;
  at: string;
  d: ParsedReport;
  c: Computed;
  ins: Insight[];
}

const REPORT_NUMERIC_KEYS: (keyof ParsedReport)[] = [
  'revenue', 'ebitda', 'ebitdaMargin', 'pat', 'netWorth', 'de', 'tolTnw', 'icr',
  'totalDebt', 'ltDebt', 'stDebt', 'financeCost', 'ebit', 'ca', 'cl', 'inventory',
  'receivables', 'payables', 'cash', 'currentRatio', 'quickRatio', 'debtorDays',
  'invDays', 'credDays', 'wcCycle', 'roce', 'roe', 'netMargin', 'ocf',
];

const countReportMetrics = (d: ParsedReport): number =>
  REPORT_NUMERIC_KEYS.filter((k) => {
    const v = d[k];
    return typeof v === 'number' && !Number.isNaN(v);
  }).length;

const formatFileSize = (n: number) =>
  n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`;

const AnlKpi: FC<{ k: string; v: string; sub?: string }> = ({ k, v, sub }) => (
  <div className="panel anlKpiCard">
    <div className="k">{k}</div>
    <div className="v mono">{v}</div>
    {sub ? <div className="s">{sub}</div> : null}
  </div>
);

const hasVal = (v: unknown): v is number => v !== null && v !== undefined && v !== '' && !Number.isNaN(Number(v));
const num = (v: number | null | undefined, suf?: string) => (!hasVal(v) ? '—' : fmtCr(Number(v)) + (suf || ''));
const fmtMoneyCr = (v: number | null | undefined) => {
  if (!hasVal(v)) return '—';
  const n = Number(v);
  const abs = fmtCr(Math.abs(n));
  return n < 0 && Math.abs(n) > 0 ? `-₹${abs} Cr` : `₹${abs} Cr`;
};
const fmtMult = (v: number | null | undefined) => (!hasVal(v) ? '—' : `${fmtCr(Number(v))}x`);
const fmtDays = (v: number | null | undefined) => (!hasVal(v) ? '—' : `${fmtCr(Number(v))} days`);

const CreditReads: FC<{ onOpenDiagForCustomer: (companyId: string) => void }> = ({ onOpenDiagForCustomer }) => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const analysesQ = useCreditAnalyses();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const productsQ = useProducts();
  const saveAnalysis = useSaveCreditAnalysis();
  const deleteAnalysis = useDeleteCreditAnalysis();
  const analyses = useMemo(
    () => (analysesQ.data ?? []).filter((a) => !isDiag(a)).map((a) => toAnalysis(a as StoredAnalysis)),
    [analysesQ.data],
  );
  const [current, setCurrent] = useState<Analysis | null>(null);
  const [pasted, setPasted] = useState('');
  const [name, setName] = useState('');
  const [dealId, setDealId] = useState('');
  const [parseErr, setParseErr] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [stagedFile, setStagedFile] = useState<{
    name: string;
    size: number;
    status: 'reading' | 'ok' | 'err';
    err?: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const dealOptions = useMemo(() => {
    const liveStageByDeal = new Map<string, string>();
    (appsQ.data ?? []).forEach((a) => {
      if (!liveStageByDeal.has(a.dealId)) liveStageByDeal.set(a.dealId, stg(a.status).short);
    });
    return (dealsQ.data ?? [])
      .map((d) => {
        const prod = productsQ.data?.find((p) => p.id === d.productId)?.name;
        const amt = d.amountRequested ? `₹${fmtA(d.amountRequested)} Cr` : null;
        const st = liveStageByDeal.get(d.id);
        const dt = d.createdAt ? d.createdAt.slice(0, 10) : null;
        return {
          id: d.id,
          label: [d.companyName, prod, amt, st, dt].filter(Boolean).join(' · '),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [dealsQ.data, productsQ.data, appsQ.data]);

  const onReportFile = async (file: File | undefined) => {
    if (!file) return;
    setParseErr('');
    if (file.size > 28 * 1024 * 1024) {
      setStagedFile({ name: file.name, size: file.size, status: 'err', err: 'File is over 28 MB.' });
      return;
    }
    setStagedFile({ name: file.name, size: file.size, status: 'reading' });
    try {
      const lines = await fileToLines(file);
      const text = lines.join('\n').trim();
      if (!text) throw new Error('No readable text found in that file.');
      setPasted((prev) => (prev.trim() ? `${prev.trim()}\n\n${text}` : text));
      setStagedFile({ name: file.name, size: file.size, status: 'ok' });
    } catch (e) {
      setStagedFile({
        name: file.name,
        size: file.size,
        status: 'err',
        err: e instanceof Error ? e.message : 'Could not read that file.',
      });
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const clearUpload = () => {
    setPasted('');
    setName('');
    setDealId('');
    setParseErr('');
    setStagedFile(null);
  };

  const runAnalysis = () => {
    if (!pasted.trim()) return;
    const d = parseCredMatrix(pasted);
    if (countReportMetrics(d) < 2) {
      setParseErr('Could not extract enough financial figures from that text. Paste a CredMatrix credit report or financial ratios table with at least 2 recognized figures.');
      return;
    }
    setParseErr('');
    const c = anlCompute(d);
    const ins = anlInsights(d, c);
    const linked = dealsQ.data?.find((x) => x.id === dealId);
    saveAnalysis.mutate({
      name: name.trim() || d.company || linked?.companyName || 'Untitled',
      dealId: dealId || null,
      parsedData: d,
      computed: c,
      insights: ins,
      badCount: ins.filter((i) => i.sev === 'bad').length,
      warnCount: ins.filter((i) => i.sev === 'warn').length,
    }, {
      onSuccess: (saved) => {
        setCurrent(toAnalysis(saved as StoredAnalysis));
        clearUpload();
      },
    });
  };

  if (current) {
    const { d, c, ins } = current;
    const wcGapPct = hasVal(c.wcGap) && hasVal(d.revenue) && Number(d.revenue) !== 0
      ? (Number(c.wcGap) / Number(d.revenue)) * 100
      : undefined;
    const riskColor = /high/i.test(d.severity || '')
      ? 'var(--red)'
      : /moderate|medium/i.test(d.severity || '')
        ? 'var(--amb)'
        : d.severity
          ? 'var(--grn)'
          : undefined;
    const excessVal = hasVal(c.stVsMpbf) ? Number(c.stVsMpbf) : null;

    return (
      <>
        <div>
          <div className="anlHdrRow">
            <button type="button" className="btn gh" onClick={() => setCurrent(null)}>‹ All reads</button>
            <div className="anlHdrTitleWrap">
              <div style={{ fontWeight: 600, fontSize: 16 }}>
                {current.name || 'Credit read'}
                <span style={{ fontWeight: 400, fontSize: 12, color: 'var(--dim)' }}> · read {current.at.slice(0, 10)}</span>
              </div>
              {(d.severity || d.score || d.limit || d.rating) && (
                <div className="anlHdrChips">
                  {d.severity && (
                    <span className="anlChip" style={riskColor ? { color: riskColor, borderColor: riskColor } : undefined}>
                      Severity: {d.severity}
                    </span>
                  )}
                  {d.score && <span className="anlChip">CredMatrix score {d.score}</span>}
                  {d.limit && <span className="anlChip">Suggested limit ₹{d.limit} Cr</span>}
                  {d.rating && <span className="anlChip">{d.rating.trim()}</span>}
                </div>
              )}
            </div>
            {current.customerId && (
              <div className="anlHdrActs">
                <button
                  type="button"
                  className="btn pri"
                  style={{ fontSize: 12 }}
                  onClick={() => onOpenDiagForCustomer(current.customerId!)}
                >
                  Financing diagnostic
                </button>
                <Link className="btn" style={{ fontSize: 12 }} to={`/analytics/${current.customerId}`}>Full analysis</Link>
                <button
                  type="button"
                  className="btn"
                  style={{ fontSize: 12 }}
                  onClick={() => navigate(`/customers/${current.customerId}`)}
                >
                  Open customer
                </button>
              </div>
            )}
          </div>

          <div className="anlKpis">
            <AnlKpi k="Revenue" v={fmtMoneyCr(d.revenue)} />
            <AnlKpi k="EBITDA" v={fmtMoneyCr(d.ebitda)} sub={hasVal(d.ebitdaMargin) ? `${num(d.ebitdaMargin)}% margin` : undefined} />
            <AnlKpi k="PAT" v={fmtMoneyCr(d.pat)} />
            <AnlKpi k="Net worth" v={fmtMoneyCr(d.netWorth)} />
            <AnlKpi k="Debt / equity" v={fmtMult(d.de)} />
            <AnlKpi k="Interest cover" v={fmtMult(c.icrCalc ?? d.icr)} />
            <AnlKpi k="Current ratio" v={fmtMult(c.crNow ?? d.currentRatio)} sub="benchmark 1.33" />
            <AnlKpi k="Quick ratio" v={fmtMult(c.quick ?? d.quickRatio)} sub={c.quickBasis} />
          </div>

          <Panel title="What the banker will compute">
            <div style={{ padding: '0 16px 16px' }}>
              <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 10 }}>
                Tandon Method II is the standard above small limits: 75% of current assets, less current
                liabilities other than bank borrowings. It is built to leave the borrower at a 1.33 current ratio.
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="anlT">
                  <tbody>
                    {[
                      { label: 'Current assets', val: fmtMoneyCr(d.ca) },
                      { label: 'Current liabilities', val: fmtMoneyCr(d.cl) },
                      { label: 'Less: existing short-term bank borrowing', val: fmtMoneyCr(d.stDebt) },
                      { label: 'Other current liabilities (the MPBF base)', val: fmtMoneyCr(c.ocl) },
                      { label: 'Working capital gap', val: fmtMoneyCr(c.wcGap) },
                      { label: 'Promoter margin required (25% of current assets)', val: fmtMoneyCr(c.margin25) },
                      { label: 'MPBF, Method II', val: fmtMoneyCr(c.mpbf2), bold: true },
                      { label: 'Method I, for comparison', val: fmtMoneyCr(c.mpbf1) },
                      { label: 'Against drawings of', val: fmtMoneyCr(d.stDebt) },
                      {
                        label: excessVal === null ? 'Headroom / excess' : excessVal > 0 ? 'Excess over the ceiling' : 'Headroom',
                        val: excessVal === null ? '—' : fmtMoneyCr(Math.abs(excessVal)),
                        bold: true,
                        color: excessVal === null ? undefined : excessVal > 0 ? 'var(--red)' : 'var(--grn)',
                      },
                    ].map((row) => (
                      <tr key={row.label} className={row.bold ? 'tot' : undefined}>
                        <td style={{ color: row.bold ? 'var(--text)' : 'var(--mut)' }}>{row.label}</td>
                        <td className="mono" style={row.color ? { color: row.color } : undefined}>{row.val}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Panel>

          <Panel title="The cash cycle you are funding">
            <div style={{ padding: '0 16px 16px' }}>
              <div className="anlKpis five">
                <AnlKpi k="Debtor days" v={num(d.debtorDays ?? c.dsoCalc)} />
                <AnlKpi k="Inventory days" v={num(d.invDays ?? c.dioCalc)} />
                <AnlKpi k="Creditor days" v={num(d.credDays ?? c.dpoCalc)} />
                <AnlKpi k="Net cycle" v={fmtDays(d.wcCycle ?? c.cccCalc)} />
                <AnlKpi
                  k="Working capital gap"
                  v={fmtMoneyCr(c.wcGap)}
                  sub={hasVal(wcGapPct) ? `${num(wcGapPct)}% of revenue` : undefined}
                />
              </div>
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
      <div>
        <Panel>
          <div style={{ padding: 18 }}>
            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>Read a credit report</div>
            <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 11, maxWidth: 640, lineHeight: 1.7 }}>
              Drop a CredMatrix report or paste the credit report / financial ratios below — the figures are pulled out
              and run through the working-capital and coverage maths a credit officer applies, so you know where the
              file will be questioned before it is submitted.
            </div>
            <input
              id="anl-file-input"
              name="reportFile"
              ref={fileRef}
              type="file"
              accept=".txt,.csv,.pdf,.xlsx,.xlsm,.docx"
              style={{ display: 'none' }}
              onChange={(e) => void onReportFile(e.target.files?.[0])}
            />
            <button
              type="button"
              className={`anlZone${dragOver ? ' over' : ''}`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                void onReportFile(e.dataTransfer.files?.[0]);
              }}
            >
              <span className="anlDropSvg"><IconFile /></span>
              <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text)' }}>Drop a report file here, or choose file</span>
              <span style={{ fontSize: 11, color: 'var(--dim)' }}>
                PDF, Excel (.xlsx), Word (.docx) or text — extracts report text into the box below.
              </span>
            </button>
            {stagedFile && (
              <div className={`anlFile${stagedFile.status === 'err' ? ' err' : ''}`} style={{ marginTop: 9 }}>
                <span style={{ color: stagedFile.status === 'ok' ? 'var(--teal)' : stagedFile.status === 'err' ? 'var(--red)' : 'var(--dim)' }}>
                  {stagedFile.status === 'ok' ? <IconCheck /> : stagedFile.status === 'err' ? <IconX /> : <IconClock />}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stagedFile.name}</div>
                  <div style={{ fontSize: 11, color: stagedFile.status === 'err' ? 'var(--red)' : 'var(--dim)' }}>
                    {stagedFile.status === 'reading' ? 'Reading…' : stagedFile.status === 'err' ? stagedFile.err : 'Text extracted below'} · {formatFileSize(stagedFile.size)}
                  </div>
                </div>
                <button type="button" className="lnk" aria-label={`Remove ${stagedFile.name}`} onClick={() => setStagedFile(null)}>
                  <IconX />
                </button>
              </div>
            )}
            <textarea
              id="anl-report-text"
              name="credMatrixText"
              aria-label="CredMatrix report text"
              className="mono"
              placeholder="Paste the report text here"
              style={{ width: '100%', height: 150, fontSize: 11, marginTop: 10 }}
              value={pasted}
              onChange={(e) => {
                setPasted(e.target.value);
                if (parseErr) setParseErr('');
              }}
            />
            {parseErr && (
              <div className="dgErr" role="alert" style={{ marginTop: 8, marginBottom: 0 }}>
                {parseErr}
              </div>
            )}
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 9, flexWrap: 'wrap' }}>
              <input
                id="anl-company-name"
                name="companyName"
                aria-label="Company name"
                placeholder="Company name (optional)"
                style={{ fontSize: 12, minWidth: 200 }}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <select
                id="anl-deal-select"
                name="dealId"
                aria-label="Link to customer deal"
                style={{ fontSize: 12, maxWidth: 280 }}
                value={dealId}
                disabled={dealsQ.isPending || dealsQ.isError}
                onChange={(e) => setDealId(e.target.value)}
              >
                <option value="">{dealsQ.isPending ? 'Loading customers…' : 'Not linked to a customer'}</option>
                {dealOptions.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
              <button
                type="button"
                className="btn pri"
                onClick={runAnalysis}
                disabled={!pasted.trim() || saveAnalysis.isPending || stagedFile?.status === 'reading'}
              >
                {saveAnalysis.isPending ? 'Saving…' : 'Analyse'}
              </button>
              {(pasted || name || dealId || stagedFile) && (
                <button type="button" className="btn gh" onClick={clearUpload}>Clear</button>
              )}
            </div>
            {dealsQ.isError && (
              <div className="dgStateRow" style={{ padding: '8px 0 0' }} role="alert">
                <span className="dgStateErr">Couldn’t load deals for customer linking: {errorMessage(dealsQ.error)}</span>
                <button type="button" className="btn gh" onClick={() => void dealsQ.refetch()}>Retry</button>
              </div>
            )}
          </div>
        </Panel>

        {analysesQ.isError && (
          <Panel>
            <div className="dgStateRow" role="alert">
              <span className="dgStateErr">Couldn’t load earlier reads: {errorMessage(analysesQ.error)}</span>
              <button type="button" className="btn" onClick={() => void analysesQ.refetch()}>Retry</button>
            </div>
          </Panel>
        )}
        {analysesQ.isPending && !analysesQ.isError && (
          <div className="skel" style={{ height: 150 }} />
        )}
        {!analysesQ.isPending && analyses.length > 0 && (
          <Panel className="anlPanelOverflow" title="Earlier reads">
            <div className="anlTableWrap" style={{ padding: '0 16px 16px' }}>
              <table className="anlT" style={{ minWidth: 540 }}>
                <thead>
                  <tr>
                    <th>Company</th>
                    <th>Revenue</th>
                    <th style={{ textAlign: 'left' }}>Flags</th>
                    <th style={{ textAlign: 'left' }}>Read on</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {analyses.map((a) => {
                    const bad = a.ins.filter((i) => i.sev === 'bad').length;
                    const warn = a.ins.filter((i) => i.sev === 'warn').length;
                    const canDelete = isAdmin || a.createdById === currentUser?.id;
                    return (
                      <tr key={a.id}>
                        <td>
                          <button type="button" className="lnk" style={{ fontWeight: 600 }} onClick={() => setCurrent(a)}>{a.name || 'Untitled'}</button>
                        </td>
                        <td className="mono">
                          {hasVal(a.d.revenue) ? `₹${fmtCr(a.d.revenue)} Cr` : '—'}
                        </td>
                        <td style={{ textAlign: 'left' }}>
                          {bad > 0 && <span style={{ color: 'var(--red)' }}>{bad} act</span>} {warn > 0 && <span style={{ color: 'var(--amb)' }}>{warn} watch</span>}
                          {!bad && !warn && '—'}
                        </td>
                        <td style={{ textAlign: 'left', color: 'var(--mut)' }}>{a.at.slice(0, 10)}</td>
                        <td style={{ textAlign: 'right' }}>
                          {canDelete && (
                            <button
                              type="button"
                              className="btn gh"
                              style={{ fontSize: 11 }}
                              onClick={() => { if (window.confirm(`Delete the read for ${a.name || 'this company'}?`)) deleteAnalysis.mutate(a.id); }}
                            >
                              Delete
                            </button>
                          )}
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

type DgTarget = { id?: string; companyId?: string; demo?: boolean };

type AnalyticsTab = 'diag' | 'customers' | 'reads';
const SUBTITLE: Record<AnalyticsTab, string> = {
  diag: 'Where each customer’s funding gap is, and what to sell into it', customers: 'Each customer, read the way a lender would', reads: 'Credit report reader',
};

export const Analytics: FC = () => {
  const analysesQ = useCreditAnalyses();
  // Links from elsewhere open a tab, a saved diagnostic or a customer's new one.
  const [params] = useSearchParams();
  const [tab, setTab] = useState<AnalyticsTab>(() => (['customers', 'reads'] as const).find((t) => t === params.get('tab')) ?? 'diag');
  const [dg, setDg] = useState<DgTarget | null>(() => {
    const [id, companyId] = [params.get('diagnostic'), params.get('customer')];
    return id ? { id } : companyId ? { companyId } : null;
  });
  const [dgDirty, setDgDirty] = useState(false);
  const reads = (analysesQ.data ?? []).filter((a) => !isDiag(a)).length;

  const switchTab = (next: AnalyticsTab) => {
    if (next === tab) return;
    if (tab === 'diag' && dg && dgDirty && !window.confirm('Leave without saving your diagnostic changes?')) {
      return;
    }
    if (tab === 'diag' && dgDirty) {
      setDg(null);
      setDgDirty(false);
    }
    setTab(next);
  };

  const openDiagForCustomer = (companyId: string) => {
    const existing = (analysesQ.data ?? []).filter(isDiag).find((a) => a.companyId === companyId);
    setDg(existing ? { id: existing.id } : { companyId });
    setDgDirty(false);
    setTab('diag');
  };

  return (
    <>
      <div className="top">
        <div><h1>Analytics</h1><div className="subT">{SUBTITLE[tab]}</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <div className="tabs">
            <button type="button" className={`tab${tab === 'diag' ? ' on' : ''}`} onClick={() => switchTab('diag')}>Financing diagnostic</button>
            <button type="button" className={`tab${tab === 'customers' ? ' on' : ''}`} onClick={() => switchTab('customers')}>Customers</button>
            <button type="button" className={`tab${tab === 'reads' ? ' on' : ''}`} onClick={() => switchTab('reads')}>Credit report reads{reads ? ` (${reads})` : ''}</button>
          </div>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        {tab === 'customers' ? <CustomerPicker /> : tab === 'reads' ? <CreditReads onOpenDiagForCustomer={openDiagForCustomer} />
          : dg && analysesQ.data ? (
            <DiagnosticEditor
              key={JSON.stringify(dg)}
              {...dg}
              onBack={() => { setDg(null); setDgDirty(false); }}
              onDirtyChange={setDgDirty}
            />
          ) : <DiagnosticBoard onOpen={setDg} />}
      </div>
    </>
  );
};

export default Analytics;
