import { Fragment, useEffect, useMemo, useState, type FC } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { fmtA, fmtD, isSettled, stg } from '../types/pipeline';
import { DEFAULT_ENTITY_TYPE } from '../types/company';
import { IconFilter, IconPlus, IconArrow, IconWhatsapp, IconMail, IconPencil } from '../components/icons/icon';
import { CommonActions } from '../components/shared/CommonActions';
import { NewlyAssigned } from '../components/shared/NewlyAssigned';
import { CustomerComposer } from '../components/shared/Composers';
import { EditableCell } from '../components/customers/Editablecell';
import { StageSelect } from '../components/customers/Stageselect';
import { MandateSelect } from '../components/customers/Mandateselect';
import { DocButton } from '../components/customers/Docbutton';
import { CustomerFilterBar, type CustomerFilters } from '../components/customers/Customerfilterbar';
import { LogFileModal } from '../components/customers/LogFileModal';
import { StarButton } from '../components/customers/StarButton';
import { PickCell } from '../components/shared/PickCell';
import { showToast } from '../components/shared/Toast';
import {
  docProgress,
  useAllCompanyDocuments,
  useApplications,
  useChecklistItems,
  useCompanies,
  useDeals,
  useLenders,
  useProducts,
  useUsers,
  type ApiApplication,
  type ApiCompany,
  type ApiCompanyDocument,
  type ApiDeal,
} from '../lib/queries';
import {
  useChangeApplicationStatus,
  useClaimDeal,
  useCreateCustomer,
  useUpdateApplication,
  useUpdateDeal,
  numOrNull,
  strOrNull,
} from '../lib/mutations';
import { errorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { findDuplicate } from '../lib/customerMatch';
import { starredFirst } from '../lib/stars';
import { useStars } from '../lib/useStars';
import { openNewCustomer } from '../lib/newCustomerBus';

type Scope = 'live' | 'stalled' | 'all' | 'pool';

const ROWCAP = 6;
const MOBILE_QUERY = '(max-width: 820px)';
const DAY = 86400000;

const emptyFilters: CustomerFilters = {
  stageFilter: '',
  product: '',
  lender: '',
  minAmt: '',
  maxAmt: '',
  referredBy: '',
};

interface DealRow {
  deal: ApiDeal;
  companyName: string;
  applications: ApiApplication[];
}

const daysSince = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const ts = new Date(iso).getTime();
  if (!Number.isFinite(ts)) return null;
  return Math.max(0, Math.round((Date.now() - ts) / DAY));
};

