import { useEffect, useMemo, useState, type CSSProperties, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, fmtD, STAGES, stg } from '../types/pipeline';
import { LAGR_ST } from '../types/lender';
import { StatusSelect } from '../components/shared/StatusSelect';
import { CommonActions } from '../components/shared/CommonActions';
import { DocButton } from '../components/customers/Docbutton';
import {
  disbursedByApp,
  disbursedOf,
  lenderDocProgress,
  useAllLenderDocuments,
  useApplications,
  useChecklistItems,
  useCompanies,
  useDisbursements,
  useLenders,
  type ApiApplication,
  type ApiLender,
  type ApiLenderDocument,
} from '../lib/queries';
import { useCreateLender, useUpdateLender } from '../lib/mutations';
import { useAuth } from '../context/AuthContext';
import { openAssistant } from '../lib/assistantBus';
import { showToast } from '../components/shared/Toast';
import { errorMessage } from '../lib/api';

type LenderTab = 'working' | 'later' | 'want' | 'all';

const CLOSED_STATUSES = new Set(['disbursed', 'rejected', 'custrej']);
const HOLD_STATUS = 'hold';
const MOBILE_QUERY = '(max-width: 820px)';
const DAY = 86400000;

const LENDER_TYPES = [
  ['', 'Type?'],
  ['bank', 'Bank'],
  ['nbfc', 'NBFC'],
  ['fintech', 'Fintech'],
  ['fund', 'Fund / AIF'],
  ['other', 'Other'],
] as const;

const OUTREACH_STATUSES = [
  ['', 'Not contacted'],
  ['reached', 'Reached out'],
  ['talks', 'In talks'],
  ['empanelled', 'Empanelled'],
] as const;

interface ReachEntry {
  due?: string;
  note?: string;
  done?: string;
  at: string;
}

interface TargetEntry {
  type?: string;
  status?: string;
  note?: string;
  off?: string;
  at: string;
}

interface LocalLenderPlans {
  reach: Record<string, ReachEntry>;
  target: Record<string, TargetEntry>;
}

const emptyPlans = (): LocalLenderPlans => ({ reach: {}, target: {} });

const readPlans = (storageKey: string): LocalLenderPlans => {
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return emptyPlans();
    const parsed = JSON.parse(raw) as Partial<LocalLenderPlans>;
    return {
      reach: parsed.reach && typeof parsed.reach === 'object' ? parsed.reach : {},
      target: parsed.target && typeof parsed.target === 'object' ? parsed.target : {},
    };
  } catch {
    return emptyPlans();
  }
};

const writePlans = (storageKey: string, next: LocalLenderPlans) => {
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    // Ignore storage quota / private mode failures.
  }
};

const isoLocalDay = (d = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const stageOrder = (status: string) => STAGES.findIndex((s) => s.id === status);

const getActivityTimestamp = (app: Pick<ApiApplication, 'updatedAt' | 'stageAt' | 'loginDate' | 'createdAt'>): string | null =>
  app.updatedAt || app.stageAt || app.loginDate || app.createdAt || null;

const fmtLastActivity = (iso?: string | null) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const dateStr = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  const days = Math.max(0, Math.floor((Date.now() - d.getTime()) / DAY));
  return `last updated ${dateStr} · ${days}d ago`;
};

const useIsMobile = (): boolean => {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(MOBILE_QUERY).matches : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(MOBILE_QUERY);
    const sync = () => setIsMobile(mql.matches);
    sync();
    mql.addEventListener('change', sync);
    return () => mql.removeEventListener('change', sync);
  }, []);

  return isMobile;
};

interface WorkingLenderCard {
  lender: ApiLender;
  liveApps: ApiApplication[];
  holdCount: number;
  waitingOnThem: number;
  waitingOnUs: number;
  sanctioned: number;
  disbursed: number;
  topStageIdx: number;
  lastActivity: string | null;
  stageGroups: Array<{ status: string; apps: ApiApplication[] }>;
}

interface LenderPerfRow {
  lender: ApiLender;
  n: number;
  logged: number;
  sanc: number;
  disb: number;
  avgTat: number | null;
  won: number;
  lost: number;
}

interface LendersProps {
  onAskLenders?: () => void;
}

