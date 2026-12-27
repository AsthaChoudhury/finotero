import { useEffect, useMemo, useState, type CSSProperties, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { REM_WIN, REM_KINDS } from '../types/reminder';
import { IconWhatsapp, IconClock } from '../components/icons/icon';
import { CommonActions } from '../components/shared/CommonActions';
import { CustomerComposer } from '../components/shared/Composers';
import { showToast } from '../components/shared/Toast';
import { api, errorMessage, unwrap, type ApiEnvelope } from '../lib/api';
import { toMeeting } from '../lib/book';
import { openMeeting } from '../lib/meetingBus';
import { addDays, buildReminders, type ReminderRow } from '../lib/reminders';
import {
  fetchApplication,
  queryKeys,
  useAllCompanyDocuments,
  useApplications,
  useChecklistItems,
  useCompanies,
  useDeals,
  useLenders,
  useMeetings,
  useSettings,
  type ApiApplication,
} from '../lib/queries';

const MOVABLE = ['followup', 'quiet'] as const;
const MAX_VISIBLE = 60;

type MsgKind = 'status' | 'docs' | 'nudge';
const msgKindFor = (k: string): MsgKind => (k === 'status' ? 'status' : k === 'docs' ? 'docs' : 'nudge');

interface QueueItem {
  companyId: string;
  dealId?: string;
  kind: MsgKind;
}

interface ActiveQueue {
  items: QueueItem[];
  clearRowIds: string[];
}

type DateMoveChanges = {
  nextActionDate?: string;
  snoozeUntil?: string;
};

const isoLocalDay = (d = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

const normalizeSavedApp = (app: ApiApplication): ApiApplication => ({
  ...app,
  status: String(app.status).toLowerCase(),
  holdFromStatus: app.holdFromStatus ? app.holdFromStatus.toLowerCase() : null,
});

const routeForReminder = (r: ReminderRow): string | null => {
  if (r.appId) return `/file/${r.appId}`;
  if (r.cid) return `/customers/${r.cid}`;
  if (r.lender) return `/lenders/${encodeURIComponent(r.lender)}`;
  return null;
};

export const Reminders: FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const companiesQ = useCompanies();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const lendersQ = useLenders();
  const meetingsQ = useMeetings();
  const checklistQ = useChecklistItems();
  const docsQ = useAllCompanyDocuments();
  const settingsQ = useSettings();

  const queries = [companiesQ, dealsQ, appsQ, lendersQ, meetingsQ, checklistQ, docsQ];

  // Fetch fresh server state before issuing date-only updates so stale client caches
  // never overwrite remarks, amounts, next action text, lender, product, or sibling dates.
  const moveAppDate = useMutation({
    mutationFn: async ({ appId, changes }: { appId: string; changes: DateMoveChanges }) => {
      const fresh = await fetchApplication(appId);
      const body = {
        lenderRemarks: fresh.lenderRemarks,
        loggedAmount: fresh.loggedAmount,
        sanctionedAmount: fresh.sanctionedAmount,
        nextAction: fresh.nextAction,
        nextActionDate: changes.nextActionDate !== undefined ? changes.nextActionDate : fresh.nextActionDate,
        snoozeUntil: changes.snoozeUntil !== undefined ? changes.snoozeUntil : fresh.snoozeUntil,
        lenderId: fresh.lenderId,
        productId: fresh.productId,
      };
      const saved = unwrap((await api.put<ApiEnvelope<ApiApplication>>(`/api/v1/applications/${appId}`, body)).data);
      return normalizeSavedApp(saved);
    },
    onMutate: ({ appId, changes }) => {
      const prevList = qc.getQueryData<ApiApplication[]>(queryKeys.applications);
      const prevOne = qc.getQueryData<ApiApplication>(queryKeys.application(appId));

      if (prevList) {
        qc.setQueryData<ApiApplication[]>(
          queryKeys.applications,
          prevList.map((item) => (item.id === appId ? { ...item, ...changes } : item)),
        );
      }
      if (prevOne) {
        qc.setQueryData<ApiApplication>(queryKeys.application(appId), { ...prevOne, ...changes });
      }

      return () => {
        if (prevList) qc.setQueryData(queryKeys.applications, prevList);
        if (prevOne) qc.setQueryData(queryKeys.application(appId), prevOne);
      };
    },
    onSuccess: (saved) => {
      const prevList = qc.getQueryData<ApiApplication[]>(queryKeys.applications);
      if (prevList) {
        qc.setQueryData<ApiApplication[]>(
          queryKeys.applications,
          prevList.map((item) => (item.id === saved.id ? saved : item)),
        );
      }
      if (qc.getQueryData<ApiApplication>(queryKeys.application(saved.id))) {
        qc.setQueryData(queryKeys.application(saved.id), saved);
      }
    },
    onError: (_err, _vars, rollback) => {
      rollback?.();
    },
    onSettled: (_data, _err, { appId }) => {
      qc.invalidateQueries({ queryKey: queryKeys.applications });
      qc.invalidateQueries({ queryKey: queryKeys.application(appId) });
    },
  });

  const all = useMemo<ReminderRow[]>(() => {
    const [companies, deals, applications, lenders, meetings, checklist, companyDocs] = [
      companiesQ.data,
      dealsQ.data,
      appsQ.data,
      lendersQ.data,
      meetingsQ.data,
      checklistQ.data,
      docsQ.data,
    ];
    if (!companies || !deals || !applications || !lenders || !meetings || !checklist || !companyDocs) return [];
    const built = buildReminders({
      companies,
      deals,
      applications,
      lenders,
      meetings: meetings.map(toMeeting),
      checklist,
      companyDocs,
    });
    const seenIds = new Set<string>();
    return built.filter((r) => {
      if (seenIds.has(r.id)) return false;
      seenIds.add(r.id);
      return true;
    });
  }, [companiesQ.data, dealsQ.data, appsQ.data, lendersQ.data, meetingsQ.data, checklistQ.data, docsQ.data]);

  const [winPicked, setWin] = useState<string | null>(null);
  const win = winPicked ?? settingsQ.data?.remDefaultWin ?? 'now';
  const [kind, setKind] = useState('');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const pushDays = settingsQ.data?.remPushDays ?? 3;
  const [activeQueue, setActiveQueue] = useState<ActiveQueue | null>(null);
  const [qi, setQi] = useState(0);
  const [note, setNote] = useState<ReminderRow | null>(null);
  const [movingIds, setMovingIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!note) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setNote(null);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [note]);

  const startQueue = (rows: ReminderRow[], clearRowIds: string[] = []) => {
    const seen = new Set<string>();
    const items = rows
      .filter((r) => r.cid)
      .map((r) => ({ companyId: r.cid!, dealId: r.dealId, kind: msgKindFor(r.kind) }))
      .filter((x) => {
        const k = `${x.companyId}|${x.kind === 'status' ? (x.dealId ?? '') : ''}|${x.kind}`;
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    if (!items.length) {
      showToast('Pick reminders for a customer first');
      return;
    }
    setQi(0);
    setActiveQueue({ items, clearRowIds });
  };

  const clearQueuedSelection = (rowIds: string[]) => {
    if (!rowIds.length) return;
    setSel((prev) => {
      const next = { ...prev };
      rowIds.forEach((id) => {
        delete next[id];
      });
      return next;
    });
  };

  const advanceQueue = () => {
    if (!activeQueue) return;
    if (qi + 1 < activeQueue.items.length) {
      setQi(qi + 1);
      return;
    }
    clearQueuedSelection(activeQueue.clearRowIds);
    setActiveQueue(null);
  };

  const noteText = (r: ReminderRow) => {
    if ((r.kind === 'followup' || r.kind === 'quiet') && r.appId) {
      return appsQ.data?.find((a) => a.id === r.appId)?.lenderRemarks || 'No remarks on record for this file yet.';
    }
    if (r.kind === 'meeting' && r.meetId) {
      return meetingsQ.data?.find((m) => m.id === r.meetId)?.note || 'No notes added to this meeting yet.';
    }
    return r.sub || 'No further detail on this reminder.';
  };

  const moveOn = async (rows: ReminderRow[], n: number, clearFromSelection = false) => {
    const today = isoLocalDay();
    const apps = appsQ.data ?? [];
    const updates = new Map<string, { changes: DateMoveChanges; rowIds: string[] }>();

    rows
      .filter((r) => (MOVABLE as readonly string[]).includes(r.kind) && r.appId)
      .forEach((r) => {
        const app = apps.find((a) => a.id === r.appId);
        if (!app || movingIds[app.id]) return;

        const entry = updates.get(app.id) ?? { changes: {}, rowIds: [] };
        const base = r.due && r.due > today ? r.due : today;

        if (r.kind === 'followup') {
          entry.changes.nextActionDate = addDays(base, n);
        }
        if (r.kind === 'quiet') {
          entry.changes.snoozeUntil = addDays(today, n);
        }

        if (!entry.rowIds.includes(r.id)) {
          entry.rowIds.push(r.id);
        }
        updates.set(app.id, entry);
      });

    if (!updates.size) {
      showToast('Only follow-ups and quiet files can be moved');
      return;
    }

    const entries = [...updates.entries()];
    setMovingIds((prev) => {
      const next = { ...prev };
      entries.forEach(([appId]) => {
        next[appId] = true;
      });
      return next;
    });

    try {
      const results = await Promise.allSettled(
        entries.map(([appId, { changes }]) => moveAppDate.mutateAsync({ appId, changes })),
      );

      let succeeded = 0;
      const clearedIds: string[] = [];
      let firstError: unknown = null;

      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          succeeded++;
          if (clearFromSelection) {
            clearedIds.push(...entries[idx][1].rowIds);
          }
        } else if (!firstError) {
          firstError = res.reason;
        }
      });

      if (clearedIds.length) {
        clearQueuedSelection(clearedIds);
      }

      if (succeeded > 0 && !firstError) {
        showToast(`Moved ${succeeded} file${succeeded === 1 ? '' : 's'} by ${n} day${n === 1 ? '' : 's'}`);
      } else if (succeeded > 0 && firstError) {
        showToast(
          `Moved ${succeeded} of ${entries.length} files; ${errorMessage(firstError, 'some updates failed')}`,
          5000,
        );
      } else if (firstError) {
        showToast(errorMessage(firstError, 'Could not move reminder'), 5000);
      }
    } finally {
      setMovingIds((prev) => {
        const next = { ...prev };
        entries.forEach(([appId]) => {
          delete next[appId];
        });
        return next;
      });
    }
  };

  const inWindow = useMemo(() => {
    const days = (REM_WIN.find((w) => w[0] === win) || REM_WIN[0])[2];
    return all.filter((r) => (r.due ? (r.late ?? 999) <= days : win === 'all'));
  }, [all, win]);

  const list = useMemo(() => inWindow.filter((r) => !kind || r.kind === kind), [inWindow, kind]);
  const counts = (k: string) => inWindow.filter((r) => r.kind === k).length;

  const visibleList = useMemo(() => list.slice(0, MAX_VISIBLE), [list]);

  const selectableIds = useMemo(
    () => visibleList.filter((r) => r.cid).map((r) => r.id),
    [visibleList],
  );

  const visibleSelectedRows = useMemo(
    () => visibleList.filter((r) => !!r.cid && !!sel[r.id]),
    [visibleList, sel],
  );

  const selCount = visibleSelectedRows.length;
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => sel[id]);
  const anyMoving = Object.keys(movingIds).length > 0;

  const toggleAll = (checked: boolean) => {
    setSel((prev) => {
      const next = { ...prev };
      selectableIds.forEach((id) => {
        if (checked) next[id] = true;
        else delete next[id];
      });
      return next;
    });
  };

  const failed = queries.find((q) => q.isError);
  const loading = queries.some((q) => q.isPending);
  const queueItems = activeQueue?.items;
  const currentQueueItem = queueItems?.[qi];

  return (
    <>
      {queueItems && currentQueueItem && (
        <CustomerComposer
          key={`${currentQueueItem.companyId}|${currentQueueItem.dealId ?? ''}|${currentQueueItem.kind}|${qi}`}
          companyId={currentQueueItem.companyId}
          dealId={currentQueueItem.dealId}
          kind={currentQueueItem.kind}
          queue={queueItems.length > 1 ? { index: qi, total: queueItems.length, onSkip: advanceQueue } : undefined}
          onSent={advanceQueue}
          onClose={() => {
            setActiveQueue(null);
          }}
        />
      )}

      {note && (
        <>
          <div className="overlay" onClick={() => setNote(null)} />
          <div className="modal" role="dialog" aria-label={note.title} style={{ maxWidth: 520 }}>
            <div style={{ padding: '15px 18px 9px' }}>
              <span
                className="remKind"
                style={{ '--rem-c': (REM_KINDS[note.kind] || ['Reminder', '#6B7684'])[1] } as CSSProperties}
              >
                {(REM_KINDS[note.kind] || ['Reminder'])[0]}
              </span>
              <div style={{ fontSize: 'var(--fs-lg)', fontWeight: 600, marginTop: 8 }}>{note.title}</div>
            </div>
            <div style={{ padding: '0 20px 20px' }}>
              <div style={{ fontSize: 'var(--fs-xs)', whiteSpace: 'pre-wrap', lineHeight: 1.65, color: 'var(--mut)' }}>
                {noteText(note)}
              </div>
            </div>
            <div style={{ padding: '11px 18px', borderTop: '1px solid var(--line)', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="button" className="btn" onClick={() => setNote(null)}>
                Close
              </button>
            </div>
          </div>
        </>
      )}

      <div className="top">
        <div>
          <h1>Reminders</h1>
          <div className="subT">Everything due, in one queue</div>
        </div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>

      <div className="body">
        {failed ? (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load reminders: {errorMessage(failed.error)}{' '}
            <button
              type="button"
              className="btn gh"
              style={{ fontSize: 12 }}
              onClick={() => queries.forEach((q) => q.isError && q.refetch())}
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="empty">Loading reminders…</div>
        ) : (
          <div className="remPage">
            <div className="fbar remFbar">
              <div className="tabs">
                {REM_WIN.map(([k, l]) => (
                  <button key={k} type="button" className={`tab${win === k ? ' on' : ''}`} onClick={() => setWin(k)}>
                    {l}
                  </button>
                ))}
              </div>

              <span className="remSummary">
                {list.length} waiting{kind ? ` · ${REM_KINDS[kind][0].toLowerCase()}` : ''}
                {win !== 'all' && list.length === all.length && all.length > 0 ? ' · everything is already due' : ''}
              </span>

              <div className="remBulkBtns">
                <button
                  type="button"
                  className={`btn${selCount ? ' pri' : ' gh'}`}
                  disabled={!selCount}
                  onClick={() =>
                    startQueue(
                      visibleSelectedRows,
                      visibleSelectedRows.map((r) => r.id),
                    )
                  }
                >
                  <IconWhatsapp />
                  Send today{selCount ? ` (${selCount})` : ''}
                </button>
                <button
                  type="button"
                  className="btn gh"
                  title={`Push every selected follow-up out by ${pushDays} days`}
                  disabled={!selCount || anyMoving}
                  onClick={() => void moveOn(visibleSelectedRows, pushDays, true)}
                >
                  <IconClock />
                  Send after {pushDays} day{pushDays === 1 ? '' : 's'}
                </button>
              </div>
            </div>

            {selectableIds.length > 0 && (
              <div className="remSelBar">
                <label className="remSelAll">
                  <input type="checkbox" checked={allSelected} onChange={(e) => toggleAll(e.target.checked)} />
                  Select all in view
                </label>
                {selCount > 0 && (
                  <button type="button" className="lnk remClearSel" onClick={() => setSel({})}>
                    Clear selection
                  </button>
                )}
                <span className="remSelHint">Manual only — nothing is sent unless you pick it and press Send</span>
              </div>
            )}

            {inWindow.length > 0 && (
              <div className="remChips">
                <button type="button" className={`fchip${kind ? '' : ' on'}`} onClick={() => setKind('')}>
                  All
                </button>
                {Object.keys(REM_KINDS)
                  .filter((k) => counts(k))
                  .map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`fchip${kind === k ? ' on' : ''}`}
                      onClick={() => setKind(k)}
                    >
                      <i style={{ background: REM_KINDS[k][1] }} />
                      {REM_KINDS[k][0]}
                      <b className="mono">{counts(k)}</b>
                    </button>
                  ))}
              </div>
            )}

            <div className="panel remPanel">
              {visibleList.length ? (
                <>
                  {visibleList.map((r) => {
                    const [lab, col] = REM_KINDS[r.kind] || ['Reminder', '#6B7684'];
                    const canSend = !!r.cid && ['status', 'docs', 'followup', 'quiet'].includes(r.kind);
                    const navTo = routeForReminder(r);
                    const isRowMoving = !!(r.appId && movingIds[r.appId]);
                    const dueTone =
                      r.late == null ? 'isUndated' : r.late < 0 ? 'isOverdue' : r.late === 0 ? 'isTodayDue' : 'isUpcoming';

                    return (
                      <div
                        key={r.id}
                        className={`li remRow${r.late != null && r.late < 0 ? ' isLate' : r.late === 0 ? ' isToday' : ''}${navTo ? ' isNavigable' : ''}`}
                        onClick={navTo ? () => navigate(navTo) : undefined}
                      >
                        {r.cid ? (
                          <input
                            type="checkbox"
                            className="remCheck"
                            checked={!!sel[r.id]}
                            aria-label="Select this reminder"
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setSel((prev) => ({ ...prev, [r.id]: e.target.checked }))}
                          />
                        ) : (
                          <span className="remCheckSpacer" aria-hidden="true" />
                        )}

                        <button
                          type="button"
                          className="remKind"
                          title={canSend ? 'Click to see the message' : r.kind === 'meeting' ? 'Click to edit' : 'Click for details'}
                          style={{ '--rem-c': col } as CSSProperties}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (canSend) startQueue([r]);
                            else if (r.kind === 'meeting' && r.meetId) openMeeting({ id: r.meetId });
                            else setNote(r);
                          }}
                        >
                          {lab}
                        </button>

                        <div
                          className="remBody"
                          role={navTo ? 'link' : undefined}
                          tabIndex={navTo ? 0 : undefined}
                          onKeyDown={
                            navTo
                              ? (e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    navigate(navTo);
                                  }
                                }
                              : undefined
                          }
                        >
                          <div className="hname">{r.title}</div>
                          <div className="hsub">{r.sub}</div>
                        </div>

                        <span className={`mono remDue ${dueTone}`}>
                          {r.due
                            ? r.late! < 0
                              ? `${-r.late!}d late`
                              : r.late === 0
                                ? `today${r.time ? ' ' + r.time : ''}`
                                : `in ${r.late}d`
                            : '—'}
                        </span>

                        <span className="remActs">
                          {canSend && (
                            <button
                              type="button"
                              className="btn gh remSendBtn"
                              title="Open WhatsApp draft"
                              onClick={(e) => {
                                e.stopPropagation();
                                startQueue([r]);
                              }}
                            >
                              <IconWhatsapp />
                              Send
                            </button>
                          )}
                          {(MOVABLE as readonly string[]).includes(r.kind) && (
                            <>
                              <button
                                type="button"
                                className="lnk remMoveBtn"
                                title="Move on 3 days"
                                aria-label="Move on 3 days"
                                disabled={isRowMoving}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void moveOn([r], 3, false);
                                }}
                              >
                                3d
                              </button>
                              <button
                                type="button"
                                className="lnk remMoveBtn"
                                title="Move on a week"
                                aria-label="Move on a week"
                                disabled={isRowMoving}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void moveOn([r], 7, false);
                                }}
                              >
                                1w
                              </button>
                            </>
                          )}
                        </span>
                      </div>
                    );
                  })}

                  {list.length > MAX_VISIBLE && (
                    <div className="empty remMoreCount">and {list.length - MAX_VISIBLE} more</div>
                  )}
                </>
              ) : (
                <div className="empty">
                  Nothing due{win === 'all' ? '' : ' in this window'}.{' '}
                  {win === 'all' ? 'Every follow-up, update and renewal is clear.' : 'Try a longer window.'}
                </div>
              )}
            </div>

            <div className="takeaway remTakeaway">
              <i className="tkDot" aria-hidden="true" />
              <span>
                <b>Manual:</b> nothing is chased on its own — tick the box on any reminder (or Select all), then choose{' '}
                <b>Send today</b> to open a draft for each customer, or <b>Send after {pushDays} days</b> to push the whole
                selection out instead. A status reminder needs a cadence you have set and a live lender file. Change the push
                interval in Settings, or any single customer's cadence on their own page.
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default Reminders;
