import { Fragment, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { FC } from 'react';
import { fmtA, isSettled } from '../types/pipeline';
import { IconFilter, IconPlus, IconArrow, IconWhatsapp, IconMail, IconPencil } from '../components/icons/icon';
import { CommonActions } from '../components/shared/CommonActions';
import { EditableCell } from '../components/customers/Editablecell';
import { StageSelect } from '../components/customers/Stageselect';
import { MandateSelect } from '../components/customers/Mandateselect';
import { DocButton } from '../components/customers/Docbutton';
import { CustomerFilterBar, type CustomerFilters } from '../components/customers/Customerfilterbar';
import type { Deal, Application } from '../types/deal';
import { mockDeals, mockApplications, companyNameFor, lenderNameFor, userNameFor } from '../data/mockData';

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
    deal: Deal;
    companyName: string;
    applications: Application[];
}

export const Customers: FC = () => {
    const navigate = useNavigate();
    // TODO: fetch from `GET /api/deals` once the Spring Boot endpoint exists.
    const [deals] = useState<Deal[]>(mockDeals);
    const [apps] = useState<Application[]>(mockApplications);

    const [search, setSearch] = useState('');
    const [scope, setScope] = useState<Scope>('live');
    const [wide, setWide] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [filters, setFilters] = useState<CustomerFilters>(emptyFilters);
    const [expandedDeal, setExpandedDeal] = useState<Set<string>>(new Set());

    const allRows = useMemo<DealRow[]>(() => deals.map((deal) => ({
        deal,
        companyName: companyNameFor(deal.companyId),
        applications: apps.filter((a) => a.dealId === deal.id),
    })), [deals, apps]);

    // --- scope + search + filter panel, applied client-side for now ---
    // NOTE: "stalled" here is approximated as "no live application at all",
    // since the HTML's real definition (7+ days without a stage change) needs
    // stageAt timestamps that only exist once this is wired to the backend.
    const scoped = useMemo(() => {
        let r = allRows;
        if (scope === 'live') r = r.filter((row) => row.applications.some((a) => !isSettled(a.status)));
        if (scope === 'stalled') r = r.filter((row) => row.applications.length && row.applications.every((a) => isSettled(a.status)));
        if (search.trim()) {
            const q = search.toLowerCase();
            r = r.filter((row) =>
                row.companyName.toLowerCase().includes(q) ||
                row.applications.some((a) => lenderNameFor(a.lenderId).toLowerCase().includes(q)));
        }
        if (filters.stageFilter) {
            r = r.filter((row) => row.applications.some((a) => a.status === filters.stageFilter));
        }
        if (filters.product) {
            r = r.filter((row) => row.applications.some((a) => a.productId === filters.product));
        }
        if (filters.lender) {
            r = r.filter((row) => row.applications.some((a) => lenderNameFor(a.lenderId) === filters.lender));
        }
        if (filters.referredBy) {
            r = r.filter((row) => row.deal.referrer.toLowerCase().includes(filters.referredBy.toLowerCase()));
        }
        return r;
    }, [allRows, scope, search, filters]);

    const totalFiles = scoped.reduce((s, r) => s + r.applications.length, 0);

    const stageCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        allRows.forEach((r) => r.applications.forEach((a) => {
            if (!isSettled(a.status)) counts[a.status] = (counts[a.status] || 0) + 1;
        }));
        return counts;
    }, [allRows]);

    const lendersInUse = useMemo(
        () => [...new Set(allRows.flatMap((r) => r.applications.map((a) => lenderNameFor(a.lenderId))))]
            .filter((l) => l !== 'Unassigned').sort((a, b) => a.localeCompare(b)),
        [allRows],
    );

    const activeFilterCount = [
        filters.stageFilter, filters.product, filters.lender, filters.minAmt, filters.maxAmt, filters.referredBy,
    ].filter(Boolean).length;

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

                                // needs/received placeholder — real counts come from
                                // document_records once the backend exists.
                                const docSummary = { need: 8, inHand: 3, query: 0, outstanding: true };
                                const assignedName = userNameFor(d.assignedTo);
                                const existingLenderName = d.existingLenderId ? lenderNameFor(d.existingLenderId) : '';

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
                                            <EditableCell value={d.amountRequested} type="num" onCommit={() => { }} />
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            <MandateSelect status={d.mandateStatus} compact onChange={() => { }} />
                                            <div style={{ marginTop: 2, fontSize: 11, color: 'var(--dim)' }}>
                                                <EditableCell value={d.mandateFeePct} type="num" placeholder="fee %" muted width={52} onCommit={() => { }} />
                                            </div>
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            <DocButton
                                                need={docSummary.need} inHand={docSummary.inHand} queryCount={docSummary.query}
                                                hasOutstanding={docSummary.outstanding} onClick={() => { }}
                                            />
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
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.renewalDate} type="date" muted onCommit={() => { }} /></td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.remarks} muted width={120} onCommit={() => { }} /></td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={d.referrer} muted width={100} onCommit={() => { }} /></td>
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
                                                        <button className="heroLink" title={`Open the lender — ${lenderNameFor(a.lenderId)}`} style={{ flex: '0 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {lenderNameFor(a.lenderId)}
                                                        </button>
                                                        <button className="lnk" title="Change lender" aria-label="Change lender"><IconPencil /></button>
                                                    </span>
                                                </td>
                                                <td>{a.productId}</td>
                                                <td>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <StageSelect status={a.status} short onChange={() => { }} />
                                                    </span>
                                                </td>
                                                <td><EditableCell value={a.loginDate} type="date" muted onCommit={() => { }} /></td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.loggedAmount)}</td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.sanctionedAmount)}</td>
                                                <td><EditableCell value={a.outcomeDate} type="date" muted onCommit={() => { }} /></td>
                                                {wide && <td><EditableCell value={a.lenderRemarks} muted width={120} onCommit={() => { }} /></td>}
                                                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                    <button className="rowOpen" title={`Open ${companyName} × ${lenderNameFor(a.lenderId)}`} onClick={() => navigate(`/file/${a.id}`)}>Open<IconArrow /></button>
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
                                        placeholder="＋ Type a customer name and press Enter"
                                        style={{ width: 320, background: 'transparent', border: 'none', color: 'var(--mut)' }}
                                    />
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    );
};

export default Customers;