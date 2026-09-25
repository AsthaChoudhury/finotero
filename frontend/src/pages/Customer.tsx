import { useMemo, useState } from 'react';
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
import type { CustomerRow } from '../types/customer';
import { mockCustomerRows } from '../data/mockData';

type Scope = 'live' | 'stalled' | 'all';

const ROWCAP = 6;

const emptyFilters: CustomerFilters = {
    stageFilter: '', product: '', lender: '', minAmt: '', maxAmt: '', referredBy: '',
};

export const Customers: FC = () => {
    const navigate = useNavigate();
    // TODO: fetch from `GET /api/customers` once the Spring Boot endpoint exists.
    // Empty until then — no fabricated customer data.
    const [rows] = useState<CustomerRow[]>(mockCustomerRows);

    const [search, setSearch] = useState('');
    const [scope, setScope] = useState<Scope>('live');
    const [wide, setWide] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [filters, setFilters] = useState<CustomerFilters>(emptyFilters);
    const [expandedCust, setExpandedCust] = useState<Set<string>>(new Set());

    // --- scope + search + filter panel, applied client-side for now ---
    // NOTE: "stalled" here is approximated as "no live application at all",
    // since the HTML's real definition (7+ days without a stage change) needs
    // stageAt timestamps that only exist once this is wired to the backend.
    const scoped = useMemo(() => {
        let r = rows;
        if (scope === 'live') r = r.filter((row) => row.applications.some((a) => !isSettled(a.status)));
        if (scope === 'stalled') r = r.filter((row) => row.applications.length && row.applications.every((a) => isSettled(a.status)));
        if (search.trim()) {
            const q = search.toLowerCase();
            r = r.filter((row) =>
                row.customer.name.toLowerCase().includes(q) ||
                row.applications.some((a) => a.lender.toLowerCase().includes(q)));
        }
        if (filters.stageFilter) {
            r = r.filter((row) => row.applications.some((a) => a.status === filters.stageFilter));
        }
        if (filters.product) {
            r = r.filter((row) => row.applications.some((a) => a.product === filters.product));
        }
        if (filters.lender) {
            r = r.filter((row) => row.applications.some((a) => a.lender === filters.lender));
        }
        if (filters.referredBy) {
            r = r.filter((row) => row.customer.referredBy.toLowerCase().includes(filters.referredBy.toLowerCase()));
        }
        return r;
    }, [rows, scope, search, filters]);

    const totalFiles = scoped.reduce((s, r) => s + r.applications.length, 0);

    const stageCounts = useMemo(() => {
        const counts: Record<string, number> = {};
        rows.forEach((r) => r.applications.forEach((a) => {
            if (!isSettled(a.status)) counts[a.status] = (counts[a.status] || 0) + 1;
        }));
        return counts;
    }, [rows]);

    const lendersInUse = useMemo(
        () => [...new Set(rows.flatMap((r) => r.applications.map((a) => a.lender)))]
            .filter((l) => l !== 'Unassigned').sort((a, b) => a.localeCompare(b)),
        [rows],
    );

    const activeFilterCount = [
        filters.stageFilter, filters.product, filters.lender, filters.minAmt, filters.maxAmt, filters.referredBy,
    ].filter(Boolean).length;

    const toggleExpanded = (custId: string) => {
        setExpandedCust((prev) => {
            const next = new Set(prev);
            next.has(custId) ? next.delete(custId) : next.add(custId);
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
                        {scoped.length} customers · {totalFiles} files
                    </span>
                    <button className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={() => setWide((w) => !w)}>
                        {wide ? 'Fewer columns' : 'More columns'}
                    </button>
                </div>

                {/* ===== table — matches vCust()'s desktop branch ===== */}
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
                                    <th>Renewal</th><th>Ren. status</th><th>Remarks</th><th>Referred by</th>
                                </>}
                            </tr>
                        </thead>
                        <tbody>
                            {scoped.map(({ customer: c, applications: allApps }) => {
                                const openAll = expandedCust.has(c.id);
                                const list = openAll ? allApps : allApps.slice(0, ROWCAP);
                                const hidden = allApps.length - list.length;
                                const rowSpan = (list.length || 1) + (hidden > 0 || (openAll && allApps.length > ROWCAP) ? 1 : 0);

                                // needs/received placeholder — real counts come from
                                // document_records once the backend exists.
                                const docSummary = { need: 8, inHand: 3, query: 0, outstanding: true };

                                const heroCells = (
                                    <>
                                        <td className="nm cs hero" rowSpan={rowSpan}>
                                            <button className="heroName" title={c.name} onClick={() => navigate(`/customers/${c.id}`)}>{c.name}</button>
                                            {c.assignedToName
                                                ? <span className="ownTag" style={{ display: 'inline-block', marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--mut)', whiteSpace: 'nowrap' }}>{c.assignedToName}</span>
                                                : <span className="ownTag" style={{ display: 'inline-block', marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--line)', color: 'var(--amb)', whiteSpace: 'nowrap' }}>Unassigned</span>}
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            {c.fi
                                                ? <span style={{ display: 'flex', alignItems: 'center', gap: 3, minWidth: 0 }}>
                                                    <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--mut)' }}>{c.fi}</span>
                                                    <button className="lnk" title="Change lender" aria-label="Change lender"><IconPencil /></button>
                                                </span>
                                                : <button className="cell emptycell" style={{ color: 'var(--dim)', fontSize: 12 }}>add lender</button>}
                                        </td>
                                        <td className="cs hero mono" rowSpan={rowSpan} style={{ textAlign: 'right' }}>
                                            <EditableCell value={c.amt} type="num" onCommit={() => { }} />
                                        </td>
                                        <td className="cs hero" rowSpan={rowSpan}>
                                            <MandateSelect status={c.mandateStatus} compact onChange={() => { }} />
                                            <div style={{ marginTop: 2, fontSize: 11, color: 'var(--dim)' }}>
                                                <EditableCell value={c.mandateFeePct} type="num" placeholder="fee %" muted width={52} onCommit={() => { }} />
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
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={c.renewalDate} type="date" muted onCommit={() => { }} /></td>
                                        <td className="cs" rowSpan={rowSpan}>{c.renewalStatus || '—'}</td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={c.remarks} muted width={120} onCommit={() => { }} /></td>
                                        <td className="cs" rowSpan={rowSpan}><EditableCell value={c.referredBy} muted width={100} onCommit={() => { }} /></td>
                                    </>
                                ) : null;

                                if (!list.length) {
                                    return (
                                        <tr key={c.id} className="newc">
                                            {heroCells}
                                            <td colSpan={wide ? 9 : 8}>
                                                <button className="btn gh" style={{ fontSize: 12 }}><IconPlus />Log with lenders</button>
                                            </td>
                                            {tailCells}
                                        </tr>
                                    );
                                }

                                return (
                                    <>
                                        {list.map((a, i) => (
                                            <tr key={a.id} className={i === 0 ? 'newc' : undefined}>
                                                {i === 0 && heroCells}
                                                <td style={{ fontWeight: 500 }}>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                                                        <button className="heroLink" title={`Open the lender — ${a.lender}`} style={{ flex: '0 1 auto', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                            {a.lender}
                                                        </button>
                                                        <button className="lnk" title="Change lender" aria-label="Change lender"><IconPencil /></button>
                                                    </span>
                                                </td>
                                                <td>{a.product}</td>
                                                <td>
                                                    <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                                        <StageSelect status={a.status} short onChange={() => { }} />
                                                    </span>
                                                </td>
                                                <td><EditableCell value={a.loginDate} type="date" muted onCommit={() => { }} /></td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.loggedAmt)}</td>
                                                <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.sanctionedAmt)}</td>
                                                <td><EditableCell value={a.outcomeDate} type="date" muted onCommit={() => { }} /></td>
                                                {wide && <td><EditableCell value={a.remarksLender} muted width={120} onCommit={() => { }} /></td>}
                                                <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                                                    <button className="rowOpen" title={`Open ${c.name} × ${a.lender}`} onClick={() => navigate(`/file/${a.id}`)}>Open<IconArrow /></button>
                                                </td>
                                                {i === 0 && wide && tailCells}
                                            </tr>
                                        ))}
                                        {(hidden > 0 || (openAll && allApps.length > ROWCAP)) && (
                                            <tr key={`${c.id}-more`}>
                                                <td colSpan={wide ? 9 : 8} style={{ background: '#FCFDFE' }}>
                                                    <button className="btn gh" style={{ fontSize: 12, color: 'var(--mut)' }} onClick={() => toggleExpanded(c.id)}>
                                                        {hidden > 0 ? `Show ${hidden} more lender${hidden === 1 ? '' : 's'}` : 'Show fewer'}
                                                    </button>
                                                </td>
                                            </tr>
                                        )}
                                    </>
                                );
                            })}
                            <tr>
                                <td colSpan={wide ? 19 : 14} style={{ background: 'var(--surface)' }}>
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