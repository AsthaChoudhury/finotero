import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FC } from 'react';
import { fmtA, fmtD, isSettled } from '../types/pipeline';
import { IconFilter, IconPlus, IconArrow, IconWhatsapp, IconMail, IconPencil } from '../components/icons/icon';
import { CommonActions } from '../components/shared/CommonActions';
import { EditableCell } from '../components/customers/Editablecell';
import { StageSelect } from '../components/customers/Stageselect';
import { MandateSelect } from '../components/customers/Mandateselect';
import { DocButton } from '../components/customers/Docbutton';
import { CustomerFilterBar, type CustomerFilters } from '../components/customers/Customerfilterbar';
import { DEFAULT_ENTITY_TYPE } from '../types/company';
import {
    docProgress, useAllCompanyDocuments, useApplications, useChecklistItems, useCompanies, useDeals, useLenders,
    useProducts, useUsers, type ApiApplication, type ApiCompanyDocument, type ApiDeal,
} from '../lib/queries';
import {
    useChangeApplicationStatus, useCreateCustomer, useUpdateApplication, useUpdateDeal, numOrNull, strOrNull,
} from '../lib/mutations';
import { errorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';

type Scope = 'live' | 'stalled' | 'all';

const ROWCAP = 6;

const emptyFilters: CustomerFilters = {
    stageFilter: '', product: '', lender: '', minAmt: '', maxAmt: '', referredBy: '',
};

// A Deal is the grain of a row here (confirmed: one row per Deal, not per
// Company — a company with two concurrent deals, e.g. Meridian Textiles'
// TL + WCDL, shows as two separate row-groups with the company name
// repeated, same as the Insolare case).
interface DealRow {
    deal: ApiDeal;
    companyName: string;
    applications: ApiApplication[];
}

const DAY = 86400000;
const daysSince = (iso: string) => Math.round((Date.now() - new Date(iso).getTime()) / DAY);

export const Customers: FC = () => {
    const navigate = useNavigate();
    const { currentUser } = useAuth();
    const dealsQ = useDeals();
    const appsQ = useApplications();
    const lendersQ = useLenders();
    const productsQ = useProducts();
    // Optional: /api/v1/users is admin-only; for agents rows show
    // "Assigned" without a name rather than blocking the page.
    const usersQ = useUsers(currentUser?.role === 'ADMIN');
    // Document progress per row: entity type from the company, checklist and
    // records from one org-wide read each.
    const companiesQ = useCompanies();
    const checklistQ = useChecklistItems();
    const docsQ = useAllCompanyDocuments();
    const deals = useMemo(() => dealsQ.data ?? [], [dealsQ.data]);
    const docsByCompany = useMemo(() => {
        const m = new Map<string, ApiCompanyDocument[]>();
        (docsQ.data ?? []).forEach((d) => { const l = m.get(d.companyId) ?? []; l.push(d); m.set(d.companyId, l); });
        return m;
    }, [docsQ.data]);
    const apps = useMemo(() => appsQ.data ?? [], [appsQ.data]);

    const updateDeal = useUpdateDeal();
    const updateApp = useUpdateApplication();
    const changeStatus = useChangeApplicationStatus();
    const createCustomer = useCreateCustomer();
    const [newName, setNewName] = useState('');

    const lenderName = (id: string | null) => (id && lendersQ.data?.find((l) => l.id === id)?.name) || '';
    const productName = (id: string | null) => (id && productsQ.data?.find((p) => p.id === id)?.name) || '';
    const userName = (id: string | null) => (id ? usersQ.data?.find((u) => u.id === id)?.name ?? 'Assigned' : null);
    const appLender = (a: ApiApplication) => a.lenderName || 'Unassigned';
    const appProduct = (a: ApiApplication) => a.productName || productName(a.productId);

    const [search, setSearch] = useState('');
    const [scope, setScope] = useState<Scope>('live');
    const [wide, setWide] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [filters, setFilters] = useState<CustomerFilters>(emptyFilters);
    const [expandedDeal, setExpandedDeal] = useState<Set<string>>(new Set());

    const allRows = useMemo<DealRow[]>(() => deals.map((deal) => ({
        deal,
        companyName: deal.companyName,
        applications: apps.filter((a) => a.dealId === deal.id),
    })), [deals, apps]);

    // --- scope + search + filter panel, applied client-side ---
    // "Stalled" is the HTML's definition: a live file with no stage change in
    // 7+ days and no follow-up scheduled.
    const isStalled = (a: ApiApplication) => {
        const ref = a.stageAt || a.loginDate;
        return !isSettled(a.status) && !!ref && daysSince(ref) > 7 && !a.nextActionDate;
    };
    const scoped = useMemo(() => {
        let r = allRows;
        if (scope === 'live') r = r.filter((row) => row.applications.some((a) => !isSettled(a.status)));
        if (scope === 'stalled') r = r.filter((row) => row.applications.some(isStalled));
        if (search.trim()) {
            const q = search.toLowerCase();
            r = r.filter((row) =>
                row.companyName.toLowerCase().includes(q) ||
                row.applications.some((a) => appLender(a).toLowerCase().includes(q)));
        }
        if (filters.stageFilter) {
            r = r.filter((row) => row.applications.some((a) => a.status === filters.stageFilter));
        }
        if (filters.product) {
            // Filter bar offers product codes/names as plain strings.
            r = r.filter((row) => row.applications.some((a) => {
                const p = productsQ.data?.find((x) => x.id === a.productId);
                return p ? p.code === filters.product || p.name === filters.product : a.productName === filters.product;
            }));
        }
        if (filters.lender) {
            r = r.filter((row) => row.applications.some((a) => appLender(a) === filters.lender));
        }
        if (filters.referredBy) {
            r = r.filter((row) => (row.deal.referrer ?? '').toLowerCase().includes(filters.referredBy.toLowerCase()));
        }
        const min = numOrNull(filters.minAmt);
        const max = numOrNull(filters.maxAmt);
        if (min != null) r = r.filter((row) => (row.deal.amountRequested ?? 0) >= min);
        if (max != null) r = r.filter((row) => (row.deal.amountRequested ?? 0) <= max);
        return r;
    }, [allRows, scope, search, filters, productsQ.data]); // eslint-disable-line react-hooks/exhaustive-deps

    const totalFiles = scoped.reduce((s, r) => s + r.applications.length, 0);

    const stageCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        allRows.forEach((r) => r.applications.forEach((a) => {
            if (!isSettled(a.status)) counts[a.status] = (counts[a.status] || 0) + 1;
        }));
        return counts;
    }, [allRows]);

    const lendersInUse = useMemo(
        () => [...new Set(allRows.flatMap((r) => r.applications.map(appLender)))]
            .filter((l) => l !== 'Unassigned').sort((a, b) => a.localeCompare(b)),
        [allRows],
    );

    const activeFilterCount = [
        filters.stageFilter, filters.product, filters.lender, filters.minAmt, filters.maxAmt, filters.referredBy,
    ].filter(Boolean).length;

    const patchDeal = (deal: ApiDeal, changes: Partial<ApiDeal>) => updateDeal.mutate({ deal, changes });

    const addCustomer = () => {
        const name = newName.trim();
        if (!name || createCustomer.isPending) return;
        createCustomer.mutate({ name, entityType: DEFAULT_ENTITY_TYPE }, {
            onSuccess: ({ company }) => { setNewName(''); navigate(`/customers/${company.id}`); },
        });
    };

    const failed = [dealsQ, appsQ, lendersQ, productsQ].find((q) => q.isError);
    const loading = [dealsQ, appsQ, lendersQ, productsQ].some((q) => q.isPending);

    const toggleExpanded = (dealId: string) => {
        setExpandedDeal((prev) => {
            const next = new Set(prev);
            next.has(dealId) ? next.delete(dealId) : next.add(dealId);
            return next;
        });
    };

    return (
        <>
            {/* ===== top bar — matches renderTop() for view==='cust' ===== */}
            <div className="top">
                <div>
                    <h1>Customers</h1>
                    <div className="subT">Every file, every column, in one view</div>
                </div>

                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                        type="search" placeholder="Search customers, lenders…" aria-label="Search customers and lenders"
                        style={{ width: 190 }} value={search} onChange={(e) => setSearch(e.target.value)}
                    />
                    <div className="tabs">
                        {([['live', 'Live'], ['stalled', 'Stalled'], ['all', 'All']] as const).map(([k, l]) => (
                            <button key={k} className={`tab${scope === k ? ' on' : ''}`} onClick={() => setScope(k)}>{l}</button>
                        ))}
                    </div>
                    <button
                        className={`btn${filterOpen || activeFilterCount ? ' pri' : ''}`}
                        onClick={() => setFilterOpen((o) => !o)}
                    >
                        <IconFilter />Filter{activeFilterCount ? <span className="mono"> ({activeFilterCount})</span> : ''}
                    </button>
                    <CommonActions />
                </div>
            </div>

            <div className="body">
                {failed ? (
                    <div className="empty" style={{ color: 'var(--red)' }}>
                        Couldn't load customers: {errorMessage(failed.error)}{' '}
                        <button className="btn gh" style={{ fontSize: 11 }} onClick={() => failed.refetch()}>Retry</button>
                    </div>
                ) : loading ? (
                    <div className="empty">Loading customers…</div>
                ) : <>
                <CustomerFilterBar
                    open={filterOpen}
                    filters={filters}
                    lendersInUse={lendersInUse}
                    stageCounts={stageCounts}
                    onChange={setFilters}
                    onClear={() => setFilters(emptyFilters)}
                />

                {/* ===== count bar + column toggle ===== */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 9, margin: '9px 0' }}>
                    <span style={{ fontSize: 12, color: 'var(--mut)' }}>
                        {scoped.length} deals · {totalFiles} files
                    </span>
                    <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={() => setWide((w) => !w)}>
                        {wide ? 'Fewer columns' : 'More columns'}
                    </button>
                </div>

                {/* ===== table — matches vCust()'s desktop branch, one row-group per Deal ===== */}
                <div className="tw">
                    <table className={`custT${wide ? ' wide' : ''}`}>
                        <thead>
                            <tr>
                                <th className="nm heroH" style={{ zIndex: 4 }}>Customer</th>
                                <th className="heroH2">Existing lender</th>
                                <th className="heroH2" style={{ textAlign: 'right' }}>Amount</th>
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
                                {wide && <>
                                    <th>Renewal</th><th>Remarks</th><th>Referred by</th>
                                </>}
                            </tr>
                        </thead>
                        <tbody>
                            {scoped.map(({ deal: d, companyName, applications: allApps }) => {
                                const openAll = expandedDeal.has(d.id);
                                const list = openAll ? allApps : allApps.slice(0, ROWCAP);
                                const hidden = allApps.length - list.length;
                                const rowSpan = (list.length || 1) + (hidden > 0 || (openAll && allApps.length > ROWCAP) ? 1 : 0);

                                const company = companiesQ.data?.find((c) => c.id === d.companyId);
                                const docs = company && checklistQ.data
                                    ? docProgress(company.entityType, checklistQ.data, docsByCompany.get(company.id) ?? [])
                                    : null;
                                const assignedName = userName(d.assignedToId);
                                const existingLenderName = lenderName(d.existingLenderId);

                                const heroCells = (
                                    <>
                                        <td className="nm cs hero" rowSpan={rowSpan}>
                                            <button className="heroName" title={companyName} onClick={() => navigate(`/customers/${d.companyId}`)}>{companyName}</button>
                                            {assignedName
                                                ? <span className="ownTag" style={{ display: 'inline-block', marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--mut)', whiteSpace: 'nowrap' }}>{assignedName}</span>
                                                : <span className="ownTag" style={{ display: 'inline-block', marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--amb)', whiteSpace: 'nowrap' }}>Unassigned</span>}
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            {existingLenderName
                                                ? <span style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
                                                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--mut)' }}>{existingLenderName}</span>
                                                    <button className="lnk" title="Change lender" aria-label="Change lender"><IconPencil /></button>
                                                </span>
                                                : <button className="cell emptycell" style={{ color: 'var(--dim)', fontSize: 12 }}>add lender</button>}
                                        </td>
                                        <td className="cs hero mono" rowSpan={rowSpan} style={{ textAlign: 'right' }}>
                                            <EditableCell value={d.amountRequested} type="num" onCommit={(v) => patchDeal(d, { amountRequested: numOrNull(v) })} />
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            <MandateSelect status={d.mandateStatus ?? 'pending'} compact onChange={(v) => patchDeal(d, { mandateStatus: v })} />
                                            <div style={{ marginTop: 2, fontSize: 11, color: 'var(--dim)' }}>
                                                <EditableCell value={d.mandateFeePct} type="num" placeholder="fee %" muted width={52} onCommit={(v) => patchDeal(d, { mandateFeePct: numOrNull(v) })} />
                                            </div>
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            {docs && docs.need.length > 0 ? (
                                                <DocButton
                                                    need={docs.need.length} inHand={docs.inHand.length} queryCount={docs.query.length}
                                                    hasOutstanding={docs.pending.length + docs.query.length > 0}
                                                    onClick={() => navigate(`/customers/${d.companyId}`)}
                                                />
                                            ) : <span style={{ fontSize: 11, color: 'var(--dim)' }}>—</span>}
                                        </td>
                                        <td className="cs hero heroEnd" rowSpan={rowSpan}>
                                            <span style={{ display: 'flex', gap: 2 }}>
                                                <button title="Nudge over WhatsApp"><IconWhatsapp /></button>
                                                <button title="Nudge over email"><IconMail /></button>
                                            </span>
                                        </td>
                                    </>
                                );

                                const tailCells = wide ? (
                                    <>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.renewalDate} type="date" muted onCommit={(v) => patchDeal(d, { renewalDate: strOrNull(v) })} /></td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.remarks} muted width={120} onCommit={(v) => patchDeal(d, { remarks: strOrNull(v) })} /></td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.referrer} muted width={100} onCommit={(v) => patchDeal(d, { referrer: strOrNull(v) })} /></td>
                                    </>
                                ) : null;

                                if (!list.length) {
                                    return (
                                        <tr key={d.id} className="newc">
                                            {heroCells}
                                            <td colSpan={wide ? 9 : 8}>
                                                <button className="btn gh" style={{ fontSize: 12 }}><IconPlus />Log with lenders</button>
                                            </td>
                                            {tailCells}
                                        </tr>
                                    );
                                }

                                return (
                                    <Fragment key={d.id}>
                                        {list.map((a, i) => (
                                            <tr key={a.id} className={i === 0 ? 'newc' : undefined}>
                                                {i === 0 && heroCells}
                                                <td style={{ fontWeight: 500 }}>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                                                        <button className="heroLink" title={`Open the lender — ${appLender(a)}`} style={{ flex: '0 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} onClick={() => a.lenderName && navigate(`/lenders/${encodeURIComponent(a.lenderName)}`)}>
                                                            {appLender(a)}
                                                        </button>
                                                        <button className="lnk" title="Change lender" aria-label="Change lender"><IconPencil /></button>
                                                    </span>
                                                </td>
                                                <td>{appProduct(a) || '—'}</td>
                                                <td>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <StageSelect status={a.status} short onChange={(v) => changeStatus.mutate({ app: a, to: v })} />
                                                    </span>
                                                </td>
                                                {/* loginDate/outcomeDate have no write path on the backend (UpdateApplicationRequestDto). */}
                                                <td style={{ fontSize: 12, color: 'var(--mut)' }}>{fmtD(a.loginDate)}</td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.loggedAmount)}</td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.sanctionedAmount)}</td>
                                                <td style={{ fontSize: 12, color: 'var(--mut)' }}>{fmtD(a.outcomeDate)}</td>
                                                {wide && <td><EditableCell value={a.lenderRemarks} muted width={120} onCommit={(v) => updateApp.mutate({ app: a, changes: { lenderRemarks: strOrNull(v) } })} /></td>}
                                                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                    <button className="rowOpen" title={`Open ${companyName} × ${appLender(a)}`} onClick={() => navigate(`/file/${a.id}`)}>Open<IconArrow /></button>
                                                </td>
                                                {i === 0 && wide && tailCells}
                                            </tr>
                                        ))}
                                        {(hidden > 0 || (openAll && allApps.length > ROWCAP)) && (
                                            <tr key={`${d.id}-more`}>
                                                <td colSpan={wide ? 9 : 8} style={{ background: '#FCFDFE' }}>
                                                    <button className="btn gh" style={{ fontSize: 12, color: 'var(--mut)' }} onClick={() => toggleExpanded(d.id)}>
                                                        {hidden > 0 ? `Show ${hidden} more lender${hidden === 1 ? '' : 's'}` : 'Show fewer'}
                                                    </button>
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                            <tr>
                                <td colSpan={wide ? 18 : 14} style={{ background: 'var(--surface)' }}>
                                    <input
                                        placeholder={createCustomer.isPending ? 'Adding…' : '＋ Type a customer name and press Enter'}
                                        style={{ width: 320, background: 'transparent', border: 'none', color: 'var(--mut)' }}
                                        value={newName} disabled={createCustomer.isPending}
                                        onChange={(e) => setNewName(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && addCustomer()}
                                    />
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                </>}
            </div>
        </>
    );
};

export default Customers;