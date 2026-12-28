import { useMemo, useRef, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fmtA,
  isSettled,
  stg,
  type Stage,
} from '../types/pipeline';
import { CommonActions } from '../components/shared/CommonActions';
import { useApplications, useDisbursements, type ApiApplication } from '../lib/queries';
import { paidThisFy } from '../lib/payouts';
import { useStars } from '../lib/useStars';
import { canTransition, useChangeApplicationStatus } from '../lib/mutations';
import { showToast } from '../components/shared/Toast';
import { errorMessage } from '../lib/api';

type DealApp = ApiApplication;

type BoardGroup = {
  id: string;
  name: string;
  stages: Stage[];
  parked?: boolean;
};

const BOARD_GROUPS: BoardGroup[] = [
  {
    id: 'meeting',
    name: 'Meeting',
    stages: [stg('meeting')],
  },
  {
    id: 'docs',
    name: 'Docs',
    stages: [stg('mandate'), stg('docs')],
  },
  {
    id: 'lender',
    name: 'Lender stage',
    stages: [stg('login'), stg('feedback'), stg('queries')],
  },
  {
    id: 'pd',
    name: 'PD & credit',
    stages: [stg('pd'), stg('legal')],
  },
  {
    id: 'sanction',
    name: 'Sanction & term sheet',
    stages: [stg('sanction'), stg('ts')],
  },
  {
    id: 'disbursement',
    name: 'Disbursement',
    stages: [stg('disbpend'), stg('disbursed')],
  },
  {
    id: 'rejected',
    name: 'Rejected',
    parked: true,
    stages: [stg('rejected'), stg('custrej')],
  },
  {
    id: 'hold',
    name: 'Hold',
    parked: true,
    stages: [stg('hold')],
  },
];

const GROUP_C: Record<string, string> = {
  meeting: '#6B7684',
  docs: '#2C7E9B',
  lender: '#0E8A80',
  pd: '#4E9A56',
  sanction: '#9C8420',
  disbursement: '#C06510',
  rejected: '#B23B3B',
  hold: '#8A7B5C',
};

const LANE_LABELS: Record<string, string> = {
  meeting: 'Meeting Pending',
  mandate: 'Mandate Sign',
  docs: 'Docs Pending',
  login: 'Login',
  feedback: 'Lender Feedback Awaited',
  queries: 'Queries Revert Pending',
  pd: 'PD Call',
  legal: 'Legal Vet',
  sanction: 'Sanction Awaited',
  ts: 'TS Acceptance Pending',
  disbpend: 'Disbursement Pending',
  disbursed: 'Disbursed',
  rejected: 'Rejected',
  custrej: 'Customer Rejected',
  hold: 'Hold',
};

const PARK_CAP = 6;

const MIN_VAL_TABS: [number, string][] = [
  [0, 'All'],
  [1, '≥ 1 Cr'],
  [5, '≥ 5 Cr'],
  [25, '≥ 25 Cr'],
];

const ZOOMS = [0.5, 0.65, 0.8, 1];

const amountOf = (app: DealApp) =>
  Number(app.sanctionedAmount || app.loggedAmount) || 0;

const ageOf = (app: DealApp): number => {
  const ref = app.stageAt || app.loginDate;
  if (!ref) return 0;

  const timestamp = new Date(ref).getTime();
  if (!Number.isFinite(timestamp)) return 0;

  return Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 86400000)
  );
};

const groupByCustomer = (list: DealApp[]): DealApp[][] => {
  const map = new Map<string, DealApp[]>();
  list.forEach((app) => {
    const key = app.companyId;
    const bucket = map.get(key);
    if (bucket) bucket.push(app);
    else map.set(key, [app]);
  });
  return [...map.values()];
};

