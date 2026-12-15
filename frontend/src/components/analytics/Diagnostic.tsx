import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { Panel } from '../shared/Panel';
import { fmtD } from '../../types/pipeline';
import { showToast } from '../shared/Toast';
import { errorMessage } from '../../lib/api';
import {
  BLANK, DEMO, DG_FIELDS, analyse, cr, days, has, isDiag, pct, summarise,
  type DgFigures, type DgNumField, type DiagData, type Diagnosis, type StoredDiag,
} from '../../lib/diagnostic';
import { extractFigures, readStatements, UNITS, type ReadResult, type Unit } from '../../lib/statementReader';
import { useApplications, useCompanies, useCreditAnalyses, useDeals, type ApiCreditAnalysis } from '../../lib/queries';
import { useDeleteCreditAnalysis, useSaveCreditAnalysis, useUpdateCreditAnalysis } from '../../lib/mutations';
import { useAuth } from '../../context/AuthContext';
import type { Computed, ParsedReport } from '../../types/creditAnalysis';

export const DiagnosticBoard: FC<{ onOpen: (t: { id?: string; companyId?: string; demo?: boolean }) => void }> = ({ onOpen }) => {
  const navigate = useNavigate();
  const analysesQ = useCreditAnalyses();
  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const [pick, setPick] = useState('');

  const rows = useMemo(() => (analysesQ.data ?? []).filter(isDiag).map((a) => ({ a, s: summarise(a.parsedData.f) }))
    .filter((r): r is { a: StoredDiag; s: NonNullable<ReturnType<typeof summarise>> } => !!r.s)
    .sort((x, y) => (y.s.wedge - x.s.wedge) || (y.s.gap - x.s.gap)), [analysesQ.data]);
  const workable = useMemo(() => {
    const ids = new Set((dealsQ.data ?? []).filter((d) => isAdmin || d.assignedToId === currentUser?.id).map((d) => d.companyId));
    return (companiesQ.data ?? []).filter((c) => ids.has(c.id)).sort((a, b) => a.name.localeCompare(b.name));
  }, [dealsQ.data, companiesQ.data, isAdmin, currentUser?.id]);

  const totalGap = rows.reduce((s, r) => s + Math.max(0, r.s.gap), 0);
  const totalWedge = rows.reduce((s, r) => s + Math.max(0, r.s.wedge), 0);
  const totalRelease = rows.reduce((s, r) => s + Math.max(0, r.s.release), 0);
  const topRow = rows[0];

  const isLoading = analysesQ.isPending || companiesQ.isPending || dealsQ.isPending;
  const failedQuery = analysesQ.isError ? analysesQ : companiesQ.isError ? companiesQ : dealsQ.isError ? dealsQ : null;
  const retryAll = () => {
    if (analysesQ.isError) void analysesQ.refetch();
    if (companiesQ.isError) void companiesQ.refetch();
    if (dealsQ.isError) void dealsQ.refetch();
  };

  return (
    <>
      <Panel>
        <div style={{ padding: 18 }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 3 }}>Run a financing diagnostic</div>
          <div style={{ fontSize: 12, color: 'var(--mut)', marginBottom: 12, lineHeight: 1.7, maxWidth: 680 }}>
            Two years of audited financials in — the working capital the business actually needs, what a bank will
            lend against it (Tandon Method II), the gap between the two, and what to sell into it. Upload the
            statements (PDF, Excel or Word) or type the figures.
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select
              id="dg-board-customer"
              name="customerId"
              className="dgCustSel"
              value={pick}
              onChange={(e) => setPick(e.target.value)}
              disabled={companiesQ.isPending || companiesQ.isError || dealsQ.isError}
              style={{ fontSize: 12 }}
              aria-label="Customer"
            >
              <option value="">
                {companiesQ.isPending || dealsQ.isPending ? 'Loading customers…' : 'Choose a customer…'}
              </option>
              {workable.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button
              type="button"
              className="btn pri"
              disabled={!pick}
              onClick={() => { const existing = rows.find((r) => r.a.companyId === pick); onOpen(existing ? { id: existing.a.id } : { companyId: pick }); }}
            >
              {rows.some((r) => r.a.companyId === pick) ? 'Open their diagnostic' : 'Start'}
            </button>
            <button type="button" className="btn gh" onClick={() => onOpen({ demo: true })}>See it with example figures</button>
          </div>
        </div>
      </Panel>

      {failedQuery && (
        <Panel>
          <div className="dgStateRow" role="alert">
            <span className="dgStateErr">Couldn’t load diagnostics data: {errorMessage(failedQuery.error)}</span>
            <button type="button" className="btn" onClick={retryAll}>Retry</button>
          </div>
        </Panel>
      )}
      {isLoading && !failedQuery ? (
        <div className="skel" style={{ height: 180 }} />
      ) : rows.length > 0 ? (
        <>
          <div className="dgStats" style={{ marginBottom: 12 }}>
            <div className="dgStat">
              <div className="k">Unfunded gap</div>
              <div className="v mono" style={{ color: 'var(--red)' }}>{cr(totalGap, 0)}</div>
              <div className="s">across {rows.length} diagnosed customer{rows.length === 1 ? '' : 's'}</div>
            </div>
            <div className="dgStat">
              <div className="k">Our wedge</div>
              <div className="v mono" style={{ color: 'var(--gold)' }}>{cr(totalWedge, 0)}</div>
              <div className="s">beyond what a bank will lend</div>
            </div>
            <div className="dgStat">
              <div className="k">Cash in their cycles</div>
              <div className="v mono" style={{ color: 'var(--teal)' }}>{cr(totalRelease, 0)}</div>
              <div className="s">released by the levers, once</div>
            </div>
            {topRow && topRow.s.wedge > 0.5 ? (
              <div className="dgStat">
                <div className="k">Biggest wedge</div>
                <div className="v dgTopCust">
                  <button
                    type="button"
                    className="lnk dgTopCustBtn"
                    onClick={() => onOpen({ id: topRow.a.id })}
                  >
                    {topRow.a.name}
                  </button>
                </div>
                <div className="s">{cr(topRow.s.wedge)}</div>
              </div>
            ) : (
              <div className="dgStat">
                <div className="k">Biggest wedge</div>
                <div className="v mono">—</div>
                <div className="s">none above ₹0.5 Cr</div>
              </div>
            )}
          </div>

          <Panel
            className="anlPanelOverflow"
            title={<>Where the money is <span style={{ fontWeight: 400, color: 'var(--dim)', fontSize: 12 }}>
            {rows.length} customer{rows.length === 1 ? '' : 's'} · {cr(totalGap, 0)} of funding gap</span></>}
          >
            <div className="anlTableWrap" style={{ padding: '0 16px 16px' }}>
              <table className="anlT" style={{ minWidth: 780 }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left' }}>Customer</th>
                    <th title="Working capital needed on forward revenue, less limits held">Funding gap</th>
                    <th title="The part a bank won't lend under Tandon Method II — has to be structured">Beyond bank lending</th>
                    <th>Cycle</th>
                    <th>Blended cost</th>
                    <th title="Cash the three cycle levers would release">Cash in the cycle</th>
                    <th style={{ textAlign: 'left' }}>Lead with</th>
                    <th style={{ textAlign: 'left' }}>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ a, s }) => (
                    <tr key={a.id} className="clkRow" style={{ cursor: 'pointer' }} onClick={() => onOpen({ id: a.id })}>
                      <td style={{ textAlign: 'left', fontWeight: 600 }}>
                        <button
                          type="button"
                          className="lnk"
                          style={{ fontWeight: 600 }}
                          onClick={(e) => { e.stopPropagation(); onOpen({ id: a.id }); }}
                        >
                          {a.name}
                        </button>
                        {a.companyId && (
                          <button type="button" className="lnk" style={{ marginLeft: 8, fontSize: 11, fontWeight: 400 }}
                            onClick={(e) => { e.stopPropagation(); navigate(`/customers/${a.companyId}`); }}>customer ›</button>
                        )}
                      </td>
                      <td className="mono" style={{ color: s.gap > 0 ? 'var(--red)' : 'var(--grn)' }}>{s.gap > 0 ? cr(s.gap) : 'covered'}</td>
                      <td className="mono" style={{ fontWeight: 600, color: s.wedge > 0.5 ? 'var(--gold)' : 'var(--dim)' }}>{s.wedge > 0.5 ? cr(s.wedge) : '—'}</td>
                      <td className="mono">{days(s.ccc)}</td>
                      <td className="mono" style={{ color: s.cof !== null && s.cof > 13 ? 'var(--red)' : undefined }}>{pct(s.cof)}</td>
                      <td className="mono">{cr(s.release)}</td>
                      <td style={{ textAlign: 'left', maxWidth: 260, whiteSpace: 'normal' }}>
                        {s.top ? <><span className={`dgDot s${s.top.sev}`} />{s.top.head}</> : '—'}
                        {s.nSig > 1 && <span style={{ color: 'var(--dim)' }}> +{s.nSig - 1}</span>}
                      </td>
                      <td style={{ textAlign: 'left', color: 'var(--mut)' }}>{fmtD(a.updatedAt || a.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : !failedQuery && (
        <div className="empty">No diagnostics yet. Pick a customer above — or see one with example figures first.</div>
      )}
    </>
  );
};

export const DiagnosticEditor: FC<{
  id?: string;
  companyId?: string;
  demo?: boolean;
  onBack: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}> = ({ id, companyId, demo, onBack, onDirtyChange }) => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const analysesQ = useCreditAnalyses();
  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const create = useSaveCreditAnalysis();
  const update = useUpdateCreditAnalysis();
  const remove = useDeleteCreditAnalysis();

  const initialSaved = id ? (analysesQ.data ?? []).filter(isDiag).find((a) => a.id === id) : undefined;
  const [recId, setRecId] = useState(initialSaved?.id);
  const [savedAt, setSavedAt] = useState<string | null>(initialSaved?.updatedAt ?? initialSaved?.createdAt ?? null);
  const activeId = recId ?? id;
  const saved = activeId ? (analysesQ.data ?? []).filter(isDiag).find((a) => a.id === activeId) : undefined;

  const [cid, setCid] = useState(initialSaved?.companyId ?? companyId ?? '');
  const [f, setF] = useState<DgFigures>(initialSaved ? { ...BLANK, ...initialSaved.parsedData.f } : demo ? DEMO : BLANK);
  const [isDemo, setIsDemo] = useState(!!demo && !initialSaved);
  const [dirty, setDirty] = useState(false);
  const [src, setSrc] = useState<DiagData['src']>(initialSaved?.parsedData.src);
  const [reading, setReading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [readErr, setReadErr] = useState('');
  const [read, setRead] = useState<{ lines: string[]; result: ReadResult; name: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => () => {
    onDirtyChange?.(false);
  }, [onDirtyChange]);

  const r: Diagnosis | null = useMemo(() => analyse(f), [f]);
  const canEdit = !saved || isAdmin || saved.createdById === currentUser?.id;
  const workableDeals = (dealsQ.data ?? []).filter((d) => isAdmin || d.assignedToId === currentUser?.id);
  const companies = (companiesQ.data ?? []).filter((c) => workableDeals.some((d) => d.companyId === c.id) || c.id === cid)
    .sort((a, b) => a.name.localeCompare(b.name));
  const company = companiesQ.data?.find((c) => c.id === cid);
  const bookSanc = (appsQ.data ?? [])
    .filter((a) => a.companyId === cid && a.sanctionedAmount != null && Number(a.sanctionedAmount) > 0)
    .reduce((s, a) => s + Number(a.sanctionedAmount), 0);
  const priorRead = (analysesQ.data ?? []).filter((a) => a.companyId === cid && !isDiag(a))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] as ApiCreditAnalysis<ParsedReport, Computed> | undefined;

  const set = (k: keyof DgFigures, v: string | boolean) => {
    setF((p) => ({ ...p, [k]: v }));
    setDirty(true);
  };

  const clearDemo = () => {
    setF(BLANK);
    setIsDemo(false);
    setDirty(false);
    setSrc(undefined);
    setRead(null);
    setReadErr('');
  };

  const loadExample = () => {
    if (!canEdit) return;
    if (dirty && !window.confirm('Replace your entries with example figures?')) return;
    setF(DEMO);
    setIsDemo(true);
    setDirty(false);
    setSrc(undefined);
    setRead(null);
    setReadErr('');
  };

  const clearAll = () => {
    if (!canEdit) return;
    if (dirty && !window.confirm('Clear all entered figures?')) return;
    setF(BLANK);
    setIsDemo(false);
    setDirty(!!activeId);
    setSrc(undefined);
    setRead(null);
    setReadErr('');
  };

  const handleCustomerChange = (nextCid: string) => {
    if (nextCid === cid) return;
    const existing = nextCid ? (analysesQ.data ?? []).filter(isDiag).find((a) => a.companyId === nextCid) : undefined;
    if (isDemo) {
      setCid(nextCid);
      setIsDemo(false);
      setRead(null);
      setReadErr('');
      if (existing) {
        setRecId(existing.id);
        setSavedAt(existing.updatedAt || existing.createdAt || null);
        setF({ ...BLANK, ...existing.parsedData.f });
        setSrc(existing.parsedData.src);
        setDirty(false);
      } else {
        setRecId(undefined);
        setSavedAt(null);
        setF(BLANK);
        setSrc(undefined);
        setDirty(false);
      }
      return;
    }
    if (!recId && existing && (!dirty || window.confirm(`Open the existing diagnostic for ${existing.name}? Unsaved entries will be replaced.`))) {
      setCid(nextCid);
      setRecId(existing.id);
      setSavedAt(existing.updatedAt || existing.createdAt || null);
      setF({ ...BLANK, ...existing.parsedData.f });
      setSrc(existing.parsedData.src);
      setDirty(false);
      return;
    }
    setCid(nextCid);
    setDirty(true);
  };

  const apply = (res: ReadResult) => {
    setF((p) => ({
      ...(isDemo ? BLANK : p),
      ...Object.fromEntries(UNIT_FIELDS.map((k) => [k, ''])),
      ...res.vals,
    }));
    setDirty(true);
    setIsDemo(false);
  };

  const onFile = async (file: File | undefined) => {
    if (!file || !canEdit || reading) return;
    setReadErr('');
    setReading(true);
    try {
      const out = await readStatements(file);
      if (out.result.meta.found.length < 3) {
        throw new Error('Couldn’t find the statement line items in that file — is it the Balance Sheet and P&L? Enter the figures by hand.');
      }
      setRead({ ...out, name: file.name });
      apply(out.result);
      setSrc({ kind: 'file', name: file.name, at: new Date().toISOString().slice(0, 10) });
    } catch (e) {
      setReadErr(e instanceof Error ? e.message : 'Could not read that file.');
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const reunit = (u: Unit) => {
    if (!read || !canEdit || reading) return;
    const res = extractFigures(read.lines, u);
    setRead({ ...read, result: res });
    apply(res);
  };

  const fillFromRead = () => {
    if (!canEdit) return;
    const d = priorRead?.parsedData;
    if (!d) return;
    const map: [DgNumField, number | undefined][] = [
      ['rev', d.revenue], ['ebitda', d.ebitda], ['finCost', d.financeCost], ['ar', d.receivables],
      ['inv', d.inventory], ['ap', d.payables], ['stDebt', d.stDebt], ['ltDebt', d.ltDebt],
      ['netWorth', d.netWorth], ['cash', d.cash],
    ];
    const got = map.filter(([, v]) => typeof v === 'number' && isFinite(v));
    setF((p) => ({
      ...(isDemo ? BLANK : p),
      ...Object.fromEntries(got.map(([k, v]) => [k, String(Math.round((v as number) * 100) / 100)])),
    }));
    setDirty(true);
    setIsDemo(false);
    setSrc({ kind: 'read', name: priorRead.name, at: priorRead.createdAt.slice(0, 10) });
    showToast(`Filled ${got.length} figures from the credit report read — add the prior year, COGS and fixed assets`);
  };

  const save = () => {
    if (isDemo) return showToast('These are example figures — clear them or enter the customer’s figures first');
    if (!company) return showToast('Choose which customer this diagnostic is for');
    if (!r) return showToast('Enter revenue first — there is nothing to save yet');
    const deal = workableDeals.filter((d) => d.companyId === company.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
      ?? (saved?.dealId ? { id: saved.dealId } : undefined);
    if (!deal) return showToast('You don’t hold a deal on this customer');
    const other = !activeId ? (analysesQ.data ?? []).filter(isDiag).find((a) => a.companyId === company.id) : undefined;
    if (other && !window.confirm(`Replace the saved diagnostic for ${company.name} with these figures?`)) return;
    const body = {
      name: company.name,
      dealId: deal.id,
      parsedData: { kind: 'diag', f, src: src ?? { kind: 'manual' } } satisfies DiagData,
      computed: summarise(f),
      insights: r.sig,
      badCount: r.sig.filter((s) => s.sev === 3).length,
      warnCount: r.sig.filter((s) => s.sev === 2).length,
    };
    const done = {
      onSuccess: (a: ApiCreditAnalysis) => {
        setRecId(a.id);
        setSavedAt(a.updatedAt || a.createdAt || null);
        setDirty(false);
        showToast(`Diagnostic saved for ${company.name}`);
      },
    };
    const target = activeId ?? other?.id;
    if (target) update.mutate({ id: target, a: body }, done);
    else create.mutate(body, done);
  };

  const copySummary = async () => {
    if (!r) return;
    const text = [
      `Financing diagnostic — ${company?.name ?? 'example'}`,
      `Working capital needed (forward): ${cr(r.wcFwd)} · bank will lend (MPBF): ${cr(r.mpbf)} · sanctioned: ${cr(r.sanctioned)}`,
      `Funding gap: ${cr(r.gapFwd)}${r.wedge > 0.5 ? ` · beyond bank lending: ${cr(r.wedge)}` : ''}`,
      `Cycle: ${days(r.dso)} receivables + ${days(r.dio)} stock − ${days(r.dpo)} payables = ${days(r.ccc)}`,
      '',
      ...r.sig.map((s) => `• ${s.head} — ${s.body} (${s.prod.join(', ')})`),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      showToast('Summary copied');
    } catch {
      showToast('Copy failed');
    }
  };

  const copyOpener = async () => {
    if (!r) return;
    const lines: string[] = [];
    if (r.cof !== null && r.cof > 12) {
      lines.push(
        `You are paying ${pct(r.cof)} blended. A structure secured on your buyers rather than your balance sheet prices well below that, and on ${cr(r.avgDebt)} of debt every 250 basis points is ${cr((r.avgDebt * 2.5) / 100)} a year.`,
      );
    }
    if (r.gapFwd > 0) {
      lines.push(
        `Your cycle is ${days(r.ccc)}. On ${cr(r.fwdRev, 0)} that needs ${cr(r.wcFwd)} of working capital and you are carrying ${cr(r.sanctioned)}. The gap is ${cr(r.gapFwd)}${r.growthSinceAudit !== null && r.growthSinceAudit > 10 ? ', and it opened because your limits were set on last year’s numbers' : ''}.`,
      );
    }
    if (r.wedge > 0.5) {
      lines.push(
        `A bank will stop at ${cr(r.mpbf)}, because that is what the formula allows. The ${cr(r.wedge)} above it is not a credit problem, it is a structuring problem, and that is the part we do.`,
      );
    }
    lines.push(
      `Before any of that, ${cr(r.totalRelease)} is sitting in your own cycle. Tighten collections, extend payables, turn stock faster. We would rather fix that first and finance what is left.`,
    );
    try {
      await navigator.clipboard.writeText(lines.join('\n\n'));
      showToast('Opener copied');
    } catch {
      showToast('Copy failed');
    }
  };

  const busy = create.isPending || update.isPending || remove.isPending;
  const stamp = (saved?.updatedAt || saved?.createdAt || savedAt || '').slice(0, 10);
  const state = isDemo
    ? 'Example figures'
    : dirty
      ? (activeId ? 'Unsaved changes' : 'Not saved yet')
      : activeId
        ? (stamp ? `Saved ${stamp}` : 'Saved')
        : 'Not saved yet';
  const canSave = canEdit && !busy && !isDemo && !!company && !!r;
  const saveTitle = isDemo
    ? 'Example figures cannot be saved — clear them or choose a customer first'
    : !company
      ? 'Choose a customer before saving'
      : !r
        ? 'Enter revenue to calculate and save'
        : undefined;
  const depErr = companiesQ.isError || dealsQ.isError || appsQ.isError;

  return (
    <>
      <div className="dgTop">
        <button type="button" className="btn gh" onClick={() => { if (!dirty || window.confirm('Leave without saving?')) onBack(); }}>‹ All diagnostics</button>
        <select
          id="dg-editor-customer"
          name="customerId"
          className="dgCustSel"
          value={cid}
          disabled={!!activeId}
          onChange={(e) => handleCustomerChange(e.target.value)}
          style={{ fontSize: 13, fontWeight: 600 }}
          aria-label="Customer"
        >
          <option value="">Choose the customer…</option>
          {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {company && <button type="button" className="lnk" style={{ fontSize: 12 }} onClick={() => navigate(`/customers/${company.id}`)}>open customer ›</button>}
        <span style={{ fontSize: 12, color: dirty || isDemo ? 'var(--amber)' : 'var(--dim)' }}>{state}</span>
        <span className="dgTopActs">
          {priorRead && canEdit && (
            <button type="button" className="btn gh" onClick={fillFromRead}>Fill from credit read</button>
          )}
          {!isDemo && canEdit && (
            <button type="button" className="btn gh" onClick={loadExample}>Load example</button>
          )}
          {canEdit && (
            <button type="button" className="btn gh" onClick={clearAll}>Clear</button>
          )}
          {r && <button type="button" className="btn gh" onClick={copySummary}>Copy summary</button>}
          {activeId && canEdit && (
            <button
              type="button"
              className="btn gh"
              style={{ color: 'var(--red)' }}
              disabled={busy}
              onClick={() => { if (window.confirm('Delete this diagnostic?')) remove.mutate(activeId, { onSuccess: onBack }); }}
            >
              Delete
            </button>
          )}
          {canEdit && (
            <button type="button" className="btn pri" disabled={!canSave} title={saveTitle} onClick={save}>
              {create.isPending || update.isPending ? 'Saving…' : 'Save'}
            </button>
          )}
        </span>
      </div>

      {depErr && (
        <div className="dgErr dgStateRow" role="alert">
          <span>
            Some reference data failed to load:{' '}
            {errorMessage(companiesQ.error || dealsQ.error || appsQ.error)}
          </span>
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (companiesQ.isError) void companiesQ.refetch();
              if (dealsQ.isError) void dealsQ.refetch();
              if (appsQ.isError) void appsQ.refetch();
            }}
          >
            Retry
          </button>
        </div>
      )}

      {isDemo && (
        <div className="dgBanner">
          <span>Example figures loaded — choose a customer or clear them before saving real numbers.</span>
          <button type="button" className="lnk" onClick={clearDemo}>Clear example figures</button>
        </div>
      )}

      <div className="dgWrap">
        <div className="dgIn">
          <input
            id="dg-file-input"
            name="statementFile"
            ref={fileRef}
            type="file"
            accept=".pdf,.xlsx,.xlsm,.docx,.txt,.csv"
            style={{ display: 'none' }}
            onChange={(e) => onFile(e.target.files?.[0])}
          />
          <div
            className={`dgDrop${reading ? ' busy' : ''}${dragOver ? ' over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              if (canEdit && !reading) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              if (!canEdit || reading) return;
              onFile(e.dataTransfer.files?.[0]);
            }}
          >
            <button
              type="button"
              className="dgDropBtn"
              disabled={reading || !canEdit}
              onClick={() => canEdit && !reading && fileRef.current?.click()}
            >
              <b>{reading ? 'Reading the statements…' : 'Upload the audited financials'}</b>
              <span>PDF, Excel or Word — Balance Sheet and P&amp;L, both years. Every figure lands below to check. Scanned PDFs can’t be read; type those in.</span>
            </button>
          </div>
          {readErr && <div className="dgErr" role="alert">{readErr}</div>}
          {read && (
            <div className="dgMeta">
              <div style={{ fontWeight: 600, fontSize: 13 }}>{read.name} — found {read.result.meta.found.length} figures</div>
              <div className="dgMut" style={{ marginTop: 4 }}>
                Read as{' '}
                <select
                  id="dg-statement-unit"
                  name="unit"
                  value={read.result.meta.unit}
                  disabled={!canEdit || reading}
                  onChange={(e) => reunit(e.target.value as Unit)}
                  style={{ fontSize: 12 }}
                  aria-label="Units"
                >
                  {UNITS.map((u) => <option key={u} value={u}>{u === 'rupees' ? 'rupees' : `₹ ${u}s`}</option>)}
                </select>
                {read.result.meta.unitsAssumed && <span style={{ color: 'var(--amber)' }}> — the statement didn’t say; check this</span>}
              </div>
              {read.result.meta.missing.length > 0 && (
                <div style={{ color: 'var(--gold)', fontSize: 11, marginTop: 4 }}>
                  Not found, fill by hand: {read.result.meta.missing.join(', ')}.
                </div>
              )}
              <div className="dgMut" style={{ marginTop: 5 }}>
                Check the four that move the answer most: revenue, receivables, inventory and short-term debt.
              </div>
            </div>
          )}
          {!read && priorRead && canEdit && (
            <div className="dgMeta">
              <div style={{ fontWeight: 600, fontSize: 13 }}>Credit report read on file ({priorRead.createdAt.slice(0, 10)})</div>
              <div className="dgMut" style={{ marginTop: 3 }}>
                Fills revenue, EBITDA, working capital and debt figures —{' '}
                <button type="button" className="lnk" onClick={fillFromRead}>fill from credit read</button>
              </div>
            </div>
          )}
          {src && !read && (
            <div className="dgMut" style={{ margin: '0 0 8px' }}>
              Figures from {src.kind === 'file' ? src.name : src.kind === 'read' ? `the credit report read (${src.at})` : 'manual entry'}.
            </div>
          )}

          <div className="dgNote">
            All figures in <b>₹ crore</b>. Prior year is optional and drives the trend signals. Blank COGS is taken as 72% of revenue.
          </div>

          <fieldset disabled={!canEdit} style={{ border: 'none', padding: 0, margin: 0 }}>
            {DG_FIELDS.map((g) => (
              <div key={g.title} className="dgGroup">
                <div className="dgGT">{g.title}</div>
                <div className="dgGrid">
                  {g.fields.map(([k, label, eg]) => (
                    <label
                      key={k}
                      htmlFor={`dg-f-${k}`}
                      className={`dgF${['netWorth', 'sanctioned', 'gstMonthly'].includes(k) ? ' wide' : ''}`}
                    >
                      <span>{label}</span>
                      <input
                        id={`dg-f-${k}`}
                        name={k}
                        value={f[k]}
                        inputMode="decimal"
                        placeholder={`e.g. ${eg}`}
                        onChange={(e) => set(k, e.target.value)}
                      />
                    </label>
                  ))}
                  {g.title.startsWith('What the books') && bookSanc > 0 && (
                    <div className="dgHint wide">
                      Your book shows {cr(bookSanc)} sanctioned on this customer’s lender files —{' '}
                      <button type="button" className="lnk" onClick={() => set('sanctioned', String(Math.round(bookSanc * 100) / 100))}>use it</button> if those are the working capital limits.
                    </div>
                  )}
                  {g.title === 'Fixed assets' && (
                    <div className="wide" style={{ marginBottom: 9 }}>
                      <span className="dgMut" style={{ display: 'block', marginBottom: 5 }}>New charge registered against the capex?</span>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`dgTog${f.newCharge === 'no' ? ' on' : ''}`}
                          aria-pressed={f.newCharge === 'no'}
                          onClick={() => set('newCharge', 'no')}
                        >
                          No charge filed
                        </button>
                        <button
                          type="button"
                          className={`dgTog${f.newCharge === 'yes' ? ' on' : ''}`}
                          aria-pressed={f.newCharge === 'yes'}
                          onClick={() => set('newCharge', 'yes')}
                        >
                          Charge filed
                        </button>
                      </div>
                    </div>
                  )}
                  {g.title.startsWith('What the books') && (
                    <div className="wide" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 2 }}>
                      <button
                        type="button"
                        className={`dgTog${f.imports ? ' on' : ''}`}
                        aria-pressed={f.imports}
                        onClick={() => set('imports', !f.imports)}
                      >
                        Imports
                      </button>
                      <button
                        type="button"
                        className={`dgTog${f.exports ? ' on' : ''}`}
                        aria-pressed={f.exports}
                        onClick={() => set('exports', !f.exports)}
                      >
                        Exports
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </fieldset>
        </div>

        <div className="dgOut">
          {!r ? (
            <div className="empty" style={{ padding: 30 }}>Enter revenue to begin. Everything else refines the answer.</div>
          ) : (
            <DiagnosisView
              r={r}
              sanctionedAssumed={!f.sanctioned.trim()}
              cogsAssumed={!has(f.cogs)}
              priorRead={priorRead}
              onCopyOpener={copyOpener}
            />
          )}
        </div>
      </div>
    </>
  );
};

const UNIT_FIELDS: DgNumField[] = ['rev', 'revPrior', 'cogs', 'cogsPrior', 'ebitda', 'finCost', 'ar', 'arPrior', 'inv', 'invPrior', 'ap', 'apPrior',
  'stDebt', 'ltDebt', 'stDebtPrior', 'ltDebtPrior', 'netWorth', 'cash', 'cwip'];

const StatTile: FC<{ k: string; v: string; sub?: string; alert?: boolean }> = ({ k, v, sub, alert }) => (
  <div className={`dgStat${alert ? ' alert' : ''}`}>
    <div className="k">{k}</div>
    <div className="v mono">{v}</div>
    {sub ? <div className="s">{sub}</div> : null}
  </div>
);

const GapBar: FC<{ label: string; note: string; value: number; scale: number; color: string }> = ({
  label, note, value, scale, color,
}) => {
  const widthPct = Math.max(0, Math.min(100, (value / scale) * 100));
  return (
    <div className="dgBar">
      <div className="h">
        <span>{label}</span>
        <b className="mono" style={{ color }}>{cr(value)}</b>
      </div>
      <div className="t">
        <i style={{ width: `${widthPct}%`, background: color }} />
      </div>
      <div className="n">{note}</div>
    </div>
  );
};

const DiagnosisView: FC<{
  r: Diagnosis;
  sanctionedAssumed: boolean;
  cogsAssumed: boolean;
  priorRead?: ApiCreditAnalysis<ParsedReport, Computed>;
  onCopyOpener: () => void;
}> = ({ r, sanctionedAssumed, cogsAssumed, priorRead, onCopyOpener }) => {
  const scale = Math.max(r.wcFwd, r.mpbf, r.sanctioned, 1);
  const readMpbf = priorRead?.computed?.mpbf2;

  return (
    <>
      <div className="dgSec"><span className="mono">01</span><b>The cycle</b><i /></div>
      <div className="dgStats">
        <StatTile k="Receivable days" v={days(r.dso)} sub={r.dsoP !== null ? `was ${days(r.dsoP)}` : undefined} />
        <StatTile k="Inventory days" v={days(r.dio)} sub={r.dioP !== null ? `was ${days(r.dioP)}` : undefined} />
        <StatTile k="Payable days" v={days(r.dpo)} sub={r.dpoP !== null ? `was ${days(r.dpoP)}` : undefined} />
        <StatTile k="Cash cycle" v={days(r.ccc)} sub="days of revenue tied up" alert={r.ccc > 110} />
      </div>
      <div className="dgStats" style={{ marginTop: 8 }}>
        <StatTile
          k="Cost of funds"
          v={r.cof !== null ? pct(r.cof) : '—'}
          sub="blended, on average debt"
          alert={r.cof !== null && r.cof > 13}
        />
        <StatTile
          k="Interest cover"
          v={r.coverage !== null ? `${r.coverage.toFixed(1)}x` : '—'}
          alert={r.coverage !== null && r.coverage < 2}
        />
        <StatTile
          k="Leverage"
          v={r.leverage !== null ? `${r.leverage.toFixed(1)}x` : '—'}
          sub="debt to net worth"
          alert={r.leverage !== null && r.leverage > 3}
        />
        <StatTile
          k="Current ratio"
          v={r.currentRatio !== null ? r.currentRatio.toFixed(2) : '—'}
          alert={r.currentRatio !== null && r.currentRatio < 1.1}
        />
      </div>
      {cogsAssumed && (
        <div className="dgMut" style={{ marginTop: 6, color: 'var(--amb)' }}>
          COGS not entered — 72% of revenue is assumed for inventory and payable days. Enter it for a real read.
        </div>
      )}

      <div className="dgSec"><span className="mono">02</span><b>The gap</b><i /></div>
      <div className="panel" style={{ padding: '16px 16px 12px' }}>
        <GapBar
          label="Working capital required"
          note={r.gstAnnual ? `on ${cr(r.fwdRev, 0)} GST run-rate` : `on ${cr(r.fwdRev, 0)} forward revenue`}
          value={r.wcFwd}
          scale={scale}
          color="var(--text)"
        />
        <GapBar
          label="What a bank will lend"
          note={
            'Tandon Method II ceiling — 75% of receivables, inventory and cash, less trade payables'
            + (priorRead && typeof readMpbf === 'number'
              ? ` · the credit read of ${priorRead.createdAt.slice(0, 10)} puts it at ${cr(readMpbf)} on full current assets`
              : '')
          }
          value={r.mpbf}
          scale={scale}
          color="var(--teal)"
        />
        <GapBar
          label="Sanctioned today"
          note={sanctionedAssumed ? 'assumed equal to short-term debt' : 'entered working capital limits'}
          value={r.sanctioned}
          scale={scale}
          color="var(--dim)"
        />

        <div className="dgGap">
          <div>
            <div className="k">Total gap</div>
            <div className="v mono" style={{ color: r.gapFwd > 0 ? 'var(--red)' : 'var(--grn)' }}>
              {cr(Math.abs(r.gapFwd))}
            </div>
            <div className="s">{r.gapFwd > 0 ? 'unfunded requirement' : 'headroom against the cycle'}</div>
          </div>
          <div>
            <div className="k">Bank headroom</div>
            <div className="v mono" style={{ color: r.bankHeadroom > 0 ? 'var(--grn)' : 'var(--dim)' }}>
              {cr(Math.max(0, r.bankHeadroom))}
            </div>
            <div className="s">a bank can still sanction this much</div>
          </div>
          <div className="wedge">
            <div className="k">Our wedge</div>
            <div className="v mono">{cr(r.wedge)}</div>
            <div className="s">needs structure, not a sanction</div>
          </div>
        </div>
      </div>

      <div className="dgSec">
        <span className="mono">03</span>
        <b>What the numbers say · {r.sig.length} finding{r.sig.length === 1 ? '' : 's'}</b>
        <i />
      </div>
      {r.sig.length ? (
        r.sig.map((s) => (
          <div key={s.id} className={`dgSig s${s.sev}`}>
            <div className="h">{s.head}</div>
            <div className="b">{s.body}</div>
            <div className="p">
              {s.prod.map((p) => <span key={p}>{p}</span>)}
            </div>
          </div>
        ))
      ) : (
        <div className="panel dgMut" style={{ padding: 14 }}>
          Nothing flagged. Either the business is comfortably funded or the inputs are too thin to read. Add prior-year figures and sanctioned limits.
        </div>
      )}

      <div className="dgSec"><span className="mono">04</span><b>Levers you can name in the room</b><i /></div>
      <div className="panel" style={{ padding: '4px 16px 14px' }}>
        {r.levers.map((l) => (
          <div key={l.label} className="dgLev">
            <div>
              <b>{l.label}</b>
              <div className="mono dgMut">{l.from} → {l.to}</div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <div className="mono amt">{cr(l.amt)}</div>
              <div className="dgMut">{l.annual ? 'saved every year' : 'cash released, once'}</div>
            </div>
          </div>
        ))}
        <div className="dgLev tot">
          <b>Cash released without borrowing a rupee</b>
          <div className="mono amt" style={{ color: 'var(--gold)', fontSize: 17 }}>{cr(r.totalRelease)}</div>
        </div>
      </div>

      <div className="dgSec"><span className="mono">05</span><b>How to open the meeting</b><i /></div>
      <div className="dgOpen">
        {r.cof !== null && r.cof > 12 && (
          <p>
            You are paying <b>{pct(r.cof)}</b> blended. A structure secured on your buyers rather than your balance sheet
            prices well below that, and on {cr(r.avgDebt)} of debt every 250 basis points is {cr((r.avgDebt * 2.5) / 100)} a year.
          </p>
        )}
        {r.gapFwd > 0 && (
          <p>
            Your cycle is <b>{days(r.ccc)}</b>. On {cr(r.fwdRev, 0)} that needs {cr(r.wcFwd)} of working capital and you
            are carrying {cr(r.sanctioned)}. The gap is <b>{cr(r.gapFwd)}</b>
            {r.growthSinceAudit !== null && r.growthSinceAudit > 10 ? ', and it opened because your limits were set on last year’s numbers' : ''}.
          </p>
        )}
        {r.wedge > 0.5 && (
          <p>
            A bank will stop at {cr(r.mpbf)}, because that is what the formula allows. The {cr(r.wedge)} above it is not
            a credit problem, it is a structuring problem, and that is the part we do.
          </p>
        )}
        <p>
          Before any of that, {cr(r.totalRelease)} is sitting in your own cycle. Tighten collections, extend payables,
          turn stock faster. We would rather fix that first and finance what is left.
        </p>
        <button type="button" className="btn dgOpenCopyBtn" onClick={onCopyOpener}>Copy the opener</button>
      </div>

      <div className="dgMut" style={{ marginTop: 12, lineHeight: 1.6 }}>
        Payable days use cost of materials as the purchase proxy, so they read slightly long where bought-in services are
        material. Tandon Method II is the standard ceiling above ₹5 Cr of turnover and individual lenders vary. Every
        figure here is an estimate from filed accounts until GST authentication replaces it with the counterparty-level truth.
      </div>
    </>
  );
};
