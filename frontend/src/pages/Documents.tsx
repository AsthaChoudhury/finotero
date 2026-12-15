import { useEffect, useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { DocChips, type DocCategoryGroup } from '../components/shared/DocChips';
import {
  IconChevR, IconChevD, IconWhatsapp, IconMail, IconCheck, IconSpark, IconDownload, IconSend, IconRefresh, IconFile,
} from '../components/icons/icon';
import { SourcesBar, defaultSources, useSources } from '../components/shared/SourcesBar';
import { ReadNewFiles } from '../components/shared/ReadNewFiles';
import { ENTITY_TYPE_LABELS } from '../types/company';
import { DOC_STATES, fmtD, isSettled, stg } from '../types/pipeline';
import type { DocRecord } from '../types/documents';
import { downloadCsv, toCsv } from '../lib/csv';
import { CommonActions } from '../components/shared/CommonActions';
import { CustomerComposer, LenderComposer } from '../components/shared/Composers';
import { showToast } from '../components/shared/Toast';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import {
  docProgress, useAllCompanyDocuments, useApplications, useChecklistItems, useCompanies, useDeals,
  type ApiChecklistItem, type ApiCompany, type ApiCompanyDocument,
} from '../lib/queries';
import { useSetCompanyDocumentStatus } from '../lib/mutations';

interface DocQueueRow {
  c: ApiCompany;
  need: ApiChecklistItem[];
  names: string[];
  records: Record<string, DocRecord>;
  beforeLogin: boolean;
  later: number;
  earlyCount: number;
  categories: DocCategoryGroup[];
  inHand: string[];
  pending: string[];
  query: string[];
  liveApps: { id: string; lenderName: string | null; status: string }[];
  liveDealId: string | null;
  lenderNames: string[];
  driveLink: string | null;
  fullyDocumented: boolean;
}

const findChecklistItem = (
  items: ApiChecklistItem[],
  entityType: ApiCompany['entityType'],
  docName: string,
): ApiChecklistItem | undefined =>
  items.find((i) => i.scope !== 'LENDER' && i.entityType === entityType && i.docName === docName);

const slugFilename = (name: string) =>
  `${name.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'document'}.pdf`;

const buildCategories = (need: ApiChecklistItem[]): DocCategoryGroup[] => {
  const grouped = new Map<string, string[]>();
  need.forEach((item) => {
    const cat = item.category || 'Other';
    grouped.set(cat, [...(grouped.get(cat) ?? []), item.docName]);
  });
  return [...grouped.entries()].map(([category, names]) => ({ category, names }));
};

interface DocViewModalProps {
  company: ApiCompany;
  docName: string;
  record: DocRecord;
  anySrc: boolean;
  connectedSrcNames: string;
  saving: boolean;
  onClose: () => void;
  onSave: (nextStatus: string, link: string, source: string | null) => void;
  onAskEmail: () => void;
}

const DocViewModal: FC<DocViewModalProps> = ({
  company, docName, record, anySrc, connectedSrcNames, saving, onClose, onSave, onAskEmail,
}) => {
  const [link, setLink] = useState(record.link || '');
  const [status, setStatus] = useState(record.st || 'pending');
  const ds = DOC_STATES.find((z) => z.id === status) || DOC_STATES[0];
  const fileName = slugFilename(docName);
  const savedHasLink = /^https?:\/\//i.test(record.link);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSave = () => {
    const trimmed = link.trim();
    if (trimmed && !/^https:\/\/\S+$/i.test(trimmed)) {
      return showToast('File link must start with https://');
    }
    const nextSrc = trimmed && trimmed !== (record.link || '')
      ? 'MANUAL'
      : (record.src || null);
    onSave(status, trimmed, nextSrc);
  };

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal docViewModal" role="dialog" aria-modal="true" aria-label={docName}>
        <div className="docViewHead">
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="lbl">{company.name}</div>
            <div className="docViewTitle">{docName}</div>
            <div className="docViewSub">
              {record.src
                ? `${record.src}${record.at ? ` · read ${fmtD(record.at)}` : ''}`
                : 'No file matched yet — status set by hand'}
            </div>
          </div>
          <span className={`docViewSt docSt-${ds.id}`}>
            <i />
            <span>{ds.n}</span>
          </span>
        </div>

        <div className="docViewBody">
          <div className="docFrame" style={{ gap: 16 }}>
            <div className="pageMock" style={savedHasLink ? undefined : { opacity: 0.45 }}>
              <i className="t" /><i /><i /><i className="s" /><i /><i /><i className="s" /><i />
            </div>
            <div className="docViewPreview">
              {savedHasLink ? (
                <>
                  <div className="mono docViewFile">{fileName}</div>
                  <div className="docViewMeta">
                    {record.src || 'Linked by hand'}{record.at ? ` · ${fmtD(record.at)}` : ''}
                  </div>
                  <a
                    href={record.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn"
                    style={{ marginTop: 10, display: 'inline-flex', textDecoration: 'none' }}
                  >
                    Open file ↗
                  </a>
                </>
              ) : (
                <>
                  <div className="docViewNone">Nothing here yet</div>
                  <div className="docViewEmptyNote">
                    The preview appears once this document arrives. It will land here on its own from{' '}
                    {anySrc ? connectedSrcNames : 'Drive, WhatsApp or email once you connect them'}.
                  </div>
                  <div className="mono docViewExpect">expecting · {fileName}</div>
                </>
              )}
            </div>
          </div>

          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            placeholder="Or paste a Drive / email link to this document (https://...)"
            aria-label="Document file link"
            className="docLinkInput"
          />
        </div>

        <div className="docViewFoot">
          <span className="lbl">Override status</span>
          <select
            value={status}
            aria-label="Override status"
            className="docViewSel"
            onChange={(e) => {
              const nextSt = e.target.value;
              setStatus(nextSt);
              onSave(nextSt, link.trim(), record.src || null);
            }}
          >
            {DOC_STATES.map((x) => (
              <option key={x.id} value={x.id}>{x.n}</option>
            ))}
          </select>
          <div className="docViewActions">
            <button type="button" className="btn gh" onClick={onClose}>Close</button>
            <button type="button" className="btn" onClick={onAskEmail}>
              <IconMail />Ask for this
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                if (savedHasLink) {
                  window.open(record.link, '_blank', 'noopener,noreferrer');
                  showToast(`Opening ${docName}`);
                } else {
                  showToast(`No file linked to “${docName}” yet — paste a https:// link and click Save link`);
                }
              }}
            >
              <IconDownload />Download
            </button>
            <button type="button" className="btn pri" disabled={saving} onClick={handleSave}>
              {saving ? 'Saving…' : 'Save link'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};