export const Deals: FC = () => {
  const navigate = useNavigate();
  const appsQ = useApplications();
  const disbQ = useDisbursements();
  const { stars } = useStars();
  const starred = useMemo(() => new Set(stars), [stars]);
  const changeStatus = useChangeApplicationStatus();
  const boardRef = useRef<HTMLDivElement>(null);

  const [minVal, setMinVal] = useState(0);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<string | null>(null);
  const [overGroup, setOverGroup] = useState<string | null>(null);
  const [expandedStacks, setExpandedStacks] = useState<Record<string, boolean>>({});
  const [expandedParked, setExpandedParked] = useState<Record<string, boolean>>({});

  const [zoom, setZoomState] = useState(() => {
    try {
      const saved = Number(localStorage.getItem('finotero.dealZoom'));
      return Number.isFinite(saved) && saved >= 0.3 && saved <= 1
        ? Math.round(saved * 100) / 100
        : 1;
    } catch {
      return 1;
    }
  });

  const setZoom = (value: number) => {
    const clamped = Math.max(0.3, Math.min(1, Math.round(value * 100) / 100));
    setZoomState(clamped);

    try {
      localStorage.setItem('finotero.dealZoom', String(clamped));
    } catch {
      // Ignore unavailable localStorage.
    }
  };

  const stepZoom = (direction: 1 | -1) => {
    const next =
      direction > 0
        ? ZOOMS.find((z) => z > zoom + 0.001)
        : [...ZOOMS].reverse().find((z) => z < zoom - 0.001);

    setZoom(next ?? zoom);
  };

  const fitZoom = () => {
    const measureAndSet = (currentZoom: number): number | null => {
      const board = boardRef.current;
      if (!board) return null;
      const cols = board.querySelectorAll('.dcol');
      if (!cols.length) return null;

      const first = cols[0].getBoundingClientRect();
      const last = cols[cols.length - 1].getBoundingClientRect();
      const room = board.getBoundingClientRect().right - first.left - 6;
      const used = last.right - first.left;

      if (room <= 0 || used <= 0) return null;
      if (used <= room && currentZoom < 1 && used > room * 0.97) return null;

      const next = Math.max(
        0.3,
        Math.min(1, Math.floor((currentZoom * room / used) * 100) / 100)
      );
      setZoom(next);
      return next;
    };

    const nextZoom = measureAndSet(zoom);
    if (nextZoom != null) {
      requestAnimationFrame(() => {
        measureAndSet(nextZoom);
      });
    }
  };

  const failedQ = [appsQ, disbQ].find((q) => q.isError);
  const applications = useMemo(() => appsQ.data ?? [], [appsQ.data]);

  const disbursements = disbQ.data;

  // Disbursed shows only files paid out this financial year.
  const filteredApplications = useMemo(() => {
    const paid = paidThisFy(applications, disbursements ?? []);
    return applications.filter(
      (app) => amountOf(app) >= minVal && (app.status !== 'disbursed' || paid.has(app.id))
    );
  }, [applications, disbursements, minVal]);

  const groups = useMemo(() => {
    return BOARD_GROUPS.map((group) => {
      const groupApplications = filteredApplications.filter((app) =>
        group.stages.some((stage) => stage.id === app.status)
      );

      const lanes = group.stages.map((stage) => {
        const list = groupApplications
          .filter((app) => app.status === stage.id)
          .sort((a, b) => amountOf(b) - amountOf(a));

        return {
          id: stage.id,
          label: LANE_LABELS[stage.id] || stage.name,
          stage,
          list,
          total: list.reduce(
            (sum, app) => sum + amountOf(app),
            0
          ),
        };
      });

      return {
        ...group,
        label: group.name,
        color: GROUP_C[group.id] || 'var(--line2)',
        lanes,
        count: groupApplications.length,
        total: lanes.reduce((sum, lane) => sum + lane.total, 0),
      };
    });
  }, [filteredApplications]);

  const liveGroups = useMemo(
    () => groups.filter((group) => !group.parked),
    [groups]
  );

  const parkedGroups = useMemo(
    () => groups.filter((group) => group.parked),
    [groups]
  );

  const jumpToGroup = (groupId: string) => {
    document.getElementById(`dg_${groupId}`)?.scrollIntoView({
      behavior: 'smooth',
      inline: 'start',
      block: 'nearest',
    });
  };

  const clearDrag = () => {
    setDragId(null);
    setOverStage(null);
    setOverGroup(null);
  };

  // Status changes continue to use the original validation and mutation.
  const handleDropStage = (
    droppedId: string | null,
    targetStage: string
  ) => {
    const app = applications.find(
      (item) => item.id === droppedId
    );

    clearDrag();

    if (!app || app.status === targetStage) return;

    if (!canTransition(app.status, targetStage, app.holdFromStatus)) {
      showToast(
        `Can't move ${app.companyName} from ${stg(app.status).short
        } straight to ${stg(targetStage).short}`,
        4000
      );
      return;
    }

    changeStatus.mutate({
      app,
      to: targetStage,
    });
  };

  const handleDropGroup = (
    droppedId: string | null,
    group: BoardGroup
  ) => {
    const app = applications.find(
      (item) => item.id === droppedId
    );

    clearDrag();

    if (!app) return;

    if (group.stages.length === 1) {
      handleDropStage(app.id, group.stages[0].id);
      return;
    }

    // Do not change sub-stages implicitly when dropped on the card's own group header.
    if (group.stages.some((stage) => stage.id === app.status)) {
      return;
    }

    const validTargets = group.stages.filter((stage) =>
      canTransition(app.status, stage.id, app.holdFromStatus)
    );

    if (!validTargets.length) {
      showToast(
        `Can't move ${app.companyName} from ${stg(app.status).short} straight to ${group.name}`,
        4000
      );
      return;
    }

    changeStatus.mutate({
      app,
      to: validTargets[0].id,
    });
  };

  const toggleStack = (stackKey: string) => {
    setExpandedStacks((prev) => ({
      ...prev,
      [stackKey]: !prev[stackKey],
    }));
  };

  const toggleParkedMore = (laneId: string) => {
    setExpandedParked((prev) => ({
      ...prev,
      [laneId]: !prev[laneId],
    }));
  };

  const startCardDrag = (
    event: React.DragEvent<HTMLElement>,
    appId: string
  ) => {
    event.stopPropagation();
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', appId);
    setDragId(appId);
  };

  return (
    <div className="dealsPage">
      <div className="top">
        <div>
          <h1>Deals</h1>
          <div className="subT">
            Every file with a lender, by stage
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: 9,
            alignItems: 'center',
            flexWrap: 'wrap',
          }}
        >
          <div className="tabs">
            {MIN_VAL_TABS.map(([value, label]) => (
              <button
                key={value}
                className={`tab${minVal === value ? ' on' : ''}`}
                onClick={() => setMinVal(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <CommonActions />
        </div>
      </div>

      <div className="body">
        {failedQ ? (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load deals: {errorMessage(failedQ.error)}{' '}
            <button
              className="btn gh"
              style={{ fontSize: 11 }}
              onClick={() => [appsQ, disbQ].forEach((q) => q.isError && q.refetch())}
            >
              Retry
            </button>
          </div>
        ) : appsQ.isPending || disbQ.isPending ? (
          <div className="empty">Loading deals…</div>
        ) : (
          <>
            {/* Prototype-style grouped stage summary */}
            <div className="dFlow" style={{ marginBottom: 14 }}>
              {liveGroups.map((group, index) => (
                <div
                  key={group.id}
                  style={{ display: 'contents' }}
                >
                  <button
                    type="button"
                    className={`dFlowI${group.count === 0 ? ' muted' : ''}`}
                    data-group={group.id}
                    title={`Jump to ${group.label}`}
                    onClick={() => jumpToGroup(group.id)}
                  >
                    <span className="dFlowN">
                      <i style={{ background: group.color }} />
                      {group.label}
                    </span>
                    <span className="mono dFlowV">
                      {group.count}
                    </span>
                  </button>
                  {index < liveGroups.length - 1 && (
                    <span className="dFlowA" aria-hidden="true">›</span>
                  )}
                </div>
              ))}

              <span style={{ flex: 1 }} />

              {parkedGroups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className="dFlowI muted"
                  data-group={group.id}
                  title={`Jump to ${group.label}`}
                  onClick={() => jumpToGroup(group.id)}
                >
                  <span className="dFlowN">
                    <i style={{ background: group.color }} />
                    {group.label}
                  </span>
                  <span className="mono dFlowV">
                    {group.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Board instructions and zoom */}
            <div className="dealsToolbar">
              <span className="dealsHint">
                Drag a card onto a column, or onto a status inside a grouped column, to move it.
              </span>

              <span
                role="group"
                aria-label="Zoom"
              >
                <button
                  type="button"
                  className="btn gh"
                  title="Zoom out"
                  aria-label="Zoom out"
                  disabled={zoom <= ZOOMS[0] + 0.001}
                  onClick={() => stepZoom(-1)}
                >
                  −
                </button>

                <span className="mono dealZoomPct">
                  {Math.round(zoom * 100)}%
                </span>

                <button
                  type="button"
                  className="btn gh"
                  title="Zoom in"
                  aria-label="Zoom in"
                  disabled={zoom >= 1 - 0.001}
                  onClick={() => stepZoom(1)}
                >
                  +
                </button>

                <button
                  type="button"
                  className="btn gh"
                  title="Fit every column on screen"
                  aria-label="Fit every column on screen"
                  onClick={fitZoom}
                >
                  Fit all
                </button>

                {zoom < 0.999 && (
                  <button
                    type="button"
                    className="btn gh"
                    title="Back to full size"
                    aria-label="Back to full size"
                    onClick={() => setZoom(1)}
                  >
                    100%
                  </button>
                )}
              </span>
            </div>

            {/* Grouped Kanban board */}
            <div
              id="dealBoard"
              ref={boardRef}
              className="dBoard"
              style={{ zoom }}
              onDragEnd={clearDrag}
            >
              {groups.map((group) => (
                <div
                  key={group.id}
                  id={`dg_${group.id}`}
                  className={`dcol dgrp${group.parked ? ' parked' : ''}${overGroup === group.id ? ' over' : ''}`}
                  onDragOver={(event) => {
                    event.preventDefault();
                    if (overStage !== null) setOverStage(null);
                    if (overGroup !== group.id) setOverGroup(group.id);
                  }}
                  onDragLeave={(event) => {
                    if (
                      !event.currentTarget.contains(
                        event.relatedTarget as Node | null
                      )
                    ) {
                      setOverGroup(null);
                    }
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const droppedId = event.dataTransfer.getData('text/plain');
                    handleDropGroup(droppedId || dragId, group);
                  }}
                >
                  <div
                    className="dcolH"
                    style={{
                      borderTopColor: group.color,
                    }}
                  >
                    <span className="dgName">
                      {group.label}
                    </span>

                    <span className="dgTot mono">
                      {group.count}
                    </span>
                  </div>

                  {group.lanes.map((lane) => {
                    const isMulti = group.lanes.length > 1;
                    const showAll = !!expandedParked[lane.id];
                    const extra =
                      group.parked && !showAll && lane.list.length > PARK_CAP
                        ? lane.list.length - PARK_CAP
                        : 0;
                    const parkedList = extra
                      ? lane.list.slice(0, PARK_CAP)
                      : lane.list;
                    const activeCustomerGroups = group.parked
                      ? []
                      : groupByCustomer(lane.list);

                    return (
                      <div
                        key={lane.id}
                        className={`dsub${isMulti ? '' : ' solo'}${overStage === lane.id ? ' over' : ''}`}
                        onDragOver={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          if (overGroup !== null) setOverGroup(null);
                          if (overStage !== lane.id) setOverStage(lane.id);
                        }}
                        onDragLeave={(event) => {
                          if (
                            !event.currentTarget.contains(
                              event.relatedTarget as Node | null
                            )
                          ) {
                            setOverStage(null);
                          }
                        }}
                        onDrop={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          const droppedId =
                            event.dataTransfer.getData('text/plain');
                          handleDropStage(droppedId || dragId, lane.id);
                        }}
                      >
                        {isMulti && (
                          <div className="dsubH">
                            <i style={{ background: lane.stage.c }} />
                            <span>{lane.label}</span>
                            <b className="mono">{lane.list.length}</b>
                          </div>
                        )}

                        <div className="dcolB">
                          {group.parked ? (
                            <>
                              {parkedList.map((app) => {
                                const amount = amountOf(app);
                                const isDragging = dragId === app.id;
                                return (
                                  <div
                                    key={app.id}
                                    className={`deal dmini${isDragging ? ' dragging' : ''}`}
                                    draggable
                                    role="button"
                                    tabIndex={0}
                                    onDragStart={(event) => startCardDrag(event, app.id)}
                                    onClick={() => navigate(`/file/${app.id}`)}
                                    onKeyDown={(event) => {
                                      if (event.target !== event.currentTarget) return;
                                      if (
                                        event.key === 'Enter' ||
                                        event.key === ' '
                                      ) {
                                        event.preventDefault();
                                        navigate(`/file/${app.id}`);
                                      }
                                    }}
                                    title={`${app.companyName} · ${app.lenderName || 'Unassigned'}`}
                                  >
                                    <span
                                      role="link"
                                      tabIndex={0}
                                      className="heroLink"
                                      title={app.companyName}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        navigate(`/customers/${app.companyId}`);
                                      }}
                                      onKeyDown={(event) => {
                                        if (
                                          event.key === 'Enter' ||
                                          event.key === ' '
                                        ) {
                                          event.preventDefault();
                                          event.stopPropagation();
                                          navigate(`/customers/${app.companyId}`);
                                        }
                                      }}
                                    >
                                      {app.companyName}
                                    </span>

                                    {amount > 0 && (
                                      <span className="dminiV mono">
                                        ₹{fmtA(amount)} Cr
                                      </span>
                                    )}

                                    <span
                                      className={`dminiL${!app.lenderName ? ' fxUnassigned' : ''}`}
                                    >
                                      {app.lenderName || 'Unassigned'}
                                    </span>
                                  </div>
                                );
                              })}

                              {extra > 0 && (
                                <button
                                  type="button"
                                  className="dMore"
                                  onClick={() => toggleParkedMore(lane.id)}
                                >
                                  Show {extra} more
                                </button>
                              )}

                              {showAll && lane.list.length > PARK_CAP && (
                                <button
                                  type="button"
                                  className="dMore"
                                  onClick={() => toggleParkedMore(lane.id)}
                                >
                                  Show fewer
                                </button>
                              )}
                            </>
                          ) : (
                            activeCustomerGroups.map((custApps) => {
                              if (custApps.length === 1) {
                                const app = custApps[0];
                                const amount = amountOf(app);
                                const highValue = amount >= 1;
                                const isDragging = dragId === app.id;

                                return (
                                  <div
                                    key={app.id}
                                    className={`deal dU${highValue ? ' hi' : ''}${isDragging ? ' dragging' : ''}`}
                                    draggable
                                    role="button"
                                    tabIndex={0}
                                    onDragStart={(event) => startCardDrag(event, app.id)}
                                    onClick={() => navigate(`/file/${app.id}`)}
                                    onKeyDown={(event) => {
                                      if (event.target !== event.currentTarget) return;
                                      if (
                                        event.key === 'Enter' ||
                                        event.key === ' '
                                      ) {
                                        event.preventDefault();
                                        navigate(`/file/${app.id}`);
                                      }
                                    }}
                                    title={`${app.companyName} · ${app.lenderName || 'Unassigned'}`}
                                  >
                                    <div className="dTop">
                                      <span
                                        role="link"
                                        tabIndex={0}
                                        className="heroLink dName"
                                        title={app.companyName}
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          navigate(`/customers/${app.companyId}`);
                                        }}
                                        onKeyDown={(event) => {
                                          if (
                                            event.key === 'Enter' ||
                                            event.key === ' '
                                          ) {
                                            event.preventDefault();
                                            event.stopPropagation();
                                            navigate(`/customers/${app.companyId}`);
                                          }
                                        }}
                                      >
                                        {starred.has(app.companyId) && <span className="dStar" role="img" aria-label="Starred">★</span>}
                                        {app.companyName}
                                      </span>

                                      {amount > 0 && (
                                        <span className="dAmt mono">
                                          ₹{fmtA(amount)} Cr
                                        </span>
                                      )}
                                    </div>

                                    <span
                                      role={app.lenderName ? 'link' : undefined}
                                      tabIndex={app.lenderName ? 0 : undefined}
                                      className={`heroLink dLender${!app.lenderName ? ' fxUnassigned' : ''}`}
                                      onClick={(event) => {
                                        if (!app.lenderName) return;
                                        event.stopPropagation();
                                        navigate(`/lenders/${encodeURIComponent(app.lenderName)}`);
                                      }}
                                      onKeyDown={(event) => {
                                        if (!app.lenderName) return;
                                        if (
                                          event.key === 'Enter' ||
                                          event.key === ' '
                                        ) {
                                          event.preventDefault();
                                          event.stopPropagation();
                                          navigate(`/lenders/${encodeURIComponent(app.lenderName)}`);
                                        }
                                      }}
                                    >
                                      {app.lenderName || 'Unassigned'}
                                    </span>

                                    {app.productName && (
                                      <div className="dMeta">
                                        <span>{app.productName}</span>
                                      </div>
                                    )}
                                  </div>
                                );
                              }

                              const firstApp = custApps[0];
                              const stackKey = `${lane.id}|${firstApp.companyId}`;
                              const isOpen = !!expandedStacks[stackKey];
                              const tot = custApps.reduce(
                                (sum, a) => sum + amountOf(a),
                                0
                              );
                              const prods = [
                                ...new Set(
                                  custApps
                                    .map((a) => a.productName)
                                    .filter((p): p is string => Boolean(p))
                                ),
                              ];

                              return (
                                <div
                                  key={stackKey}
                                  className={`deal dstack dU${tot >= 1 ? ' hi' : ''}${isOpen ? ' open' : ''}`}
                                  role="button"
                                  tabIndex={0}
                                  aria-expanded={isOpen}
                                  title={`${custApps.length} lenders — tap to ${isOpen ? 'fold' : 'see and move each one'}`}
                                  onClick={() => toggleStack(stackKey)}
                                  onKeyDown={(event) => {
                                    if (event.target !== event.currentTarget) return;
                                    if (
                                      event.key === 'Enter' ||
                                      event.key === ' '
                                    ) {
                                      event.preventDefault();
                                      toggleStack(stackKey);
                                    }
                                  }}
                                >
                                  <div className="dTop">
                                    <button
                                      type="button"
                                      className="heroLink dName"
                                      title={firstApp.companyName}
                                      onClick={(event) => {
                                        event.stopPropagation();
                                        navigate(`/customers/${firstApp.companyId}`);
                                      }}
                                    >
                                      {starred.has(firstApp.companyId) && <span className="dStar" role="img" aria-label="Starred">★</span>}
                                      {firstApp.companyName}
                                    </button>

                                    {tot > 0 && (
                                      <span className="dAmt mono">
                                        ₹{fmtA(tot)} Cr
                                      </span>
                                    )}
                                  </div>

                                  <div className="dLender dLnames">
                                    {custApps
                                      .map((a) => a.lenderName || 'Unassigned')
                                      .join(', ')}
                                  </div>

                                  {prods.length > 0 && (
                                    <div className="dMeta">
                                      {prods.slice(0, 2).map((p) => (
                                        <span key={p}>{p}</span>
                                      ))}
                                    </div>
                                  )}

                                  {isOpen && (
                                    <div className="dRows">
                                      {custApps.map((app) => {
                                        const v = amountOf(app);
                                        const age = ageOf(app);
                                        const isDragging = dragId === app.id;
                                        return (
                                          <div
                                            key={app.id}
                                            className={`dStackRow${isDragging ? ' dragging' : ''}`}
                                            draggable
                                            role="button"
                                            tabIndex={0}
                                            onDragStart={(event) => startCardDrag(event, app.id)}
                                            onClick={(event) => {
                                              event.stopPropagation();
                                              navigate(`/file/${app.id}`);
                                            }}
                                            onKeyDown={(event) => {
                                              if (
                                                event.key === 'Enter' ||
                                                event.key === ' '
                                              ) {
                                                event.preventDefault();
                                                event.stopPropagation();
                                                navigate(`/file/${app.id}`);
                                              }
                                            }}
                                          >
                                            <span
                                              className={`dRowL${!app.lenderName ? ' fxUnassigned' : ''}`}
                                            >
                                              {app.lenderName || 'Unassigned'}
                                            </span>

                                            {!isSettled(app.status) && age > 7 && (
                                              <span className="dAge">{age}d</span>
                                            )}

                                            {v > 0 && (
                                              <span className="mono dRowV">
                                                ₹{fmtA(v)} Cr
                                              </span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}

                          {!lane.list.length && (
                            <div className="dEmpty">
                              {isMulti ? 'Drop here' : '—'}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Deals;
