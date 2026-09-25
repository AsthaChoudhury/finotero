import { useMemo, useState, type FC } from 'react';
import { LEAD_STAGES, LEAD_PAGE, lstg, type Lead, type LeadChangeRequest } from '../types/lead';
import { LeadDrawer } from '../components/shared/LeadDrawer';
import { mockLeads, mockLeadRequests, mockUsers } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with `GET /api/leads` once the Spring Boot endpoint exists.
// Empty until then — no fabricated leads.
const isAdmin = true; // TODO: from auth context, once real auth exists

// TODO: real agent list, from `GET /api/users?role=agent` once auth exists.
const agentUsers = mockUsers.filter((u) => u.role === 'agent').map((u) => ({ id: u.id, name: u.name }));

interface Stats {
    total: number;
    by: Record<string, number>;
    due: number;
    unassigned: number;
    converted: number;
}

const computeStats = (leads: Lead[]): Stats => {
    const by: Record<string, number> = {};
    LEAD_STAGES.forEach(([id]) => (by[id] = 0));
    leads.forEach((l) => { by[l.stage] = (by[l.stage] || 0) + 1; });
    const t = new Date().toISOString().slice(0, 10);
    return {
        total: leads.length,
        by,
        due: leads.filter((l) => l.nextAt && l.nextAt <= t).length,
        unassigned: leads.filter((l) => !l.assignedTo).length,
        converted: leads.filter((l) => l.customerId).length,
    };
};