export const Lenders: FC<LendersProps> = ({ onAskLenders }) => {
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const planStorageKey = `finotero:lenderPlans:${currentUser?.organizationId ?? 'default'}`;

  const lendersQ = useLenders();
  const appsQ = useApplications();
  const companiesQ = useCompanies();
  const checklistQ = useChecklistItems();
  const docsQ = useAllLenderDocuments();
  const disbQ = useDisbursements();

  const createLender = useCreateLender();
  const updateLender = useUpdateLender();

  const [tab, setTab] = useState<LenderTab>('working');
  const [search, setSearch] = useState('');
  const [name, setName] = useState('');
  const [bucket, setBucket] = useState<'later' | 'want'>('later');
  const [dueDate, setDueDate] = useState('');
  const [note, setNote] = useState('');
  const [plansState, setPlansState] = useState<{ key: string; data: LocalLenderPlans }>(() => ({
    key: planStorageKey,
    data: readPlans(planStorageKey),
  }));
  const plans = plansState.key === planStorageKey ? plansState.data : readPlans(planStorageKey);

  const updatePlans = (updater: (prev: LocalLenderPlans) => LocalLenderPlans) => {
    setPlansState((prev) => {
      const base = prev.key === planStorageKey ? prev.data : readPlans(planStorageKey);
      const next = updater(base);
      writePlans(planStorageKey, next);
      return { key: planStorageKey, data: next };
    });
  };

  const lenders = useMemo(() => lendersQ.data ?? [], [lendersQ.data]);
  const apps = useMemo(() => appsQ.data ?? [], [appsQ.data]);

  const lenderByNameLower = useMemo(() => {
    const map = new Map<string, ApiLender>();
    lenders.forEach((l) => map.set(l.name.toLowerCase(), l));
    return map;
  }, [lenders]);

  const companyNameById = useMemo(() => {
    const map = new Map<string, string>();
    (companiesQ.data ?? []).forEach((c) => map.set(c.id, c.name));
    return map;
  }, [companiesQ.data]);

  const disbByApp = useMemo(() => disbursedByApp(disbQ.data), [disbQ.data]);

  const docsByLender = useMemo(() => {
    const map = new Map<string, ApiLenderDocument[]>();
    (docsQ.data ?? []).forEach((d) => {
      const list = map.get(d.lenderId);
      if (list) list.push(d);
      else map.set(d.lenderId, [d]);
    });
    return map;
  }, [docsQ.data]);

  const appsByLenderId = useMemo(() => {
    const map = new Map<string, ApiApplication[]>();
    apps.forEach((a) => {
      if (!a.lenderId) return;
      const list = map.get(a.lenderId);
      if (list) list.push(a);
      else map.set(a.lenderId, [a]);
    });
    return map;
  }, [apps]);

  const workingCards = useMemo<WorkingLenderCard[]>(() => {
    const out: WorkingLenderCard[] = [];

    lenders.forEach((lender) => {
      const allForLender = appsByLenderId.get(lender.id) ?? [];
      const activeOrHold = allForLender.filter((a) => !CLOSED_STATUSES.has(a.status || ''));
      const holdCount = activeOrHold.filter((a) => a.status === HOLD_STATUS).length;
      const liveApps = activeOrHold
        .filter((a) => a.status !== HOLD_STATUS)
        .sort((a, b) => (getActivityTimestamp(b) || '').localeCompare(getActivityTimestamp(a) || ''));

      if (!liveApps.length) return;

      const sanctioned = allForLender.reduce((sum, a) => sum + (Number(a.sanctionedAmount) || 0), 0);
      const disbursed = allForLender.reduce((sum, a) => sum + disbursedOf(a, disbByApp), 0);

      const waitingOnThem = liveApps.filter((a) =>
        ['login', 'pd', 'legal', 'feedback', 'sanction'].includes(a.status || ''),
      ).length;
      const waitingOnUs = liveApps.filter((a) =>
        ['meeting', 'mandate', 'docs', 'queries', 'ts', 'disbpend'].includes(a.status || ''),
      ).length;

      const byStatus = new Map<string, ApiApplication[]>();
      liveApps.forEach((a) => {
        const key = a.status || 'meeting';
        const bucketList = byStatus.get(key);
        if (bucketList) bucketList.push(a);
        else byStatus.set(key, [a]);
      });

      const stageGroups = [...byStatus.entries()]
        .sort((a, b) => stageOrder(b[0]) - stageOrder(a[0]))
        .map(([status, groupApps]) => ({ status, apps: groupApps }));

      const topStageIdx = Math.max(...liveApps.map((a) => stageOrder(a.status)));
      const latestTs = getActivityTimestamp(liveApps[0]);

      out.push({
        lender,
        liveApps,
        holdCount,
        waitingOnThem,
        waitingOnUs,
        sanctioned,
        disbursed,
        topStageIdx,
        lastActivity: fmtLastActivity(latestTs),
        stageGroups,
      });
    });

    return out.sort(
      (a, b) =>
        b.topStageIdx - a.topStageIdx ||
        b.liveApps.length - a.liveApps.length ||
        a.lender.name.localeCompare(b.lender.name),
    );
  }, [lenders, appsByLenderId, disbByApp]);

  const perfRows = useMemo<LenderPerfRow[]>(() => {
    const out: LenderPerfRow[] = [];

    lenders.forEach((lender) => {
      const list = appsByLenderId.get(lender.id) ?? [];
      let logged = 0;
      let sanc = 0;
      let disb = 0;
      let won = 0;
      let lost = 0;
      const tats: number[] = [];

      list.forEach((a) => {
        logged += Number(a.loggedAmount) || 0;
        sanc += Number(a.sanctionedAmount) || 0;
        disb += disbursedOf(a, disbByApp);
        if (a.status === 'disbursed') won++;
        if (a.status === 'rejected' || a.status === 'custrej') lost++;
        if (a.loginDate && a.outcomeDate) {
          const t = Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / DAY);
          if (Number.isFinite(t) && t >= 0) tats.push(t);
        }
      });

      const avgTat = tats.length ? Math.round(tats.reduce((x, y) => x + y, 0) / tats.length) : null;
      out.push({ lender, n: list.length, logged, sanc, disb, avgTat, won, lost });
    });

    return out.sort((a, b) => b.logged - a.logged || a.lender.name.localeCompare(b.lender.name));
  }, [lenders, appsByLenderId, disbByApp]);

  const laterEntries = useMemo(() => {
    return Object.entries(plans.reach)
      .filter(([, entry]) => !entry.done)
      .map(([lenderName, entry]) => ({ lenderName, entry, lender: lenderByNameLower.get(lenderName.toLowerCase()) }))
      .sort((a, b) => (a.entry.due || '9999').localeCompare(b.entry.due || '9999'));
  }, [plans.reach, lenderByNameLower]);

  const doneLaterEntries = useMemo(() => {
    return Object.entries(plans.reach)
      .filter(([, entry]) => !!entry.done)
      .map(([lenderName, entry]) => ({ lenderName, entry }))
      .sort((a, b) => (b.entry.done || '').localeCompare(a.entry.done || ''))
      .slice(0, 10);
  }, [plans.reach]);

  const wantEntries = useMemo(() => {
    return Object.entries(plans.target)
      .filter(([, entry]) => !entry.off)
      .map(([lenderName, entry]) => {
        const lender = lenderByNameLower.get(lenderName.toLowerCase());
        const fileCount = lender ? (appsByLenderId.get(lender.id) ?? []).length : 0;
        return { lenderName, entry, lender, fileCount };
      })
      .sort((a, b) => a.lenderName.localeCompare(b.lenderName));
  }, [plans.target, lenderByNameLower, appsByLenderId]);

  const q = search.trim().toLowerCase();

  const filteredWorking = useMemo(() => {
    if (!q) return workingCards;
    return workingCards.filter(
      (c) =>
        c.lender.name.toLowerCase().includes(q) ||
        (c.lender.spoc ?? '').toLowerCase().includes(q) ||
        c.liveApps.some((a) => {
          const cname = a.companyName || companyNameById.get(a.companyId) || '';
          return cname.toLowerCase().includes(q);
        }),
    );
  }, [workingCards, q, companyNameById]);

  const filteredLater = useMemo(() => {
    if (!q) return laterEntries;
    return laterEntries.filter(
      (item) =>
        item.lenderName.toLowerCase().includes(q) || (item.entry.note ?? '').toLowerCase().includes(q),
    );
  }, [laterEntries, q]);

  const filteredWant = useMemo(() => {
    if (!q) return wantEntries;
    return wantEntries.filter(
      (item) =>
        item.lenderName.toLowerCase().includes(q) || (item.entry.note ?? '').toLowerCase().includes(q),
    );
  }, [wantEntries, q]);

  const filteredPerf = useMemo(() => {
    if (!q) return perfRows;
    return perfRows.filter(
      (r) =>
        r.lender.name.toLowerCase().includes(q) ||
        (r.lender.spoc ?? '').toLowerCase().includes(q) ||
        (r.lender.email ?? '').toLowerCase().includes(q),
    );
  }, [perfRows, q]);

  const handleAdd = async () => {
    const trimmed = name.trim().slice(0, 80);
    if (!trimmed) {
      showToast('Type a lender or institution');
      return;
    }

    const existing = lenderByNameLower.get(trimmed.toLowerCase());
    let canonicalName = existing?.name ?? trimmed;

    if (!existing) {
      try {
        const created = await createLender.mutateAsync(trimmed);
        canonicalName = created.name;
      } catch {
        // useCreateLender shows the server error toast; keep local plans unchanged.
        return;
      }
    }

    const cleanNote = note.trim().slice(0, 200);
    const today = isoLocalDay();

    updatePlans((prev) => {
      if (bucket === 'want') {
        return {
          ...prev,
          target: {
            ...prev.target,
            [canonicalName]: {
              type: prev.target[canonicalName]?.type ?? '',
              status: prev.target[canonicalName]?.status ?? '',
              note: cleanNote,
              at: today,
            },
          },
        };
      }
      return {
        ...prev,
        reach: {
          ...prev.reach,
          [canonicalName]: {
            due: dueDate,
            note: cleanNote,
            at: today,
          },
        },
      };
    });

    setName('');
    setDueDate('');
    setNote('');
    setTab(bucket);
    showToast(`${canonicalName} added to ${bucket === 'want' ? 'Want to work with' : 'Reach out later'}`);
  };

  const openLender = (lenderName: string) => {
    navigate(`/lenders/${encodeURIComponent(lenderName)}`);
  };

  const patchAgreement = (rec: ApiLender, nextStatus: string) => {
    if (!isAdmin) return;
    if ((rec.agrStatus || 'pending') === nextStatus) return;
    updateLender.mutate({ lender: rec, changes: { agrStatus: nextStatus } });
  };

  const today = isoLocalDay();

  const header = (
    <div className="top">
      <div>
        <h1>Lenders</h1>
        <div className="subT">Every empanelled lender, and what is waiting</div>
      </div>
      <div className="lendTopActions">
        <input
          id="q"
          type="search"
          className="lendSearch"
          placeholder="Search lenders…"
          aria-label="Search lenders"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <CommonActions />
      </div>
    </div>
  );

  const queries = [lendersQ, appsQ, companiesQ, checklistQ, docsQ, disbQ];
  const failed = queries.find((qr) => qr.isError);
  if (failed) {
    return (
      <>
        {header}
        <div className="body">
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load lenders: {errorMessage(failed.error)}{' '}
            <button
              type="button"
              className="btn gh"
              onClick={() => queries.forEach((qr) => qr.isError && qr.refetch())}
            >
              Retry
            </button>
          </div>
        </div>
      </>
    );
  }
  if (queries.some((qr) => qr.isPending)) {
    return (
      <>
        {header}
        <div className="body">
          <div className="empty">Loading lenders…</div>
        </div>
      </>
    );
  }

  return (
    <>
      {header}

      <div className="body">
        <div className="lv46">
          {isAdmin && (
            <div className="lv46add">
              <input
                id="lv46n"
                list="lv46dl"
                type="text"
                value={name}
                disabled={createLender.isPending}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAdd()}
                placeholder="Add a lender or institution…"
                aria-label="Lender or institution"
              />
              <datalist id="lv46dl">
                {lenders.map((l) => (
                  <option key={l.id} value={l.name} />
                ))}
              </datalist>

              <select
                id="lv46k"
                value={bucket}
                aria-label="Add to"
                onChange={(e) => setBucket(e.target.value as 'later' | 'want')}
              >
                <option value="later">Reach out later</option>
                <option value="want">Want to work with</option>
              </select>

              <input
                id="lv46d"
                type="date"
                value={dueDate}
                aria-label="Reach out by"
                title="Reach out by (optional)"
                onChange={(e) => setDueDate(e.target.value)}
              />

              <input
                id="lv46o"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleAdd()}
                placeholder="Why / for which customer (optional)"
                aria-label="Note"
              />

              <button
                type="button"
                className="btn lv46AddBtn"
                disabled={createLender.isPending}
                onClick={() => void handleAdd()}
              >
                {createLender.isPending ? 'Adding…' : 'Add'}
              </button>
            </div>
          )}

          <div className="lv46tabs">
            <button
              type="button"
              className={`lv46p${tab === 'working' ? ' on' : ''}`}
              onClick={() => setTab('working')}
            >
              Working with<i>{workingCards.length}</i>
            </button>
            <button
              type="button"
              className={`lv46p${tab === 'later' ? ' on' : ''}`}
              onClick={() => setTab('later')}
            >
              Reach out later<i>{laterEntries.length}</i>
            </button>
            <button
              type="button"
              className={`lv46p${tab === 'want' ? ' on' : ''}`}
              onClick={() => setTab('want')}
            >
              Want to work with<i>{wantEntries.length}</i>
            </button>
            <button
              type="button"
              className={`lv46p${tab === 'all' ? ' on' : ''}`}
              onClick={() => setTab('all')}
            >
              All lenders<i>{perfRows.length}</i>
            </button>

            <button
              type="button"
              className="lv46p lv46Ask"
              onClick={() => (onAskLenders ? onAskLenders() : openAssistant())}
            >
              ✦ Ask about lenders
            </button>
          </div>

          {tab === 'working' && (
            filteredWorking.length ? (
              <div className="lv46w">
                {filteredWorking.map((c) => (
                  <div key={c.lender.id} className="lv46r">
                    <div className="lv46rh">
                      <button
                        type="button"
                        className="lname"
                        onClick={() => openLender(c.lender.name)}
                      >
                        <b>{c.lender.name}</b>
                      </button>

                      <span className="lv46m">
                        {c.liveApps.length} live file{c.liveApps.length === 1 ? '' : 's'}
                        {c.sanctioned > 0 ? ` · sanctioned ₹${fmtA(c.sanctioned)} Cr` : ''}
                        {c.disbursed > 0 ? ` · disbursed ₹${fmtA(c.disbursed)} Cr` : ''}
                      </span>

                      {c.holdCount > 0 && (
                        <span className="lv46o">{c.holdCount} on hold</span>
                      )}

                      {c.waitingOnThem > 0 && (
                        <span className="lr39w">{c.waitingOnThem} waiting on them</span>
                      )}

                      {c.waitingOnUs > 0 && (
                        <span className="lv46o">{c.waitingOnUs} waiting on us / customer</span>
                      )}

                      {c.lastActivity && <span className="lr39d">{c.lastActivity}</span>}
                    </div>

                    <div className="lv46c">
                      {c.stageGroups.map(({ status, apps: stageApps }) => {
                        const stage = stg(status);
                        return (
                          <div
                            key={status}
                            className="lv46s"
                            style={{ '--sc': stage.c } as CSSProperties}
                          >
                            <b>{stage.short}</b>{' '}
                            {stageApps.map((app, idx) => {
                              const custName =
                                app.companyName || companyNameById.get(app.companyId) || '?';
                              return (
                                <span key={app.id}>
                                  {idx > 0 ? ', ' : ''}
                                  <button
                                    type="button"
                                    className="lnk"
                                    onClick={() => navigate(`/file/${app.id}`)}
                                  >
                                    {custName}
                                    {app.loggedAmount ? ` ₹${fmtA(app.loggedAmount)} Cr` : ''}
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="empty">
                {q ? (
                  <>
                    No live lenders match "{search.trim()}".{' '}
                    <button type="button" className="lnk" onClick={() => setSearch('')}>
                      Clear search
                    </button>
                  </>
                ) : (
                  'No live lender files right now.'
                )}
              </div>
            )
          )}

          {tab === 'later' && (
            <>
              {filteredLater.length ? (
                <div className="lv46w">
                  {filteredLater.map(({ lenderName, entry, lender }) => {
                    const od = Boolean(entry.due && entry.due < today);
                    return (
                      <div key={lenderName} className={`lv46r${od ? ' od' : ''}`}>
                        <div className="lv46rh">
                          {lender ? (
                            <button
                              type="button"
                              className="lname"
                              onClick={() => openLender(lender.name)}
                            >
                              <b>{lenderName}</b>
                            </button>
                          ) : (
                            <b>{lenderName}</b>
                          )}

                          {od && entry.due ? (
                            <span className="lv46od">overdue · {fmtD(entry.due)}</span>
                          ) : (
                            !isAdmin && entry.due && <span className="lv46m">by {fmtD(entry.due)}</span>
                          )}

                          {entry.note && <span className="lv46n">{entry.note}</span>}

                          <span className="lr39g" />

                          {isAdmin && (
                            <>
                              <input
                                type="date"
                                value={entry.due || ''}
                                aria-label="Reach out by"
                                onChange={(e) => {
                                  const nextDue = e.target.value;
                                  updatePlans((prev) => ({
                                    ...prev,
                                    reach: {
                                      ...prev.reach,
                                      [lenderName]: {
                                        ...(prev.reach[lenderName] ?? entry),
                                        due: nextDue,
                                      },
                                    },
                                  }));
                                }}
                              />
                              <button
                                type="button"
                                className="btn"
                                onClick={() =>
                                  updatePlans((prev) => ({
                                    ...prev,
                                    reach: {
                                      ...prev.reach,
                                      [lenderName]: {
                                        ...(prev.reach[lenderName] ?? entry),
                                        done: today,
                                      },
                                    },
                                  }))
                                }
                              >
                                Done
                              </button>
                              <button
                                type="button"
                                className="btn gh"
                                aria-label="Remove"
                                onClick={() =>
                                  updatePlans((prev) => {
                                    const nextReach = { ...prev.reach };
                                    delete nextReach[lenderName];
                                    return { ...prev, reach: nextReach };
                                  })
                                }
                              >
                                ✕
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="empty">
                  {q ? (
                    <>
                      No outreach items match "{search.trim()}".{' '}
                      <button type="button" className="lnk" onClick={() => setSearch('')}>
                        Clear search
                      </button>
                    </>
                  ) : (
                    'Nobody to reach out to. Add a lender above with “Reach out later”.'
                  )}
                </div>
              )}

              {doneLaterEntries.length > 0 && (
                <details className="lr39x">
                  <summary>Done recently · {doneLaterEntries.length}</summary>
                  {doneLaterEntries.map(({ lenderName, entry }) => (
                    <div key={lenderName} className="lv46dn">
                      {lenderName} · {fmtD(entry.done)}
                      {entry.note ? ` · ${entry.note}` : ''}
                    </div>
                  ))}
                </details>
              )}
            </>
          )}

          {tab === 'want' && (
            filteredWant.length ? (
              <div className="lv46w">
                {filteredWant.map(({ lenderName, entry, lender, fileCount }) => {
                  const typeLabel = LENDER_TYPES.find(([v]) => v === (entry.type || ''))?.[1] || '';
                  const stLabel = OUTREACH_STATUSES.find(([v]) => v === (entry.status || ''))?.[1] || '';
                  const inLater = Boolean(plans.reach[lenderName] && !plans.reach[lenderName].done);

                  return (
                    <div key={lenderName} className="lv46r">
                      <div className="lv46rh">
                        {lender ? (
                          <button
                            type="button"
                            className="lname"
                            onClick={() => openLender(lender.name)}
                          >
                            <b>{lenderName}</b>
                          </button>
                        ) : (
                          <b>{lenderName}</b>
                        )}

                        {isAdmin ? (
                          <>
                            <select
                              aria-label="Type"
                              value={entry.type || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                updatePlans((prev) => ({
                                  ...prev,
                                  target: {
                                    ...prev.target,
                                    [lenderName]: {
                                      ...(prev.target[lenderName] ?? entry),
                                      type: val,
                                    },
                                  },
                                }));
                              }}
                            >
                              {LENDER_TYPES.map(([v, label]) => (
                                <option key={v} value={v}>
                                  {label}
                                </option>
                              ))}
                            </select>
                            <select
                              aria-label="Status"
                              value={entry.status || ''}
                              onChange={(e) => {
                                const val = e.target.value;
                                updatePlans((prev) => ({
                                  ...prev,
                                  target: {
                                    ...prev.target,
                                    [lenderName]: {
                                      ...(prev.target[lenderName] ?? entry),
                                      status: val,
                                    },
                                  },
                                }));
                              }}
                            >
                              {OUTREACH_STATUSES.map(([v, label]) => (
                                <option key={v} value={v}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          </>
                        ) : (
                          (typeLabel || stLabel) && (
                            <span className="lv46m">
                              {[entry.type ? typeLabel : '', stLabel].filter(Boolean).join(' · ')}
                            </span>
                          )
                        )}

                        {fileCount > 0 && (
                          <span className="lv46m">
                            {fileCount} file{fileCount === 1 ? '' : 's'} with us
                          </span>
                        )}

                        {entry.note && <span className="lv46n">{entry.note}</span>}

                        <span className="lr39g" />

                        <button
                          type="button"
                          className="btn gh"
                          onClick={() => (onAskLenders ? onAskLenders() : openAssistant())}
                        >
                          Who fits?
                        </button>

                        {isAdmin && !inLater && (
                          <button
                            type="button"
                            className="btn gh"
                            onClick={() => {
                              updatePlans((prev) => ({
                                ...prev,
                                reach: {
                                  ...prev.reach,
                                  [lenderName]: { due: '', note: '', at: today },
                                },
                              }));
                              setTab('later');
                            }}
                          >
                            Reach out later
                          </button>
                        )}

                        {isAdmin && (
                          <button
                            type="button"
                            className="btn gh"
                            aria-label="Remove"
                            onClick={() =>
                              updatePlans((prev) => ({
                                ...prev,
                                target: {
                                  ...prev.target,
                                  [lenderName]: {
                                    ...(prev.target[lenderName] ?? entry),
                                    off: today,
                                  },
                                },
                              }))
                            }
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="empty">
                {q ? (
                  <>
                    No target institutions match "{search.trim()}".{' '}
                    <button type="button" className="lnk" onClick={() => setSearch('')}>
                      Clear search
                    </button>
                  </>
                ) : (
                  'No target institutions yet. Add one above with “Want to work with”.'
                )}
              </div>
            )
          )}

          {tab === 'all' && (
            filteredPerf.length ? (
              isMobile ? (
                <div className="lendMobList">
                  {filteredPerf.map((l) => {
                    const rec = l.lender;
                    const open = () => openLender(rec.name);
                    const docs = lenderDocProgress(checklistQ.data ?? [], docsByLender.get(rec.id) ?? []);
                    const agr = LAGR_ST.find((s) => s.id === (rec.agrStatus || 'pending')) || LAGR_ST[0];
                    const outcomeText =
                      l.won || l.lost
                        ? [l.won ? `${l.won} sanctioned` : '', l.lost ? `${l.lost} rejected` : '']
                            .filter(Boolean)
                            .join(' · ')
                        : 'none decided';

                    return (
                      <div key={rec.id} className="mcard lendMobCard" onClick={open}>
                        <div className="mcardTop">
                          <div className="lendMobHead">
                            <span className="mcardName">{rec.name}</span>
                            <span
                              className="mono lendMobDisb"
                              style={{ color: l.disb ? 'var(--gold)' : 'var(--dim)' }}
                            >
                              {l.disb ? `₹${fmtA(l.disb)} Cr` : '—'}
                            </span>
                          </div>
                          {rec.spoc && <div className="lendMobSpoc">{rec.spoc}</div>}
                          <div className="mcardMeta">
                            <span className="mchip">{l.n} files</span>
                            <span className="mchip">{outcomeText}</span>
                            {l.avgTat != null && <span className="mchip">{l.avgTat}d TAT</span>}
                            {rec.payoutPct != null && <span className="mchip">{rec.payoutPct}% payout</span>}
                          </div>
                          <div className="mcardControls" onClick={(e) => e.stopPropagation()}>
                            {isAdmin ? (
                              <StatusSelect
                                status={rec.agrStatus || 'pending'}
                                list={LAGR_ST}
                                compact
                                onChange={(v) => patchAgreement(rec, v)}
                              />
                            ) : (
                              <span className="lendAgrLabel" style={{ color: agr.c }}>
                                {agr.s}
                              </span>
                            )}
                            {docs.need.length > 0 && (
                              <DocButton
                                need={docs.need.length}
                                inHand={docs.inHand.length}
                                queryCount={docs.query.length}
                                hasOutstanding={docs.pending.length + docs.query.length > 0}
                                onClick={open}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="tw lendTw">
                  <table className="lendT">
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
                      {filteredPerf.map((l) => {
                        const rec = l.lender;
                        const open = () => openLender(rec.name);
                        const docs = lenderDocProgress(checklistQ.data ?? [], docsByLender.get(rec.id) ?? []);
                        const agr = LAGR_ST.find((s) => s.id === (rec.agrStatus || 'pending')) || LAGR_ST[0];
                        const total = Math.max(l.won + l.lost, 1);

                        return (
                          <tr
                            key={rec.id}
                            className="lendAppRow"
                            onClick={(e) => {
                              const target = e.target as HTMLElement;
                              if (target.closest('button, select, input, a')) return;
                              open();
                            }}
                          >
                            <td className="nm">
                              <button
                                type="button"
                                className="lname"
                                title={rec.spoc ? `${rec.name} · ${rec.spoc}` : rec.name}
                                onClick={open}
                              >
                                {rec.name}
                              </button>
                            </td>
                            <td>
                              {isAdmin ? (
                                <StatusSelect
                                  status={rec.agrStatus || 'pending'}
                                  list={LAGR_ST}
                                  compact
                                  onChange={(v) => patchAgreement(rec, v)}
                                />
                              ) : (
                                <span className="lendAgrLabel" style={{ color: agr.c }}>
                                  {agr.s}
                                </span>
                              )}
                            </td>
                            <td>
                              {docs.need.length > 0 ? (
                                <DocButton
                                  need={docs.need.length}
                                  inHand={docs.inHand.length}
                                  queryCount={docs.query.length}
                                  hasOutstanding={docs.pending.length + docs.query.length > 0}
                                  onClick={open}
                                />
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="mono" style={{ textAlign: 'right' }}>
                              {l.n}
                            </td>
                            <td className="mono" style={{ textAlign: 'right' }}>
                              {l.logged ? `₹${fmtA(l.logged)} Cr` : '—'}
                            </td>
                            <td className="mono" style={{ textAlign: 'right' }}>
                              {l.sanc ? `₹${fmtA(l.sanc)} Cr` : '—'}
                            </td>
                            <td
                              className="mono"
                              style={{ textAlign: 'right', color: l.disb ? 'var(--gold)' : 'inherit' }}
                            >
                              {l.disb ? `₹${fmtA(l.disb)} Cr` : '—'}
                            </td>
                            <td
                              className="mono"
                              style={{
                                textAlign: 'right',
                                color: l.avgTat != null && l.avgTat > 30 ? 'var(--red)' : 'var(--mut)',
                              }}
                            >
                              {l.avgTat != null ? `${l.avgTat}d` : '—'}
                            </td>
                            <td>
                              <span className="lendOutcome">
                                <span className="lendOutcomeBar">
                                  <i style={{ width: `${(l.won / total) * 100}%`, background: 'var(--gold)' }} />
                                  <i style={{ width: `${(l.lost / total) * 100}%`, background: 'var(--red)', opacity: 0.7 }} />
                                </span>
                                <span className="mono lendOutcomeLabel">{l.won}W · {l.lost}L</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : (
              <div className="empty">
                {q ? (
                  <>
                    No lenders match "{search.trim()}".{' '}
                    <button type="button" className="lnk" onClick={() => setSearch('')}>
                      Clear search
                    </button>
                  </>
                ) : (
                  'No lenders yet.'
                )}
              </div>
            )
          )}
        </div>
      </div>
    </>
  );
};

export default Lenders;