export const Documents: FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const checklistQ = useChecklistItems();
  const docsQ = useAllCompanyDocuments();
  const setDocStatus = useSetCompanyDocumentStatus();

  const sources = useSources(defaultSources);
  const anySrc = sources.some((s) => s.connected);
  const connectedSrcNames = sources.filter((s) => s.connected).map((s) => s.label).join(', ');

  const [queryText, setQueryText] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [pinnedIds, setPinnedIds] = useState<{ q: string; ids: string[] }>({ q: '', ids: [] });
  const [bulkBusyId, setBulkBusyId] = useState<string | null>(null);
  const [chase, setChase] = useState<{ companyId: string; channel: 'whatsapp' | 'email'; kind?: 'docs' } | null>(null);
  const [forwardDealId, setForwardDealId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<{ companyId: string; docName: string } | null>(null);

  const searchLower = queryText.trim().toLowerCase();

  const allRows = useMemo<DocQueueRow[]>(() => {
    const checklist = checklistQ.data ?? [];
    const docsByCompany = new Map<string, ApiCompanyDocument[]>();
    (docsQ.data ?? []).forEach((d) => {
      const list = docsByCompany.get(d.companyId) ?? [];
      list.push(d);
      docsByCompany.set(d.companyId, list);
    });

    return (companiesQ.data ?? []).map((c) => {
      const cApps = (appsQ.data ?? []).filter((a) => a.companyId === c.id);
      const p = docProgress(c.entityType, checklist, docsByCompany.get(c.id) ?? [], cApps);
      const cDeals = (dealsQ.data ?? []).filter((d) => d.companyId === c.id);
      const dealIds = new Set(cDeals.map((d) => d.id));
      const dealApps = (appsQ.data ?? []).filter((a) => dealIds.has(a.dealId) || a.companyId === c.id);
      const liveApps = dealApps.filter((a) => !isSettled(a.status));
      const liveDealId =
        cDeals.find((d) => liveApps.some((a) => a.dealId === d.id))?.id
        ?? cDeals[0]?.id
        ?? null;
      const driveLink = cDeals.find((d) => d.driveFolderUrl)?.driveFolderUrl ?? null;
      const lenderNames = [...new Set(dealApps.map((a) => a.lenderName).filter((l): l is string => !!l))];
      const earlyCount = p.beforeLogin ? p.need.filter((item) => item.phase === 'post').length : 0;

      return {
        c,
        need: p.need,
        names: p.names,
        records: p.records,
        beforeLogin: p.beforeLogin,
        later: p.later,
        earlyCount,
        categories: buildCategories(p.need),
        inHand: p.inHand,
        pending: p.pending,
        query: p.query,
        liveApps: liveApps.map((a) => ({ id: a.id, lenderName: a.lenderName, status: a.status })),
        liveDealId,
        lenderNames,
        driveLink,
        fullyDocumented: p.need.length > 0 && p.inHand.length === p.need.length,
      };
    });
  }, [companiesQ.data, dealsQ.data, appsQ.data, checklistQ.data, docsQ.data]);

  const activeQueue = useMemo(() => {
    return allRows
      .filter((r) => r.need.length > 0 && (!r.fullyDocumented || r.query.length > 0))
      .filter((r) => {
        if (!searchLower) return true;
        return (
          r.c.name.toLowerCase().includes(searchLower)
          || r.lenderNames.some((l) => l.toLowerCase().includes(searchLower))
          || r.liveApps.some((a) => (a.lenderName || '').toLowerCase().includes(searchLower))
        );
      })
      .sort((a, b) => (b.pending.length + b.query.length) - (a.pending.length + a.query.length));
  }, [allRows, searchLower]);

  // Keep rows visible in their current positions while ticking docs until the user clicks Re-sort or changes search
  const { visibleRows, staleCount } = useMemo(() => {
    const byId = new Map(allRows.map((r) => [r.c.id, r]));
    const activeMap = new Map(activeQueue.map((r) => [r.c.id, r]));
    if (pinnedIds.q !== searchLower || pinnedIds.ids.length === 0) {
      return {
        visibleRows: activeQueue.map((r) => ({ ...r, rowStale: false })),
        staleCount: 0,
      };
    }
    const seen = new Set<string>();
    const out: (DocQueueRow & { rowStale: boolean })[] = [];
    let stale = 0;

    pinnedIds.ids.forEach((id) => {
      const activeHit = activeMap.get(id);
      if (activeHit) {
        seen.add(id);
        out.push({ ...activeHit, rowStale: false });
      } else {
        const anyHit = byId.get(id);
        if (anyHit && anyHit.need.length > 0) {
          seen.add(id);
          stale += 1;
          out.push({ ...anyHit, rowStale: true });
        }
      }
    });

    activeQueue.forEach((r) => {
      if (!seen.has(r.c.id)) out.push({ ...r, rowStale: false });
    });

    return { visibleRows: out, staleCount: stale };
  }, [allRows, activeQueue, pinnedIds, searchLower]);

  const pinCurrentOrder = () => {
    if (pinnedIds.q !== searchLower || pinnedIds.ids.length === 0) {
      setPinnedIds({ q: searchLower, ids: activeQueue.map((r) => r.c.id) });
    }
  };

  const resortQueue = () => {
    setPinnedIds({ q: searchLower, ids: [] });
  };

  const downloadAll = () => {
    const stateName = (st: string) => (DOC_STATES.find((z) => z.id === st) || DOC_STATES[0]).n;
    let linked = 0;
    const lines = visibleRows.flatMap((r) => r.names.map((n) => {
      const rec = r.records[n];
      if (rec?.link) linked += 1;
      return [
        r.c.name,
        n,
        stateName(rec?.st || 'pending'),
        rec?.src || '',
        rec?.at ? fmtD(rec.at) : '',
        rec?.link || '',
        r.liveApps.map((a) => a.lenderName || 'Unassigned').join(' / '),
      ];
    }));
    downloadCsv(
      `finotero-documents-${new Date().toISOString().slice(0, 10)}.csv`,
      toCsv(['Customer', 'Document', 'Status', 'Source', 'Read on', 'Link', 'Live lenders'], lines),
    );
    showToast(`Register of ${lines.length} document${lines.length === 1 ? '' : 's'} downloaded · ${linked} have a file linked`);
  };

  const totNeed = activeQueue.reduce((s, r) => s + r.need.length, 0);
  const totIn = activeQueue.reduce((s, r) => s + r.inHand.length, 0);
  const totOut = activeQueue.reduce((s, r) => s + r.pending.length + r.query.length, 0);
  const totQ = activeQueue.reduce((s, r) => s + r.query.length, 0);

  const setStatus = (c: ApiCompany, docName: string, requestedStatus: string) => {
    const item = findChecklistItem(checklistQ.data ?? [], c.entityType, docName);
    if (!item) return;
    pinCurrentOrder();
    const existing = docsQ.data?.find((d) => d.companyId === c.id && d.checklistItemId === item.id);
    const currentSt = existing?.status || 'pending';
    const nextStatus = currentSt === requestedStatus ? 'pending' : requestedStatus;
    setDocStatus.mutate({ companyId: c.id, checklistItemId: item.id, status: nextStatus, existing });
  };

  const markAllReceived = async (row: DocQueueRow) => {
    const outstanding = [...row.query, ...row.pending];
    if (!outstanding.length) {
      showToast(`All checklist documents for ${row.c.name} are already received`);
      return;
    }
    pinCurrentOrder();
    setBulkBusyId(row.c.id);
    try {
      for (const docName of outstanding) {
        const item = findChecklistItem(checklistQ.data ?? [], row.c.entityType, docName);
        if (!item) continue;
        const existing = docsQ.data?.find((d) => d.companyId === row.c.id && d.checklistItemId === item.id);
        await setDocStatus.mutateAsync({ companyId: row.c.id, checklistItemId: item.id, status: 'received', existing });
      }
      showToast(`Marked ${outstanding.length} document${outstanding.length === 1 ? '' : 's'} received for ${row.c.name}`);
    } finally {
      setBulkBusyId(null);
    }
  };

  const viewingRow = viewing ? visibleRows.find((r) => r.c.id === viewing.companyId) ?? allRows.find((r) => r.c.id === viewing.companyId) : undefined;
  const viewingChecklistItem = viewingRow && viewing ? findChecklistItem(checklistQ.data ?? [], viewingRow.c.entityType, viewing.docName) : undefined;
  const viewingExisting = viewingRow && viewingChecklistItem
    ? docsQ.data?.find((d) => d.companyId === viewingRow.c.id && d.checklistItemId === viewingChecklistItem.id)
    : undefined;

  const header = (
    <div className="top">
      <div>
        <h1>Documents</h1>
        <div className="subT">Every customer still owing something, in one queue</div>
      </div>
      <div className="docTopAct">
        <input
          id="q"
          type="search"
          value={queryText}
          onChange={(e) => {
            setQueryText(e.target.value);
            setPinnedIds({ q: e.target.value.trim().toLowerCase(), ids: [] });
          }}
          placeholder="Search customer or lender…"
          aria-label="Search documents queue"
        />
        <CommonActions />
      </div>
    </div>
  );

  const queries = [companiesQ, dealsQ, appsQ, checklistQ, docsQ];
  const failed = queries.find((q) => q.isError);
  if (failed) {
    return (
      <>
        {header}
        <div className="body">
          <div className="panel">
            <div className="empty" style={{ color: 'var(--red)', padding: '24px 20px' }}>
              Couldn&apos;t load documents: {errorMessage(failed.error)}{' '}
              <button
                type="button"
                className="btn gh"
                onClick={() => queries.forEach((q) => q.isError && q.refetch())}
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      </>
    );
  }

  if (queries.some((q) => q.isPending)) {
    return (
      <>
        {header}
        <div className="body">
          <div className="docList">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="docRow" style={{ padding: '14px 18px' }}>
                <div className="skel" style={{ height: 14, width: 180 }} />
                <div className="docSkelChips">
                  {[110, 145, 96, 160, 128, 108].map((w, j) => (
                    <div key={j} className="skel" style={{ height: 26, width: w, borderRadius: 20 }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="docSkelNote">Loading document queue…</div>
        </div>
      </>
    );
  }

  const noChecklist = (checklistQ.data ?? []).length === 0;

  return (
    <>
      {chase && (
        <CustomerComposer
          companyId={chase.companyId}
          kind={chase.kind ?? 'docs'}
          channel={chase.channel}
          onClose={() => setChase(null)}
        />
      )}
      {forwardDealId && (
        <LenderComposer
          dealId={forwardDealId}
          kind="file_to_lender"
          onClose={() => setForwardDealId(null)}
        />
      )}
      {viewing && viewingRow && (
        <DocViewModal
          key={`${viewingRow.c.id}-${viewing.docName}-${viewingRow.records[viewing.docName]?.st ?? 'pending'}-${viewingRow.records[viewing.docName]?.link ?? ''}`}
          company={viewingRow.c}
          docName={viewing.docName}
          record={viewingRow.records[viewing.docName] || { st: 'pending', src: '', link: '', at: '' }}
          anySrc={anySrc}
          connectedSrcNames={connectedSrcNames}
          saving={setDocStatus.isPending}
          onClose={() => setViewing(null)}
          onAskEmail={() => {
            const cid = viewingRow.c.id;
            setViewing(null);
            setChase({ companyId: cid, channel: 'email', kind: 'docs' });
          }}
          onSave={(nextSt, nextLink, nextSource) => {
            if (!viewingChecklistItem) return;
            pinCurrentOrder();
            setDocStatus.mutate(
              {
                companyId: viewingRow.c.id,
                checklistItemId: viewingChecklistItem.id,
                status: nextSt,
                existing: viewingExisting,
                source: nextSource,
                driveFileUrl: nextLink || null,
              },
              {
                onSuccess: () => {
                  setViewing(null);
                  showToast(nextLink ? `Link saved on ${viewing.docName}` : `Updated ${viewing.docName}`);
                },
              },
            );
          }}
        />
      )}

      {header}
      <div className="body">
        <div className="docSum">
          <div>
            <div className="lbl">Files chasing documents</div>
            <div className="n mono">{activeQueue.length}</div>
          </div>
          <div>
            <div className="lbl">Outstanding</div>
            <div className="n mono" style={{ color: 'var(--amber)' }}>{totOut}</div>
          </div>
          <div>
            <div className="lbl">Queried by lender</div>
            <div className="n mono" style={{ color: totQ ? 'var(--red)' : 'var(--dim)' }}>{totQ}</div>
          </div>
          <div>
            <div className="lbl">In hand</div>
            <div className="n mono" style={{ color: 'var(--gold)' }}>{totIn}{totNeed ? ` / ${totNeed}` : ''}</div>
          </div>
          <div className="docSumActions">
            <span className="legend">
              {DOC_STATES.map((s) => (
                <span key={s.id}>
                  <i className={`docDot-${s.id}`} />{s.n}
                </span>
              ))}
            </span>
            {staleCount > 0 && (
              <button
                type="button"
                className="btn gh docResortBtn"
                onClick={resortQueue}
              >
                <IconRefresh />Re-sort ({staleCount} moved)
              </button>
            )}
            <ReadNewFiles />
            <button
              type="button"
              className="btn"
              onClick={downloadAll}
              disabled={!visibleRows.length}
              title="Every outstanding customer's document list as a spreadsheet"
            >
              <IconDownload />Download all
            </button>
          </div>
        </div>

        {!anySrc && (
          <div className="docHint" style={{ marginTop: 11 }}>
            <IconSpark />
            <div style={{ flex: 1 }}>
              Nothing is connected yet, so every status here was set by hand. Connect Drive, WhatsApp or email
              below and documents start filing themselves.
            </div>
            {isAdmin ? (
              <button type="button" className="btn" onClick={() => navigate('/settings')}>Connect Drive</button>
            ) : (
              <span className="docAdminNote">Ask your admin to connect Drive</span>
            )}
          </div>
        )}

        <div className="docQueueWrap">
          {noChecklist ? (
            <div className="panel">
              <div className="empty">No document checklist is set up yet. An admin can add one in Settings.</div>
            </div>
          ) : visibleRows.length ? (
            <div className="docList">
              {visibleRows.map((row) => {
                const {
                  c, need, names, records, categories, beforeLogin, later, earlyCount,
                  inHand, pending, query, liveApps, liveDealId, driveLink, rowStale,
                } = row;
                const open = !!expanded[c.id];
                const pct = need.length ? Math.round((inHand.length / need.length) * 100) : 0;
                const shownApps = liveApps.slice(0, 3);
                const extraApps = liveApps.length - shownApps.length;

                return (
                  <div className="docRow" key={c.id}>
                    <div
                      className="docHead"
                      role="button"
                      tabIndex={0}
                      aria-expanded={open}
                      onClick={() => setExpanded((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}
                      onKeyDown={(e) => {
                        if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setExpanded((prev) => ({ ...prev, [c.id]: !prev[c.id] }));
                        }
                      }}
                    >
                      <span className="docChev" aria-hidden="true">
                        {open ? <IconChevD /> : <IconChevR />}
                      </span>
                      <span className="docWho">
                        <button
                          type="button"
                          className="heroLink docCustLink"
                          title={c.name}
                          onClick={(e) => { e.stopPropagation(); navigate(`/customers/${c.id}`); }}
                        >
                          {c.name}
                        </button>
                        {shownApps.length ? (
                          <span className="docLenderChips" onClick={(e) => e.stopPropagation()}>
                            {shownApps.map((a) => {
                              const st = stg(a.status);
                              const label = a.lenderName || 'Unassigned';
                              return (
                                <button
                                  type="button"
                                  key={a.id}
                                  className="lchip docLchip"
                                  title={`${label} · ${st.name} — open the file`}
                                  onClick={() => navigate(`/file/${a.id}`)}
                                >
                                  <i style={{ background: st.c }} />
                                  {label}
                                </button>
                              );
                            })}
                            {extraApps > 0 && <span className="docExtraLend">+{extraApps}</span>}
                          </span>
                        ) : (
                          <span className="docNoLend">no live lender</span>
                        )}
                      </span>

                      <span className="docStatsGroup">
                        <span className="progWrap" title={`${inHand.length} of ${need.length} in hand`}>
                          <span className="progBar">
                            <i style={{ width: `${pct}%`, background: pct === 100 ? 'var(--gold)' : 'var(--teal)' }} />
                          </span>
                          <span className="mono docPct">{pct}%</span>
                        </span>
                        <span className="docCounts">
                          {rowStale || pending.length + query.length === 0 ? (
                            <span className="mono docDoneTag">✓ fully documented</span>
                          ) : (
                            <span className="mono docOutTag">{pending.length + query.length} outstanding</span>
                          )}
                          {query.length > 0 && <span className="mono docQueryTag">{query.length} queried</span>}
                        </span>
                      </span>

                      <span className="docRowActs" onClick={(e) => e.stopPropagation()}>
                        <ReadNewFiles className="gearbtn" iconOnly />
                        <button
                          type="button"
                          className="gearbtn"
                          title="Chase on WhatsApp"
                          aria-label={`Chase ${c.name} on WhatsApp`}
                          onClick={() => setChase({ companyId: c.id, channel: 'whatsapp' })}
                        >
                          <IconWhatsapp />
                        </button>
                        <button
                          type="button"
                          className="gearbtn"
                          title="Chase by email"
                          aria-label={`Chase ${c.name} by email`}
                          onClick={() => setChase({ companyId: c.id, channel: 'email' })}
                        >
                          <IconMail />
                        </button>
                        <button
                          type="button"
                          className="gearbtn"
                          disabled={!liveDealId}
                          title={liveDealId ? 'Draft forward to lender' : 'No customer deal yet'}
                          aria-label={`Draft forward to lender for ${c.name}`}
                          onClick={() => liveDealId && setForwardDealId(liveDealId)}
                        >
                          <IconSend />
                        </button>
                      </span>
                    </div>

                    {open && (
                      <div className="docBody">
                        <div style={{ paddingTop: 11 }}>
                          <DocChips
                            need={names}
                            records={records}
                            categories={categories}
                            entityLabel={ENTITY_TYPE_LABELS[c.entityType]}
                            beforeLogin={beforeLogin}
                            later={later}
                            earlyCount={earlyCount}
                            driveLink={driveLink}
                            listName={`${c.name} documents`}
                            onSetStatus={(n, s) => setStatus(c, n, s)}
                            onOpenDoc={(n) => setViewing({ companyId: c.id, docName: n })}
                          />
                        </div>
                        <div className="docBodyActions">
                          <ReadNewFiles className="btn gh docBodyBtn docTealBtn" />
                          <button
                            type="button"
                            className="btn gh docBodyBtn docWaBtn"
                            onClick={() => setChase({ companyId: c.id, channel: 'whatsapp' })}
                          >
                            <IconWhatsapp />Chase on WhatsApp
                          </button>
                          <button
                            type="button"
                            className="btn gh docBodyBtn"
                            onClick={() => setChase({ companyId: c.id, channel: 'email' })}
                          >
                            <IconMail />Chase by email
                          </button>
                          <button
                            type="button"
                            className="btn gh docBodyBtn"
                            disabled={bulkBusyId === c.id || (pending.length === 0 && query.length === 0)}
                            onClick={() => markAllReceived(row)}
                          >
                            <IconCheck />{bulkBusyId === c.id ? 'Marking…' : 'Mark all received'}
                          </button>
                          <span className="docAutoNote">
                            documents are read automatically · click one to view it or correct its status
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : searchLower ? (
            <div className="panel">
              <div className="docEmptyBox">
                <div className="docEmptyIcon"><IconFile /></div>
                <div className="docEmptyTitle">No customers match &ldquo;{queryText.trim()}&rdquo;</div>
                <div className="docEmptySub">Try another customer or lender name, or clear your search to see the full queue.</div>
                <button type="button" className="btn" style={{ marginTop: 14 }} onClick={() => setQueryText('')}>
                  Clear search
                </button>
              </div>
            </div>
          ) : (
            <div className="panel">
              <div className="docEmptyBox">
                <div className="docEmptyMocks" aria-hidden="true">
                  {[1, 0.6, 0.3].map((opacity, idx) => (
                    <div key={idx} className="pageMock" style={{ opacity, transform: 'scale(0.8)' }}>
                      <i className="t" /><i /><i /><i className="s" /><i /><i />
                    </div>
                  ))}
                </div>
                <div className="docEmptyTitle">Every live file is fully documented</div>
                <div className="docEmptySub">
                  Anything a customer still owes you will show up here the moment it is missing — with a chase button beside it.
                </div>
                <button type="button" className="btn" style={{ marginTop: 14 }} onClick={() => navigate('/customers')}>
                  Go to customers
                </button>
              </div>
            </div>
          )}

          <div className="panel docSources">
            <h3>Connected sources</h3>
            <div className="docSourcesBody">
              <SourcesBar sources={defaultSources} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Documents;