export const Leads: FC = () => {
    const [leads, setLeads] = useState<Lead[]>(mockLeads);
    const [requests, setRequests] = useState<LeadChangeRequest[]>(mockLeadRequests);
    const [openLeadId, setOpenLeadId] = useState<string | null>(null);
    const [reqSelected, setReqSelected] = useState<Set<string>>(new Set());
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('all');
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<Set<string>>(new Set());
    const [importOpen, setImportOpen] = useState(false);
    const [bulkTarget, setBulkTarget] = useState('');

    const stats = useMemo(() => computeStats(leads), [leads]);

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        const t = new Date().toISOString().slice(0, 10);
        return leads
            .filter((l) => {
                if (filter === 'unassigned' && l.assignedTo) return false;
                if (filter === 'due' && (!l.nextAt || l.nextAt > t)) return false;
                if (!['all', 'unassigned', 'due'].includes(filter) && l.stage !== filter) return false;
                if (q && !`${l.name} ${l.phone} ${l.email} ${l.company} ${l.city} ${l.source}`.toLowerCase().includes(q)) return false;
                return true;
            })
            .sort((a, b) => (a.nextAt || '9999').localeCompare(b.nextAt || '9999') || a.name.localeCompare(b.name));
    }, [leads, query, filter]);

    const pages = Math.max(1, Math.ceil(filtered.length / LEAD_PAGE));
    const curPage = Math.min(page, pages - 1);
    const rows = filtered.slice(curPage * LEAD_PAGE, curPage * LEAD_PAGE + LEAD_PAGE);

    const pendingFor = (leadId: string) => requests.filter((r) => r.leadId === leadId && r.status === 'pending');
    const allPending = requests.filter((r) => r.status === 'pending');
    const openLead = leads.find((l) => l.id === openLeadId) || null;

    const applyChanges = (leadId: string, changes: Record<string, unknown>) => {
        setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...changes } : l)));
    };

    const handleSave = (changes: Partial<Lead>, reason?: string) => {
        if (!openLead) return;
        const diffKeys = (Object.keys(changes) as (keyof Lead)[]).filter((k) => changes[k] !== openLead[k]);
        if (!diffKeys.length) { setOpenLeadId(null); return; }
        if (isAdmin) {
            applyChanges(openLead.id, Object.fromEntries(diffKeys.map((k) => [k, changes[k]])));
        } else {
            const req: LeadChangeRequest = {
                id: crypto.randomUUID(), leadId: openLead.id, by: 'me', status: 'pending',
                changes: Object.fromEntries(diffKeys.map((k) => [k, { from: openLead[k], to: changes[k] }])),
                reason,
            };
            setRequests((prev) => [req, ...prev]);
        }
        setOpenLeadId(null);
    };

    const decideRequest = (req: LeadChangeRequest, approve: boolean) => {
        if (approve) applyChanges(req.leadId, Object.fromEntries(Object.entries(req.changes).map(([k, v]) => [k, v.to])));
        setRequests((prev) => prev.map((r) => (r.id === req.id ? { ...r, status: approve ? 'approved' : 'rejected' } : r)));
    };

    const decideForLead = (leadId: string, approve: boolean) => {
        pendingFor(leadId).forEach((r) => decideRequest(r, approve));
    };

    const kpi = (label: string, val: number, onClick: () => void, tone?: string) => (
        <button key={label} className="panel" onClick={onClick} style={{ padding: '11px 13px', textAlign: 'left', flex: 1, minWidth: 104, cursor: 'pointer' }}>
            <div style={{ fontSize: 19, fontWeight: 600, color: tone }}>{val}</div>
            <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>{label}</div>
        </button>
    );

    const chip = (key: string, label: string, n?: number) => (
        <button
            key={key}
            className={`btn${filter === key ? ' pri' : ' gh'}`}
            style={{ fontSize: 11 }}
            onClick={() => { setFilter(key); setPage(0); }}
        >
            {label}{n !== undefined && <span style={{ opacity: 0.65 }}> {n}</span>}
        </button>
    );

    return (
        <>
            <div className="top">
                <div><h1>Leads</h1><div className="subT">Cold-outreach contacts, worked toward a customer</div></div>
                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
                    <CommonActions />
                </div>
            </div>
            <div className="body">
                {/* ===== overview KPI strip ===== */}
                <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginBottom: 12 }}>
                    {kpi('Total leads', stats.total, () => { setFilter('all'); setPage(0); })}
                    {kpi('Not touched yet', stats.by.new || 0, () => { setFilter('new'); setPage(0); })}
                    {kpi('Contacted', stats.by.contacted || 0, () => { setFilter('contacted'); setPage(0); })}
                    {kpi('Interested', stats.by.interested || 0, () => { setFilter('interested'); setPage(0); }, 'var(--amb)')}
                    {kpi('Qualified', stats.by.qualified || 0, () => { setFilter('qualified'); setPage(0); }, 'var(--grn)')}
                    {kpi('Due today', stats.due, () => { setFilter('due'); setPage(0); }, stats.due ? 'var(--amb)' : undefined)}
                    {kpi('Converted', stats.converted, () => { setFilter('converted'); setPage(0); }, 'var(--grn)')}
                    {isAdmin && kpi('Unassigned', stats.unassigned, () => { setFilter('unassigned'); setPage(0); }, stats.unassigned ? 'var(--amb)' : undefined)}
                </div>

                {/* ===== approvals inbox — admin-only, only when something's pending ===== */}
                {isAdmin && allPending.length > 0 && (
                    <div className="panel" style={{ padding: 16, marginBottom: 12, borderColor: 'var(--amb)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 2 }}>
                            <div style={{ fontWeight: 600, fontSize: 14, flex: 1 }}>{allPending.length} change{allPending.length === 1 ? '' : 's'} waiting on you</div>
                            <button className="btn" style={{ fontSize: 11 }} onClick={() => allPending.forEach((r) => decideRequest(r, true))}>Approve all {allPending.length}</button>
                            {reqSelected.size > 0 && (
                                <>
                                    <button className="btn pri" style={{ fontSize: 11 }} onClick={() => { allPending.filter((r) => reqSelected.has(r.id)).forEach((r) => decideRequest(r, true)); setReqSelected(new Set()); }}>Approve {reqSelected.size} selected</button>
                                    <button className="btn gh" style={{ fontSize: 11 }} onClick={() => { allPending.filter((r) => reqSelected.has(r.id)).forEach((r) => decideRequest(r, false)); setReqSelected(new Set()); }}>Reject {reqSelected.size}</button>
                                </>
                            )}
                        </div>
                        <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 8 }}>Nothing below has been applied to a lead yet.</div>
                        <div style={{ maxHeight: 320, overflow: 'auto' }}>
                            {allPending.slice(0, 60).map((r) => {
                                const l = leads.find((x) => x.id === r.leadId);
                                return (
                                    <div key={r.id} style={{ borderTop: '1px solid var(--line)', padding: '8px 0', display: 'flex', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                                        <input
                                            type="checkbox" style={{ marginTop: 3 }} checked={reqSelected.has(r.id)}
                                            onChange={(e) => setReqSelected((prev) => { const next = new Set(prev); e.target.checked ? next.add(r.id) : next.delete(r.id); return next; })}
                                        />
                                        <div style={{ flex: 1, minWidth: 230 }}>
                                            <button className="lnk" style={{ fontWeight: 600 }} onClick={() => setOpenLeadId(r.leadId)}>{l?.name || '(lead)'}</button>
                                            <span style={{ fontSize: 11, color: 'var(--dim)' }}> · {r.by}</span>
                                            {Object.keys(r.changes).map((k) => (
                                                <div key={k} style={{ fontSize: 12, marginTop: 2 }}>
                                                    <span style={{ color: 'var(--mut)' }}>{k}</span>:{' '}
                                                    <span style={{ textDecoration: 'line-through', color: 'var(--dim)' }}>{String(r.changes[k].from || '—').slice(0, 60)}</span>{' '}
                                                    → <b>{String(r.changes[k].to).slice(0, 60)}</b>
                                                </div>
                                            ))}
                                            {r.reason && <div style={{ fontSize: 11, color: 'var(--mut)', marginTop: 2 }}>“{r.reason}”</div>}
                                        </div>
                                        <div style={{ display: 'flex', gap: 6 }}>
                                            <button className="btn pri" style={{ fontSize: 11 }} onClick={() => decideRequest(r, true)}>Approve</button>
                                            <button className="btn gh" style={{ fontSize: 11 }} onClick={() => decideRequest(r, false)}>Reject</button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {/* ===== how the list is moving — admin-only, only when there's data ===== */}
                {isAdmin && leads.length > 0 && (
                    <div className="panel" style={{ padding: 14, marginBottom: 12 }}>
                        <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 9 }}>How the list is moving</div>
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', fontSize: 11, color: 'var(--dim)' }}>
                                        <th style={{ padding: '5px 9px' }}>Agent</th><th style={{ padding: '5px 9px' }}>Leads</th>
                                        <th style={{ padding: '5px 9px' }}>Untouched</th><th style={{ padding: '5px 9px' }}>Contacted</th>
                                        <th style={{ padding: '5px 9px' }}>Interested</th><th style={{ padding: '5px 9px' }}>Qualified</th>
                                        <th style={{ padding: '5px 9px' }}>Converted</th><th style={{ padding: '5px 9px' }}>Due</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[...agentUsers, { id: '', name: 'Unassigned' }].map((u) => {
                                        const ls = leads.filter((l) => (l.assignedTo || '') === u.id);
                                        if (!ls.length && u.id) return null;
                                        const c = (stage: string) => ls.filter((l) => l.stage === stage).length;
                                        const t = new Date().toISOString().slice(0, 10);
                                        return (
                                            <tr key={u.id || 'unassigned'} style={{ borderTop: '1px solid var(--line)' }}>
                                                <td style={{ padding: '6px 9px' }}>{u.id ? <button className="lnk">{u.name}</button> : <span style={{ color: 'var(--amb)' }}>Unassigned</span>}</td>
                                                <td className="mono" style={{ padding: '6px 9px' }}>{ls.length}</td>
                                                <td className="mono" style={{ padding: '6px 9px', color: 'var(--dim)' }}>{c('new')}</td>
                                                <td className="mono" style={{ padding: '6px 9px' }}>{c('contacted')}</td>
                                                <td className="mono" style={{ padding: '6px 9px', color: 'var(--amb)' }}>{c('interested')}</td>
                                                <td className="mono" style={{ padding: '6px 9px', color: 'var(--grn)' }}>{c('qualified')}</td>
                                                <td className="mono" style={{ padding: '6px 9px', color: 'var(--grn)' }}>{ls.filter((l) => l.customerId).length}</td>
                                                <td className="mono" style={{ padding: '6px 9px' }}>{ls.filter((l) => l.nextAt && l.nextAt <= t).length}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {/* ===== import panel — toggled by the Import button below ===== */}
                {isAdmin && importOpen && (
                    <div className="panel" style={{ padding: 16, marginBottom: 12 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 2 }}>Import more leads</div>
                        <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>
                            Paste from Excel or choose a .csv. First row must be headers — Name, Phone, Email, Company,
                            Job Title, City, Industry and Source are recognised in any order. Rows already on the list
                            (same phone or email) are skipped.
                        </div>
                        <input type="file" accept=".csv,.tsv,.txt" style={{ fontSize: 12, marginBottom: 8 }} />
                        <textarea className="mono" placeholder="Name,Phone,Email,Company" style={{ width: '100%', height: 100, fontSize: 12 }} />
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 12, color: 'var(--mut)' }}>Assign all to</span>
                            <select style={{ fontSize: 12 }}>
                                <option value="">Nobody yet</option>
                                {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                            </select>
                            <button className="btn pri">Import</button>
                            <button className="btn gh" onClick={() => setImportOpen(false)}>Cancel</button>
                        </div>
                    </div>
                )}

                {/* ===== search + filter chips + table ===== */}
                <div className="panel" style={{ padding: 16 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 10 }}>
                        <input
                            placeholder="Search name, phone, email, company"
                            style={{ fontSize: 12, padding: '4px 8px', minWidth: 210 }}
                            value={query} onChange={(e) => { setQuery(e.target.value); setPage(0); }}
                        />
                        {chip('all', 'All', stats.total)}
                        {chip('due', 'Due', stats.due)}
                        {LEAD_STAGES.map(([id, label]) => chip(id, label, stats.by[id] || 0))}
                        {isAdmin && chip('unassigned', 'Unassigned', stats.unassigned)}
                        {isAdmin && (
                            <button className="btn pri" style={{ fontSize: 11, marginLeft: 'auto' }} onClick={() => setImportOpen((o) => !o)}>Import</button>
                        )}
                    </div>

                    {isAdmin && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--mut)', flexWrap: 'wrap', marginBottom: 10 }}>
                            <span>{selected.size ? <>Assign <b>{selected.size} selected</b></> : <>Assign all <b>{filtered.length} shown</b></>} to</span>
                            <select style={{ fontSize: 12 }} value={bulkTarget} onChange={(e) => setBulkTarget(e.target.value)}>
                                <option value="">—</option>
                                {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                                <option value="__none">Unassign</option>
                            </select>
                            <button className="btn" style={{ fontSize: 11 }}>Apply</button>
                            {selected.size > 0 && <button className="btn gh" style={{ fontSize: 11 }} onClick={() => setSelected(new Set())}>Clear selection</button>}
                        </div>
                    )}

                    {rows.length ? (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ textAlign: 'left', fontSize: 11, color: 'var(--dim)' }}>
                                        {isAdmin && (
                                            <th style={{ padding: '6px 8px' }}>
                                                <input
                                                    type="checkbox"
                                                    checked={rows.length > 0 && rows.every((l) => selected.has(l.id))}
                                                    onChange={(e) => {
                                                        setSelected((prev) => {
                                                            const next = new Set(prev);
                                                            rows.forEach((l) => (e.target.checked ? next.add(l.id) : next.delete(l.id)));
                                                            return next;
                                                        });
                                                    }}
                                                />
                                            </th>
                                        )}
                                        <th style={{ padding: '6px 10px' }}>Lead</th>
                                        <th style={{ padding: '6px 10px' }}>Phone</th>
                                        <th style={{ padding: '6px 10px' }}>Stage</th>
                                        <th style={{ padding: '6px 10px' }}>Follow up</th>
                                        {isAdmin && <th style={{ padding: '6px 10px' }}>Assigned to</th>}
                                        <th style={{ padding: '6px 10px' }}>Comment</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((l) => {
                                        const s = lstg(l.stage);
                                        return (
                                            <tr key={l.id} style={{ borderTop: '1px solid var(--line)' }}>
                                                {isAdmin && (
                                                    <td style={{ padding: '8px 8px' }}>
                                                        <input
                                                            type="checkbox" checked={selected.has(l.id)}
                                                            onChange={(e) => {
                                                                setSelected((prev) => {
                                                                    const next = new Set(prev);
                                                                    e.target.checked ? next.add(l.id) : next.delete(l.id);
                                                                    return next;
                                                                });
                                                            }}
                                                        />
                                                    </td>
                                                )}
                                                <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                                                    <button className="lnk" style={{ fontWeight: 600 }} onClick={() => setOpenLeadId(l.id)}>{l.name || '—'}</button>
                                                    {pendingFor(l.id).length > 0 && (
                                                        <span style={{ marginLeft: 6, fontSize: 10, padding: '1px 6px', borderRadius: 9, border: '1px solid var(--amb)', color: 'var(--amb)' }}>
                                                            {pendingFor(l.id).length} pending
                                                        </span>
                                                    )}
                                                    {l.customerId && <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--grn)' }}>customer</span>}
                                                    {(l.company || l.title) && (
                                                        <div style={{ fontSize: 11, color: 'var(--dim)' }}>
                                                            {[l.title, l.company, l.city].filter(Boolean).join(' · ')}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="mono" style={{ padding: '8px 10px', fontSize: 12, whiteSpace: 'nowrap' }}>{l.phone || '—'}</td>
                                                <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                                                    <span style={{ fontSize: 12, color: s[2] }}>{s[1]}</span>
                                                </td>
                                                <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', fontSize: 12 }}>{l.nextAt || '—'}</td>
                                                {isAdmin && <td style={{ padding: '8px 10px', whiteSpace: 'nowrap', fontSize: 12 }}>{l.assignedTo || 'Unassigned'}</td>}
                                                <td style={{ padding: '8px 10px', fontSize: 12, color: 'var(--mut)', maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.note}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <div style={{ padding: 26, textAlign: 'center', fontSize: 12, color: 'var(--mut)' }}>
                            {isAdmin ? 'No leads yet. Import your list to get started.' : 'No leads assigned to you yet.'}
                        </div>
                    )}

                    {pages > 1 && (
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center', padding: 12, fontSize: 12 }}>
                            <button className="btn gh" style={{ fontSize: 11 }} disabled={!curPage} onClick={() => setPage(0)}>First</button>
                            <button className="btn gh" style={{ fontSize: 11 }} disabled={!curPage} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</button>
                            <span style={{ color: 'var(--mut)' }}>{curPage * LEAD_PAGE + 1}–{Math.min(filtered.length, (curPage + 1) * LEAD_PAGE)} of {filtered.length}</span>
                            <button className="btn gh" style={{ fontSize: 11 }} disabled={curPage >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>Next</button>
                            <button className="btn gh" style={{ fontSize: 11 }} disabled={curPage >= pages - 1} onClick={() => setPage(pages - 1)}>Last</button>
                        </div>
                    )}
                </div>
            </div>

            {openLead && (
                // TODO: canWork should also be true when the lead is assigned to the
                // current user, once real auth/session exists (need "my id" to check).
                <LeadDrawer
                    lead={openLead}
                    isAdmin={isAdmin}
                    canWork={isAdmin}
                    pending={pendingFor(openLead.id)}
                    history={requests.filter((r) => r.leadId === openLead.id && r.status !== 'superseded').slice(0, 8)}
                    onClose={() => setOpenLeadId(null)}
                    onSave={handleSave}
                    onApprovePending={() => decideForLead(openLead.id, true)}
                    onRejectPending={() => decideForLead(openLead.id, false)}
                    onConvert={() => { /* TODO: wire once Customers has shared state/backend */ }}
                />
            )}
        </>
    );
};

export default Leads;