const isStalledApp = (a: ApiApplication): boolean => {
  if (isSettled(a.status) || a.nextActionDate) return false;
  const age = daysSince(a.stageAt || a.loginDate);
  return age != null && age > 7;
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

export const Customers: FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isMobile = useIsMobile();

  const { stars, ready: starsReady, toggle: toggleStar } = useStars();
  const dealsQ = useDeals();
  const appsQ = useApplications();
  const lendersQ = useLenders();
  const productsQ = useProducts();
  const usersQ = useUsers(currentUser?.role === 'ADMIN');
  const companiesQ = useCompanies();
  const checklistQ = useChecklistItems();
  const docsQ = useAllCompanyDocuments();

  const deals = useMemo(() => dealsQ.data ?? [], [dealsQ.data]);
  const apps = useMemo(() => appsQ.data ?? [], [appsQ.data]);

  const docsByCompany = useMemo(() => {
    const map = new Map<string, ApiCompanyDocument[]>();
    (docsQ.data ?? []).forEach((d) => {
      const bucket = map.get(d.companyId);
      if (bucket) bucket.push(d);
      else map.set(d.companyId, [d]);
    });
    return map;
  }, [docsQ.data]);

  const appsByCompany = useMemo(() => {
    const map = new Map<string, ApiApplication[]>();
    apps.forEach((a) => {
      const bucket = map.get(a.companyId);
      if (bucket) bucket.push(a);
      else map.set(a.companyId, [a]);
    });
    return map;
  }, [apps]);

  const appsByDeal = useMemo(() => {
    const map = new Map<string, ApiApplication[]>();
    apps.forEach((a) => {
      const bucket = map.get(a.dealId);
      if (bucket) bucket.push(a);
      else map.set(a.dealId, [a]);
    });
    return map;
  }, [apps]);

  const companyById = useMemo(() => {
    const map = new Map<string, ApiCompany>();
    (companiesQ.data ?? []).forEach((c) => map.set(c.id, c));
    return map;
  }, [companiesQ.data]);

  const productById = useMemo(() => {
    const map = new Map<string, { code: string; name: string }>();
    (productsQ.data ?? []).forEach((p) => map.set(p.id, p));
    return map;
  }, [productsQ.data]);

  const updateDeal = useUpdateDeal();
  const updateApp = useUpdateApplication();
  const changeStatus = useChangeApplicationStatus();
  const createCustomer = useCreateCustomer();
  const claim = useClaimDeal();

  const isAdmin = currentUser?.role === 'ADMIN';
  const canWork = (d: ApiDeal) => isAdmin || (!!currentUser && d.assignedToId === currentUser.id);

  const [logDeal, setLogDeal] = useState<ApiDeal | null>(null);
  const [nudge, setNudge] = useState<{ companyId: string; dealId: string; channel: 'whatsapp' | 'email' } | null>(null);
  const [editLenderOf, setEditLenderOf] = useState<string | null>(null);
  const [newName, setNewName] = useState('');

  const lenderOpts = useMemo(
    () => [...(lendersQ.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [lendersQ.data],
  );
  const productOpts = useMemo(
    () => (productsQ.data ?? []).filter((p) => p.isActive !== false),
    [productsQ.data],
  );

  const userName = (id: string | null) => (id ? usersQ.data?.find((u) => u.id === id)?.name ?? 'Assigned' : null);
  const appLender = (a: ApiApplication) => a.lenderName || 'Unassigned';

  const [search, setSearch] = useState('');
  const [params] = useSearchParams();
  const [scope, setScope] = useState<Scope>(
    (['live', 'stalled', 'all', 'pool'] as const).find((k) => k === params.get('scope')) ?? 'live',
  );
  const [wide, setWide] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState<CustomerFilters>(emptyFilters);
  const [expandedDeal, setExpandedDeal] = useState<Set<string>>(() => new Set());

  const allRows = useMemo<DealRow[]>(
    () =>
      deals.map((deal) => ({
        deal,
        companyName: deal.companyName,
        applications: appsByDeal.get(deal.id) ?? [],
      })),
    [deals, appsByDeal],
  );

  const scoped = useMemo(() => {
    let rows = allRows;
    if (scope === 'live') rows = rows.filter((row) => row.applications.some((a) => !isSettled(a.status)));
    if (scope === 'stalled') rows = rows.filter((row) => row.applications.some(isStalledApp));
    if (scope === 'pool') rows = rows.filter((row) => !row.deal.assignedToId);

    const q = search.trim().toLowerCase();
    if (q) {
      rows = rows.filter(
        (row) =>
          row.companyName.toLowerCase().includes(q) ||
          !!companyById.get(row.deal.companyId)?.formerNames.some((n) => n.toLowerCase().includes(q)) ||
          (row.deal.referrer ?? '').toLowerCase().includes(q) ||
          row.applications.some((a) => {
            const lenderMatch = (a.lenderName || 'Unassigned').toLowerCase().includes(q);
            const prod = a.productName || (a.productId ? productById.get(a.productId)?.name ?? '' : '');
            return lenderMatch || prod.toLowerCase().includes(q);
          }),
      );
    }

    if (filters.stageFilter) {
      rows = rows.filter((row) => row.applications.some((a) => a.status === filters.stageFilter));
    }
    if (filters.product) {
      rows = rows.filter((row) =>
        row.applications.some((a) => {
          const p = a.productId ? productById.get(a.productId) : undefined;
          return p ? p.code === filters.product || p.name === filters.product : a.productName === filters.product;
        }),
      );
    }
    if (filters.lender) {
      rows = rows.filter((row) => row.applications.some((a) => (a.lenderName || 'Unassigned') === filters.lender));
    }
    if (filters.referredBy) {
      const refQ = filters.referredBy.toLowerCase();
      rows = rows.filter((row) => (row.deal.referrer ?? '').toLowerCase().includes(refQ));
    }

    const min = numOrNull(filters.minAmt);
    const max = numOrNull(filters.maxAmt);
    if (min != null) rows = rows.filter((row) => row.deal.amountRequested != null && row.deal.amountRequested >= min);
    if (max != null) rows = rows.filter((row) => row.deal.amountRequested != null && row.deal.amountRequested <= max);

    return starredFirst(rows, stars, (row) => row.deal.companyId);
  }, [allRows, companyById, scope, search, filters, productById, stars]);

  const totalFiles = scoped.reduce((sum, r) => sum + r.applications.length, 0);
  const poolCount = useMemo(() => deals.filter((d) => !d.assignedToId).length, [deals]);

  const stageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    allRows.forEach((r) =>
      r.applications.forEach((a) => {
        if (!isSettled(a.status)) counts[a.status] = (counts[a.status] || 0) + 1;
      }),
    );
    return counts;
  }, [allRows]);

  const lendersInUse = useMemo(
    () =>
      [...new Set(allRows.flatMap((r) => r.applications.map((a) => a.lenderName || 'Unassigned')))]
        .filter((l) => l !== 'Unassigned')
        .sort((a, b) => a.localeCompare(b)),
    [allRows],
  );

  const activeFilterCount = [
    filters.stageFilter,
    filters.product,
    filters.lender,
    filters.minAmt,
    filters.maxAmt,
    filters.referredBy,
  ].filter(Boolean).length;

  const hiddenCount =
    (scope === 'live' || scope === 'stalled') && !search.trim() && !activeFilterCount
      ? Math.max(0, allRows.length - scoped.length)
      : 0;

  const patchDeal = (deal: ApiDeal, changes: Partial<ApiDeal>) => {
    if (!canWork(deal)) {
      showToast('Claim this customer first to make changes');
      return;
    }
    const changed = (Object.keys(changes) as (keyof ApiDeal)[]).some((k) => deal[k] !== changes[k]);
    if (!changed) return;
    updateDeal.mutate({ deal, changes });
  };

  const patchApp = (deal: ApiDeal, app: ApiApplication, changes: Parameters<typeof updateApp.mutate>[0]['changes']) => {
    if (!canWork(deal)) {
      showToast('Claim this customer first to make changes');
      return;
    }
    const changed = (Object.keys(changes) as (keyof typeof changes)[]).some((k) => app[k] !== changes[k]);
    if (!changed) return;
    updateApp.mutate({ app, changes });
  };

  const changeAppStage = (deal: ApiDeal, app: ApiApplication, to: string) => {
    if (!canWork(deal)) {
      showToast('Claim this customer first to make changes');
      return;
    }
    if (to === app.status) return;
    changeStatus.mutate({ app, to });
  };

  const addCustomer = () => {
    const name = newName.trim();
    if (!name || createCustomer.isPending) return;
    if (
      findDuplicate(
        { name },
        { companies: companiesQ.data ?? [], deals: dealsQ.data ?? [], meId: currentUser?.id, isAdmin },
      )
    ) {
      setNewName('');
      openNewCustomer(name);
      return;
    }
    createCustomer.mutate(
      { name, entityType: DEFAULT_ENTITY_TYPE },
      {
        onSuccess: ({ company }) => {
          setNewName('');
          navigate(`/customers/${company.id}`);
        },
      },
    );
  };

  const failed = [dealsQ, appsQ, lendersQ, productsQ].find((q) => q.isError);
  const loading = [dealsQ, appsQ, lendersQ, productsQ].some((q) => q.isPending);

  const toggleExpanded = (dealId: string) => {
    setExpandedDeal((prev) => {
      const next = new Set(prev);
      if (next.has(dealId)) next.delete(dealId);
      else next.add(dealId);
      return next;
    });
  };

  const renderOwnerControl = (d: ApiDeal) => {
    const assignedName = userName(d.assignedToId);
    if (assignedName) {
      return <span className="ownTag">{d.assignedToId === currentUser?.id ? 'Yours' : assignedName}</span>;
    }
    if (isAdmin) {
      return <span className="ownTag none">Unassigned</span>;
    }
    return (
      <button
        type="button"
        className="btn pri custClaimBtn"
        disabled={claim.isPending}
        title="Take this customer on"
        onClick={(e) => {
          e.stopPropagation();
          claim.mutate(d.id);
        }}
      >
        Claim
      </button>
    );
  };

  const emptyMessage = (() => {
    if (search.trim() || activeFilterCount > 0) return 'No customers match the current search or filters.';
    if (scope === 'stalled') return 'No stalled files right now — everything active has moved within 7 days.';
    if (scope === 'pool') return 'No unclaimed customers right now.';
    if (scope === 'live') return 'No live customer files right now.';
    return 'No customers in this view yet.';
  })();

  const scopeNoteEl = hiddenCount > 0 && (
    <div className="custScopeNote">
      <span>
        {hiddenCount} more {hiddenCount === 1 ? 'deal' : 'deals'} in {isAdmin ? 'the' : 'your'} book{' '}
        {hiddenCount === 1 ? 'has' : 'have'} no {scope === 'stalled' ? 'stalled' : 'live'} file
      </span>
      <button type="button" className="lnk custScopeAllBtn" onClick={() => setScope('all')}>
        Show all
      </button>
    </div>
  );

  return (
    <>
      {nudge && (
        <CustomerComposer
          companyId={nudge.companyId}
          dealId={nudge.dealId}
          channel={nudge.channel}
          onClose={() => setNudge(null)}
        />
      )}
      {logDeal && (
        <LogFileModal
          deal={logDeal}
          companyName={logDeal.companyName}
          applications={appsByDeal.get(logDeal.id) ?? []}
          lenders={lendersQ.data ?? []}
          products={productsQ.data ?? []}
          isAdmin={isAdmin}
          onClose={() => setLogDeal(null)}
        />
      )}

      <div className="top">
        <div>
          <h1>Customers</h1>
          <div className="subT">Every file, every column, in one view</div>
        </div>

        <div className="custTopActions">
          <input
            id="q"
            type="search"
            placeholder="Search customers, lenders…"
            aria-label="Search customers and lenders"
            className="custSearch"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div className="tabs custScopeTabs">
            {(
              [
                ['live', 'Live'],
                ['stalled', 'Stalled'],
                ['all', 'All'],
                ['pool', `Unclaimed${poolCount ? ` (${poolCount})` : ''}`],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" className={`tab${scope === k ? ' on' : ''}`} onClick={() => setScope(k)}>
                {l}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`btn${filterOpen || activeFilterCount ? ' pri' : ''}`}
            onClick={() => setFilterOpen((o) => !o)}
          >
            <IconFilter />
            Filter{activeFilterCount ? <span className="mono"> ({activeFilterCount})</span> : ''}
          </button>
          <CommonActions />
        </div>
      </div>

      <div className="body">
        <NewlyAssigned />
        {failed ? (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load customers: {errorMessage(failed.error)}{' '}
            <button type="button" className="btn gh" onClick={() => failed.refetch()}>
              Retry
            </button>
          </div>
        ) : loading ? (
          <div className="empty">Loading customers…</div>
        ) : (
          <div className="custPage">
            <CustomerFilterBar
              open={filterOpen}
              filters={filters}
              lendersInUse={lendersInUse}
              stageCounts={stageCounts}
              onChange={setFilters}
              onClear={() => setFilters(emptyFilters)}
            />

            {isMobile ? (
              <>
                <div className="custMobList">
                  {scoped.length ? (
                    scoped.map(({ deal: d, companyName, applications: allApps }) => {
                      const openAll = expandedDeal.has(d.id);
                      const list = openAll ? allApps : allApps.slice(0, ROWCAP);
                      const hidden = allApps.length - list.length;
                      const company = companyById.get(d.companyId);
                      const docs =
                        company && checklistQ.data
                          ? docProgress(
                              company.entityType,
                              checklistQ.data,
                              docsByCompany.get(company.id) ?? [],
                              appsByCompany.get(company.id) ?? [],
                            )
                          : null;
                      const dealProdName = d.productId ? productById.get(d.productId)?.name : '';

                      return (
                        <div key={d.id} className="mcard">
                          <div className="mcardTop" onClick={() => navigate(`/customers/${d.companyId}`)}>
                            <div className="mcardHeadRow">
                              <div className="starName">
                                <StarButton
                                  name={companyName} on={stars.includes(d.companyId)} disabled={!starsReady}
                                  onToggle={() => toggleStar(d.companyId)}
                                />
                                <div className="mcardName">{companyName}</div>
                              </div>
                              {renderOwnerControl(d)}
                            </div>

                            {(dealProdName || d.amountRequested != null || d.referrer) && (
                              <div className="mcardMeta">
                                {dealProdName && <span className="tagFI">{dealProdName}</span>}
                                {d.amountRequested != null && (
                                  <span className="tagAMT">₹{fmtA(d.amountRequested)} Cr</span>
                                )}
                                {d.referrer && <span className="tagRef">{d.referrer}</span>}
                              </div>
                            )}

                            <div className="mcardControls" onClick={(e) => e.stopPropagation()}>
                              <MandateSelect
                                status={d.mandateStatus ?? 'pending'}
                                compact
                                onChange={(v) => patchDeal(d, { mandateStatus: v })}
                              />
                              {docs && docs.need.length > 0 && (
                                <DocButton
                                  need={docs.need.length}
                                  inHand={docs.inHand.length}
                                  queryCount={docs.query.length}
                                  hasOutstanding={docs.pending.length + docs.query.length > 0}
                                  onClick={() => navigate(`/customers/${d.companyId}`)}
                                />
                              )}
                            </div>
                          </div>

                          {list.length ? (
                            <div className="mcardLenders">
                              {list.map((a) => {
                                const val = a.sanctionedAmount || a.loggedAmount;
                                return (
                                  <div
                                    key={a.id}
                                    className="mlender"
                                    onClick={() => navigate(`/file/${a.id}`)}
                                  >
                                    <button
                                      type="button"
                                      className="mlname"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        if (a.lenderName) navigate(`/lenders/${encodeURIComponent(a.lenderName)}`);
                                        else navigate(`/file/${a.id}`);
                                      }}
                                    >
                                      {appLender(a)}
                                    </button>
                                    <span onClick={(e) => e.stopPropagation()}>
                                      <StageSelect
                                        status={a.status}
                                        short
                                        onChange={(v) => changeAppStage(d, a, v)}
                                      />
                                    </span>
                                    <span className="mono mlamt" style={{ color: stg(a.status).c }}>
                                      {val ? `₹${fmtA(val)} Cr` : '—'}
                                    </span>
                                  </div>
                                );
                              })}
                              {(hidden > 0 || (openAll && allApps.length > ROWCAP)) && (
                                <button
                                  type="button"
                                  className="btn gh custMobMore"
                                  onClick={() => toggleExpanded(d.id)}
                                >
                                  {hidden > 0
                                    ? `Show ${hidden} more lender${hidden === 1 ? '' : 's'}`
                                    : 'Show fewer'}
                                </button>
                              )}
                            </div>
                          ) : (
                            <div className="mcardEmpty">
                              <button
                                type="button"
                                className="btn gh"
                                disabled={!canWork(d)}
                                title={canWork(d) ? undefined : 'Claim this customer first'}
                                onClick={() => setLogDeal(d)}
                              >
                                <IconPlus />
                                Log with lenders
                              </button>
                            </div>
                          )}

                          <div className="mcardActs">
                            <button
                              type="button"
                              disabled={!canWork(d)}
                              onClick={() => setNudge({ companyId: d.companyId, dealId: d.id, channel: 'whatsapp' })}
                            >
                              <IconWhatsapp /> WhatsApp
                            </button>
                            <button
                              type="button"
                              disabled={!canWork(d)}
                              onClick={() => setNudge({ companyId: d.companyId, dealId: d.id, channel: 'email' })}
                            >
                              <IconMail /> Email
                            </button>
                            <button
                              type="button"
                              disabled={!canWork(d)}
                              onClick={() => setLogDeal(d)}
                            >
                              <IconPlus /> Add
                            </button>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="empty">
                      {emptyMessage}
                      {(search.trim() || activeFilterCount > 0) && (
                        <>
                          {' '}
                          <button
                            type="button"
                            className="lnk"
                            onClick={() => {
                              setSearch('');
                              setFilters(emptyFilters);
                            }}
                          >
                            Clear all
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {scopeNoteEl}

                <button type="button" className="btn custMobNew" onClick={() => openNewCustomer()}>
                  <IconPlus />
                  New customer
                </button>
              </>
            ) : (
              <>
                <div className="custCountBar">
                  <span className="custCountText">
                    {scoped.length} deals · {totalFiles} files
                  </span>
                  <button
                    type="button"
                    className="btn gh custWideBtn"
                    onClick={() => setWide((w) => !w)}
                  >
                    {wide ? 'Fewer columns' : 'More columns'}
                  </button>
                </div>

                <div className="tw">
                  <table className={`custT${wide ? ' wide' : ''}`}>
                    <thead>
                      <tr>
                        <th className="nm heroH">Customer</th>
                        <th className="heroH2" style={{ textAlign: 'right' }}>
                          Amount
                        </th>
                        <th className="heroH2">Mandate</th>
                        <th className="heroH2">Documents</th>
                        <th className="heroH2">Nudge</th>
                        <th>Lender</th>
                        <th>Product</th>
                        <th>Status</th>
                        <th>Login</th>
                        <th style={{ textAlign: 'right' }}>Logged</th>
                        <th style={{ textAlign: 'right' }}>Sanctioned</th>
                        <th>Sanc/Rej</th>
                        {wide && <th>Remarks — Lender</th>}
                        <th style={{ textAlign: 'right' }}>File</th>
                        {wide && (
                          <>
                            <th>Renewal</th>
                            <th>Remarks</th>
                            <th>Referred by</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {scoped.map(({ deal: d, companyName, applications: allApps }) => {
                        const openAll = expandedDeal.has(d.id);
                        const list = openAll ? allApps : allApps.slice(0, ROWCAP);
                        const hidden = allApps.length - list.length;
                        const rowSpan =
                          (list.length || 1) + (hidden > 0 || (openAll && allApps.length > ROWCAP) ? 1 : 0);

                        const company = companyById.get(d.companyId);
                        const docs =
                          company && checklistQ.data
                            ? docProgress(
                                company.entityType,
                                checklistQ.data,
                                docsByCompany.get(company.id) ?? [],
                                appsByCompany.get(company.id) ?? [],
                              )
                            : null;

                        const heroCells = (
                          <>
                            <td className="nm cs hero" rowSpan={rowSpan}>
                              <div className="cnCell">
                                <div className="starName">
                                  <StarButton
                                    name={companyName} on={stars.includes(d.companyId)} disabled={!starsReady}
                                    onToggle={() => toggleStar(d.companyId)}
                                  />
                                  <button
                                    type="button"
                                    className="heroName"
                                    title={companyName}
                                    onClick={() => navigate(`/customers/${d.companyId}`)}
                                  >
                                    {companyName}
                                  </button>
                                </div>
                                <div className="custCellMeta">
                                  <PickCell
                                    value={d.productId}
                                    options={productOpts}
                                    placeholder="add product"
                                    blankLabel="No product"
                                    disabled={!canWork(d)}
                                    title="The product this deal is for"
                                    onPick={(v) => patchDeal(d, { productId: v })}
                                  />
                                  {renderOwnerControl(d)}
                                </div>
                              </div>
                            </td>
                            <td className="cs hero mono" rowSpan={rowSpan} style={{ textAlign: 'right' }}>
                              <EditableCell
                                value={d.amountRequested}
                                type="num"
                                onCommit={(v) => patchDeal(d, { amountRequested: numOrNull(v) })}
                              />
                            </td>
                            <td className="cs hero" rowSpan={rowSpan}>
                              <MandateSelect
                                status={d.mandateStatus ?? 'pending'}
                                compact
                                onChange={(v) => patchDeal(d, { mandateStatus: v })}
                              />
                              <div className="custFeeRow">
                                <EditableCell
                                  value={d.mandateFeePct}
                                  type="num"
                                  placeholder="fee %"
                                  muted
                                  width={52}
                                  onCommit={(v) => patchDeal(d, { mandateFeePct: numOrNull(v) })}
                                />
                              </div>
                            </td>
                            <td className="cs hero" rowSpan={rowSpan}>
                              {docs && docs.need.length > 0 ? (
                                <DocButton
                                  need={docs.need.length}
                                  inHand={docs.inHand.length}
                                  queryCount={docs.query.length}
                                  hasOutstanding={docs.pending.length + docs.query.length > 0}
                                  onClick={() => navigate(`/customers/${d.companyId}`)}
                                />
                              ) : (
                                <span className="custEmptyDash">—</span>
                              )}
                            </td>
                            <td className="cs hero heroEnd" rowSpan={rowSpan}>
                              <span className="custNudgeActs">
                                <button
                                  type="button"
                                  title="Message over WhatsApp"
                                  aria-label="Message over WhatsApp"
                                  disabled={!canWork(d)}
                                  onClick={() =>
                                    setNudge({ companyId: d.companyId, dealId: d.id, channel: 'whatsapp' })
                                  }
                                >
                                  <IconWhatsapp />
                                </button>
                                <button
                                  type="button"
                                  title="Message by email"
                                  aria-label="Message by email"
                                  disabled={!canWork(d)}
                                  onClick={() => setNudge({ companyId: d.companyId, dealId: d.id, channel: 'email' })}
                                >
                                  <IconMail />
                                </button>
                              </span>
                            </td>
                          </>
                        );

                        const tailCells = wide ? (
                          <>
                            <td className="cs" rowSpan={rowSpan}>
                              <EditableCell
                                value={d.renewalDate}
                                type="date"
                                muted
                                onCommit={(v) => patchDeal(d, { renewalDate: strOrNull(v) })}
                              />
                            </td>
                            <td className="cs" rowSpan={rowSpan}>
                              <EditableCell
                                value={d.remarks}
                                muted
                                width={120}
                                onCommit={(v) => patchDeal(d, { remarks: strOrNull(v) })}
                              />
                            </td>
                            <td className="cs" rowSpan={rowSpan}>
                              <EditableCell
                                value={d.referrer}
                                muted
                                width={100}
                                onCommit={(v) => patchDeal(d, { referrer: strOrNull(v) })}
                              />
                            </td>
                          </>
                        ) : null;

                        if (!list.length) {
                          return (
                            <tr key={d.id} className="newc">
                              {heroCells}
                              <td colSpan={wide ? 10 : 9}>
                                <button
                                  type="button"
                                  className="btn gh custLogBtn"
                                  disabled={!canWork(d)}
                                  title={canWork(d) ? undefined : 'Claim this customer first'}
                                  onClick={() => setLogDeal(d)}
                                >
                                  <IconPlus />
                                  Log with lenders
                                </button>
                              </td>
                              {tailCells}
                            </tr>
                          );
                        }

                        return (
                          <Fragment key={d.id}>
                            {list.map((a, i) => {
                              const age = isSettled(a.status) ? null : daysSince(a.stageAt || a.loginDate);
                              const prodFallback = a.productName || (a.productId ? productById.get(a.productId)?.name : '') || '—';

                              return (
                                <tr
                                  key={a.id}
                                  className={`${i === 0 ? 'newc ' : ''}custAppRow`}
                                  onClick={(e) => {
                                    const target = e.target as HTMLElement;
                                    if (target.closest('.cs.hero, button, a, input, select, .cell, .st')) return;
                                    navigate(`/file/${a.id}`);
                                  }}
                                >
                                  {i === 0 && heroCells}
                                  <td style={{ fontWeight: 500 }}>
                                    <span className="custLenderCell">
                                      <button
                                        type="button"
                                        className="heroLink custLenderLink"
                                        title={`Open the lender — ${appLender(a)}`}
                                        onClick={() => a.lenderName && navigate(`/lenders/${encodeURIComponent(a.lenderName)}`)}
                                      >
                                        {appLender(a)}
                                      </button>
                                      {canWork(d) &&
                                        (editLenderOf === a.id ? (
                                          <select
                                            autoFocus
                                            className="qin custLenderSelect"
                                            value={a.lenderId ?? ''}
                                            onBlur={() => setEditLenderOf(null)}
                                            onChange={(e) => {
                                              setEditLenderOf(null);
                                              if (e.target.value) {
                                                patchApp(d, a, { lenderId: e.target.value });
                                              }
                                            }}
                                          >
                                            {lenderOpts.map((l) => (
                                              <option key={l.id} value={l.id}>
                                                {l.name}
                                              </option>
                                            ))}
                                          </select>
                                        ) : (
                                          <button
                                            type="button"
                                            className="lnk"
                                            title="Change lender on this file"
                                            aria-label="Change lender on this file"
                                            onClick={() => setEditLenderOf(a.id)}
                                          >
                                            <IconPencil />
                                          </button>
                                        ))}
                                    </span>
                                  </td>
                                  <td>
                                    <PickCell
                                      value={a.productId}
                                      options={productOpts}
                                      placeholder={prodFallback}
                                      disabled={!canWork(d)}
                                      title="Change the product on this file"
                                      onPick={(v) => v && patchApp(d, a, { productId: v })}
                                    />
                                  </td>
                                  <td>
                                    <span className="custStageCell">
                                      <StageSelect
                                        status={a.status}
                                        short
                                        onChange={(v) => changeAppStage(d, a, v)}
                                      />
                                      {age != null && age > 7 && <span className="mono custAgeTag">{age}d</span>}
                                    </span>
                                  </td>
                                  <td className="custDateCell">{fmtD(a.loginDate)}</td>
                                  <td className="mono" style={{ textAlign: 'right' }}>
                                    {fmtA(a.loggedAmount)}
                                  </td>
                                  <td className="mono" style={{ textAlign: 'right' }}>
                                    {fmtA(a.sanctionedAmount)}
                                  </td>
                                  <td className="custDateCell">{fmtD(a.outcomeDate)}</td>
                                  {wide && (
                                    <td>
                                      <EditableCell
                                        value={a.lenderRemarks}
                                        muted
                                        width={120}
                                        onCommit={(v) => patchApp(d, a, { lenderRemarks: strOrNull(v) })}
                                      />
                                    </td>
                                  )}
                                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                    <button
                                      type="button"
                                      className="rowOpen"
                                      title={`Open ${companyName} × ${appLender(a)}`}
                                      onClick={() => navigate(`/file/${a.id}`)}
                                    >
                                      Open
                                      <IconArrow />
                                    </button>
                                  </td>
                                  {i === 0 && wide && tailCells}
                                </tr>
                              );
                            })}
                            {(hidden > 0 || (openAll && allApps.length > ROWCAP)) && (
                              <tr key={`${d.id}-more`}>
                                <td colSpan={wide ? 10 : 9} className="custMoreRow">
                                  <button
                                    type="button"
                                    className="btn gh custMoreBtn"
                                    onClick={() => toggleExpanded(d.id)}
                                  >
                                    {hidden > 0
                                      ? `Show ${hidden} more lender${hidden === 1 ? '' : 's'}`
                                      : 'Show fewer'}
                                  </button>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}

                      {!scoped.length && (
                        <tr>
                          <td colSpan={wide ? 17 : 13}>
                            <div className="empty">
                              {emptyMessage}
                              {(search.trim() || activeFilterCount > 0) && (
                                <>
                                  {' '}
                                  <button
                                    type="button"
                                    className="lnk"
                                    onClick={() => {
                                      setSearch('');
                                      setFilters(emptyFilters);
                                    }}
                                  >
                                    Clear all
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}

                      <tr>
                        <td colSpan={wide ? 17 : 13} className="custQuickAddCell">
                          <input
                            className="custQuickAddInput"
                            placeholder={createCustomer.isPending ? 'Adding…' : '＋ Type a customer name and press Enter'}
                            value={newName}
                            disabled={createCustomer.isPending}
                            onChange={(e) => setNewName(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && addCustomer()}
                          />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {scopeNoteEl}
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
};

export default Customers;
