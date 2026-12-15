import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { LEAD_STAGES, LEAD_PAGE, lstg } from '../types/lead';
import { DEFAULT_ENTITY_TYPE } from '../types/company';
import { LeadDrawer, draftFromLead, AGENT_FIELDS, type LeadDraft } from '../components/shared/LeadDrawer';
import { CommonActions } from '../components/shared/CommonActions';
import { NewLeadModal } from '../components/shared/NewLeadModal';
import { showToast } from '../components/shared/Toast';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/api';
import {
  leadDate, toNextAt, useDeals, useLeads, usePendingLeadChangeRequests, useProducts, useUsers,
  type ApiLead, type ApiLeadChangeRequest,
} from '../lib/queries';
import { useConvertLead, useDecideLeadChange, useDeleteLead, useProposeLeadChange, useUpdateLead, strOrNull } from '../lib/mutations';

interface Stats {
  total: number;
  by: Record<string, number>;
  due: number;
  unassigned: number;
  converted: number;
}

const todayISO = () => new Date().toISOString().slice(0, 10);
const isDue = (l: ApiLead, t: string) => !!l.nextAt && leadDate(l.nextAt) <= t;
const isConverted = (l: ApiLead) => !!l.convertedDealId || l.stage === 'converted';

const computeStats = (leads: ApiLead[]): Stats => {
  const by: Record<string, number> = {};
  LEAD_STAGES.forEach(([id]) => (by[id] = 0));
  leads.forEach((l) => { by[l.stage] = (by[l.stage] || 0) + 1; });
  const t = todayISO();
  return {
    total: leads.length,
    by,
    due: leads.filter((l) => isDue(l, t)).length,
    unassigned: leads.filter((l) => !l.assignedToId).length,
    converted: leads.filter(isConverted).length,
  };
};

const CHANGE_LABEL: Record<string, string> = { stage: 'Stage', note: 'Comment', nextAt: 'Follow up' };
const showChange = (k: string, v: string | null) =>
  !v ? '—' : k === 'stage' ? lstg(v)[1] : k === 'nextAt' ? leadDate(v) : v.slice(0, 60);

const LeadDateCell: FC<{
  leadId: string;
  leadName: string;
  initial: string;
  onCommit: (nextDate: string) => void;
}> = ({ leadId, leadName, initial, onCommit }) => {
  const [val, setVal] = useState(initial);
  const committedRef = useRef(initial);
  const timerRef = useRef<number | null>(null);

  const flush = (next: string) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (next === committedRef.current) return;
    if (next && !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(next)) return;
    committedRef.current = next;
    onCommit(next);
  };

  useEffect(() => () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
  }, []);

  return (
    <input
      id={`lead-date-${leadId}`}
      name={`lead-date-${leadId}`}
      type="date"
      aria-label={`Follow up date for ${leadName}`}
      className="ldsInlineDate"
      value={val}
      onChange={(e) => {
        const next = e.target.value;
        setVal(next);
        if (timerRef.current !== null) window.clearTimeout(timerRef.current);
        if (!next || /^(19|20)\d{2}-\d{2}-\d{2}$/.test(next)) {
          timerRef.current = window.setTimeout(() => flush(next), 650);
        }
      }}
      onBlur={() => {
        if (val && !/^(19|20)\d{2}-\d{2}-\d{2}$/.test(val)) {
          setVal(committedRef.current);
          return;
        }
        flush(val);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
    />
  );
};

export const Leads: FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';

  const leadsQ = useLeads();
  const dealsQ = useDeals();
  const pendingQ = usePendingLeadChangeRequests(isAdmin);
  const usersQ = useUsers(isAdmin);
  const productsQ = useProducts();

  const updateLead = useUpdateLead();
  const proposeChange = useProposeLeadChange();
  const decide = useDecideLeadChange();
  const convertLead = useConvertLead();
  const deleteLead = useDeleteLead();

  const leads = useMemo(() => leadsQ.data ?? [], [leadsQ.data]);
  const [openLeadId, setOpenLeadId] = useState<string | null>(null);
  const [reqSelected, setReqSelected] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [importOpen, setImportOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [bulkTarget, setBulkTarget] = useState('');

  const userName = (id: string | null) => {
    if (!id) return 'Unassigned';
    if (id === currentUser?.id) return 'You';
    return usersQ.data?.find((u) => u.id === id)?.name ?? 'Agent';
  };
  const agentUsers = (usersQ.data ?? []).filter((u) => u.role === 'AGENT' && u.isActive !== false);

  const stats = useMemo(() => computeStats(leads), [leads]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const t = todayISO();
    return leads
      .filter((l) => {
        if (filter === 'unassigned' && l.assignedToId) return false;
        if (filter === 'due' && !isDue(l, t)) return false;
        if (!['all', 'unassigned', 'due'].includes(filter) && l.stage !== filter) return false;
        if (ownerFilter && (l.assignedToId || '') !== ownerFilter) return false;
        if (q && !`${l.name} ${l.phone ?? ''} ${l.email ?? ''} ${l.companyName ?? ''} ${l.source ?? ''}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (leadDate(a.nextAt) || '9999').localeCompare(leadDate(b.nextAt) || '9999') || a.name.localeCompare(b.name));
  }, [leads, query, filter, ownerFilter]);

  const pages = Math.max(1, Math.ceil(filtered.length / LEAD_PAGE));
  const curPage = Math.min(page, pages - 1);
  const rows = filtered.slice(curPage * LEAD_PAGE, curPage * LEAD_PAGE + LEAD_PAGE);

  const allPending = pendingQ.data ?? [];
  const pendingFor = (leadId: string) => allPending.filter((r) => r.leadId === leadId);
  const openLead = leads.find((l) => l.id === openLeadId) || null;

  const canWork = (l: ApiLead) => isAdmin || (!!currentUser && l.assignedToId === currentUser.id);

  const handleSave = (draft: LeadDraft, reason: string) => {
    if (!openLead) return;
    const before = draftFromLead(openLead);
    const diff = (Object.keys(draft) as (keyof LeadDraft)[]).filter((k) => draft[k] !== before[k]);
    if (!diff.length) { setOpenLeadId(null); return; }
    const close = { onSuccess: () => setOpenLeadId(null) };

    if (isAdmin) {
      const changes: Partial<ApiLead> = {};
      diff.forEach((k) => {
        if (k === 'nextDate') changes.nextAt = toNextAt(draft.nextDate);
        else if (k === 'name') changes.name = draft.name.trim();
        else if (k === 'stage') changes.stage = draft.stage;
        else changes[k] = strOrNull(draft[k]);
      });
      if (changes.name === '') { showToast('A lead needs a name'); return; }
      updateLead.mutate({ lead: openLead, changes }, close);
      return;
    }

    const proposable = diff.filter((k) => AGENT_FIELDS.includes(k));
    if (proposable.includes('nextDate') && !draft.nextDate) {
      showToast('Clearing the follow-up date needs an admin — pick a new date instead');
      return;
    }
    if (!proposable.length) { setOpenLeadId(null); return; }
    proposeChange.mutate({
      leadId: openLead.id,
      stage: proposable.includes('stage') ? draft.stage : null,
      note: proposable.includes('note') ? draft.note : null,
      nextAt: proposable.includes('nextDate') ? toNextAt(draft.nextDate) : null,
      reason,
    }, close);
  };

  const decideRequest = (req: ApiLeadChangeRequest, approve: boolean) =>
    decide.mutate({ requestId: req.id, leadId: req.leadId, approve });

  const applyBulkAssign = () => {
    if (!bulkTarget) return;
    const assignedToId = bulkTarget === '__none' ? null : bulkTarget;
    const targets = (selected.size ? leads.filter((l) => selected.has(l.id)) : filtered)
      .filter((l) => l.assignedToId !== assignedToId);
    if (!targets.length) return;
    targets.forEach((lead) => updateLead.mutate({ lead, changes: { assignedToId } }));
    showToast(`${assignedToId ? 'Assigning' : 'Unassigning'} ${targets.length} lead${targets.length === 1 ? '' : 's'}`);
    setSelected(new Set());
    setBulkTarget('');
  };

  const openCustomerFor = (l: ApiLead) => {
    const deal = dealsQ.data?.find((d) => d.id === l.convertedDealId);
    return deal ? () => navigate(`/customers/${deal.companyId}`) : undefined;
  };

  const kpi = (key: string, label: string, val: number, onClick: () => void, tone?: string) => (
    <button
      key={label}
      type="button"
      className={`panel ldsKpi${filter === key ? ' on' : ''}`}
      onClick={onClick}
    >
      <div className="ldsKpiVal mono" style={tone ? { color: tone } : undefined}>{val}</div>
      <div className="ldsKpiLbl">{label}</div>
    </button>
  );

  const chip = (key: string, label: string, n?: number) => (
    <button
      key={key}
      type="button"
      className={`btn ldsChip${filter === key ? ' pri' : ' gh'}`}
      onClick={() => { setFilter(key); setPage(0); }}
    >
      {label}{n !== undefined && <span className="ldsChipN mono"> {n}</span>}
    </button>
  );

  const header = (
    <div className="top">
      <div>
        <h1>Leads</h1>
        <div className="subT">Cold-outreach contacts, worked toward a customer</div>
      </div>
      <div className="ldsTopAct">
        <button type="button" className="btn" onClick={() => setNewOpen(true)}>New lead</button>
        <CommonActions />
      </div>
    </div>
  );

  const newLeadModal = newOpen && currentUser ? (
    <NewLeadModal
      isAdmin={isAdmin}
      currentUserId={currentUser.id}
      agents={agentUsers}
      products={productsQ.data ?? []}
      onClose={() => setNewOpen(false)}
      onCreated={(lead) => { setNewOpen(false); setOpenLeadId(lead.id); }}
    />
  ) : null;

  if (leadsQ.isError) {
    return (
      <>
        {newLeadModal}
        {header}
        <div className="body">
          <div className="panel">
            <div className="empty" style={{ color: 'var(--red)', padding: '24px 20px' }}>
              Couldn&apos;t load leads: {errorMessage(leadsQ.error)}{' '}
              <button type="button" className="btn gh" onClick={() => leadsQ.refetch()}>Retry</button>
            </div>
          </div>
        </div>
      </>
    );
  }
  if (leadsQ.isPending) {
    return <>{newLeadModal}{header}<div className="body"><div className="empty">Loading leads…</div></div></>;
  }

  const agentRows = usersQ.data
    ? agentUsers.map((u) => ({ id: u.id, name: u.name }))
    : [...new Set(leads.map((l) => l.assignedToId).filter((x): x is string => !!x))].map((id) => ({ id, name: userName(id) }));

  return (
    <>
      {newLeadModal}
      {header}
      <div className="body">
        <div className="ldsKpiRow">
          {kpi('all', 'Total leads', stats.total, () => { setFilter('all'); setPage(0); })}
          {kpi('new', 'Not touched yet', stats.by.new || 0, () => { setFilter('new'); setPage(0); })}
          {kpi('contacted', 'Contacted', stats.by.contacted || 0, () => { setFilter('contacted'); setPage(0); })}
          {kpi('interested', 'Interested', stats.by.interested || 0, () => { setFilter('interested'); setPage(0); }, 'var(--amb)')}
          {kpi('qualified', 'Qualified', stats.by.qualified || 0, () => { setFilter('qualified'); setPage(0); }, 'var(--grn)')}
          {kpi('due', 'Due today', stats.due, () => { setFilter('due'); setPage(0); }, stats.due ? 'var(--amb)' : undefined)}
          {kpi('converted', 'Converted', stats.converted, () => { setFilter('converted'); setPage(0); }, 'var(--grn)')}
          {isAdmin && kpi('unassigned', 'Unassigned', stats.unassigned, () => { setFilter('unassigned'); setPage(0); }, stats.unassigned ? 'var(--amb)' : undefined)}
        </div>

        {isAdmin && pendingQ.isError && (
          <div className="empty" style={{ color: 'var(--red)', marginBottom: 12 }}>
            Couldn&apos;t load pending approvals: {errorMessage(pendingQ.error)}
          </div>
        )}
        {isAdmin && allPending.length > 0 && (
          <div className="panel ldsInboxPanel">
            <div className="ldsInboxHead">
              <div className="ldsInboxTitle">
                {allPending.length} change{allPending.length === 1 ? '' : 's'} waiting on you
              </div>
              <button
                type="button"
                className="btn ldsMiniBtn"
                disabled={decide.isPending}
                onClick={() => allPending.forEach((r) => decideRequest(r, true))}
              >
                Approve all {allPending.length}
              </button>
              {reqSelected.size > 0 && (
                <>
                  <button
                    type="button"
                    className="btn pri ldsMiniBtn"
                    onClick={() => {
                      allPending.filter((r) => reqSelected.has(r.id)).forEach((r) => decideRequest(r, true));
                      setReqSelected(new Set());
                    }}
                  >
                    Approve {reqSelected.size} selected
                  </button>
                  <button
                    type="button"
                    className="btn gh ldsMiniBtn"
                    onClick={() => {
                      allPending.filter((r) => reqSelected.has(r.id)).forEach((r) => decideRequest(r, false));
                      setReqSelected(new Set());
                    }}
                  >
                    Reject {reqSelected.size}
                  </button>
                </>
              )}
            </div>
            <div className="ldsInboxSub">Nothing below has been applied to a lead yet.</div>
            <div className="ldsInboxList">
              {allPending.slice(0, 60).map((r) => {
                const l = leads.find((x) => x.id === r.leadId);
                return (
                  <div key={r.id} className="ldsInboxItem">
                    <input
                      type="checkbox"
                      aria-label={`Select pending change for ${l?.name || 'lead'}`}
                      style={{ marginTop: 3 }}
                      checked={reqSelected.has(r.id)}
                      onChange={(e) => setReqSelected((prev) => {
                        const next = new Set(prev);
                        if (e.target.checked) next.add(r.id); else next.delete(r.id);
                        return next;
                      })}
                    />
                    <div className="ldsInboxBody">
                      <button type="button" className="lnk" style={{ fontWeight: 600 }} onClick={() => setOpenLeadId(r.leadId)}>
                        {l?.name || '(lead)'}
                      </button>
                      <span className="ldsReqMeta"> · {userName(r.requestedById)}</span>
                      {Object.keys(r.changes).map((k) => (
                        <div key={k} className="ldsReqDiff">
                          <span style={{ color: 'var(--mut)' }}>{CHANGE_LABEL[k] || k}</span>:{' '}
                          <span style={{ textDecoration: 'line-through', color: 'var(--dim)' }}>{showChange(k, r.changes[k].from)}</span>{' '}
                          → <b>{showChange(k, r.changes[k].to)}</b>
                        </div>
                      ))}
                      {r.reason && <div className="ldsReqReason">&ldquo;{r.reason}&rdquo;</div>}
                    </div>
                    <div className="ldsInboxActs">
                      <button type="button" className="btn pri ldsMiniBtn" onClick={() => decideRequest(r, true)}>Approve</button>
                      <button type="button" className="btn gh ldsMiniBtn" onClick={() => decideRequest(r, false)}>Reject</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {isAdmin && leads.length > 0 && (
          <div className="panel ldsBoardPanel">
            <div className="ldsBoardTitle">How the list is moving</div>
            <div className="ldsTableScroll">
              <table className="ldsSummaryTable">
                <thead>
                  <tr>
                    <th>Team member</th>
                    <th>Leads</th>
                    <th>Untouched</th>
                    <th>Contacted</th>
                    <th>Interested</th>
                    <th>Qualified</th>
                    <th>Converted</th>
                    <th>Due</th>
                    <th>Waiting on you</th>
                  </tr>
                </thead>
                <tbody>
                  {[...agentRows, { id: '', name: 'Unassigned' }].map((u) => {
                    const ls = leads.filter((l) => (l.assignedToId || '') === u.id);
                    if (!ls.length && u.id) return null;
                    const c = (stage: string) => ls.filter((l) => l.stage === stage).length;
                    const t = todayISO();
                    const waiting = u.id ? allPending.filter((r) => r.requestedById === u.id).length : 0;
                    return (
                      <tr
                        key={u.id || 'unassigned'}
                        className="clkRow"
                        title={u.id ? `Open ${u.name}'s book` : 'Show unassigned leads'}
                        onClick={() => (u.id ? navigate(`/team?agent=${u.id}`) : (setFilter('unassigned'), setPage(0)))}
                      >
                        <td>
                          {u.id
                            ? <button type="button" className="lnk" style={{ fontWeight: 600 }}>{u.name}</button>
                            : <button type="button" className="lnk" style={{ color: 'var(--amb)' }}>Unassigned</button>}
                        </td>
                        <td className="mono">{ls.length}</td>
                        <td className="mono" style={{ color: 'var(--dim)' }}>{c('new')}</td>
                        <td className="mono">{c('contacted')}</td>
                        <td className="mono" style={{ color: 'var(--amb)' }}>{c('interested')}</td>
                        <td className="mono" style={{ color: 'var(--grn)' }}>{c('qualified')}</td>
                        <td className="mono" style={{ color: 'var(--grn)' }}>{ls.filter(isConverted).length}</td>
                        <td className="mono">{ls.filter((l) => isDue(l, t)).length}</td>
                        <td className="mono">
                          {waiting ? <b style={{ color: 'var(--amb)' }}>{waiting}</b> : <span style={{ color: 'var(--dim)' }}>—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {isAdmin && importOpen && (
          <div className="panel ldsImportPanel">
            <div className="ldsImportTitle">Import more leads</div>
            <div className="ldsImportBody">
              Lead import isn&apos;t available yet — the importer brings in customers and their lender files.{' '}
              <button type="button" className="lnk" onClick={() => navigate('/import')}>Import customers instead</button>
            </div>
            <button type="button" className="btn gh" onClick={() => setImportOpen(false)}>Close</button>
          </div>
        )}

        <div className="panel ldsMainPanel">
          <div className="ldsFilterBar">
            <input
              id="q"
              type="search"
              placeholder="Search name, phone, email, company…"
              aria-label="Search leads"
              className="ldsSearchIn"
              value={query}
              onChange={(e) => { setQuery(e.target.value); setPage(0); }}
            />
            {chip('all', 'All', stats.total)}
            {chip('due', 'Due', stats.due)}
            {LEAD_STAGES.map(([id, label]) => chip(id, label, stats.by[id] || 0))}
            {isAdmin && chip('unassigned', 'Unassigned', stats.unassigned)}
            <div className="ldsBarRight">
              {isAdmin && (
                <select
                  aria-label="Filter by team member"
                  className="ldsOwnerFilter"
                  value={ownerFilter}
                  onChange={(e) => { setOwnerFilter(e.target.value); setPage(0); }}
                >
                  <option value="">Any team member</option>
                  {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </select>
              )}
              {isAdmin && (
                <button
                  type="button"
                  className="btn pri ldsMiniBtn"
                  onClick={() => setImportOpen((o) => !o)}
                >
                  Import
                </button>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="ldsBulkBar">
              <span>{selected.size ? <>Assign <b>{selected.size} selected</b></> : <>Assign all <b>{filtered.length} shown</b></>} to</span>
              <select
                aria-label="Bulk assign target"
                className="ldsBulkSel"
                value={bulkTarget}
                onChange={(e) => setBulkTarget(e.target.value)}
              >
                <option value="">—</option>
                {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                <option value="__none">Unassign</option>
              </select>
              <button type="button" className="btn ldsMiniBtn" disabled={!bulkTarget} onClick={applyBulkAssign}>Apply</button>
              {!usersQ.data && <span className="ldsDimHint">Team list unavailable — only unassigning works right now.</span>}
              {selected.size > 0 && (
                <button type="button" className="btn gh ldsMiniBtn" onClick={() => setSelected(new Set())}>Clear selection</button>
              )}
            </div>
          )}

          {rows.length ? (
            <div className="ldsTableScroll">
              <table className="ldsTable">
                <thead>
                  <tr>
                    {isAdmin && (
                      <th style={{ width: 34 }}>
                        <input
                          type="checkbox"
                          aria-label="Select all leads on page"
                          checked={rows.length > 0 && rows.every((l) => selected.has(l.id))}
                          onChange={(e) => {
                            setSelected((prev) => {
                              const next = new Set(prev);
                              rows.forEach((l) => { if (e.target.checked) next.add(l.id); else next.delete(l.id); });
                              return next;
                            });
                          }}
                        />
                      </th>
                    )}
                    <th>Lead</th>
                    <th>Phone</th>
                    <th>Email</th>
                    <th>Stage</th>
                    <th>Follow up</th>
                    {isAdmin && <th>Assigned to</th>}
                    <th>Comment</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((l) => {
                    const s = lstg(l.stage);
                    const nPending = pendingFor(l.id).length;
                    return (
                      <tr key={l.id}>
                        {isAdmin && (
                          <td>
                            <input
                              id={`lead-sel-${l.id}`}
                              name={`lead-sel-${l.id}`}
                              type="checkbox"
                              aria-label={`Select ${l.name}`}
                              checked={selected.has(l.id)}
                              onChange={(e) => {
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (e.target.checked) next.add(l.id); else next.delete(l.id);
                                  return next;
                                });
                              }}
                            />
                          </td>
                        )}
                        <td className="ldsLeadCell">
                          <div className="ldsLeadTop">
                            <button type="button" className="lnk ldsLeadLink" onClick={() => setOpenLeadId(l.id)}>
                              {l.name || '—'}
                            </button>
                            <button
                              type="button"
                              className="rowOpen"
                              title="Open every field on this lead"
                              onClick={() => setOpenLeadId(l.id)}
                            >
                              Open
                            </button>
                            {nPending > 0 && <span className="ldsRowPend">{nPending} pending</span>}
                            {l.convertedDealId && <span className="ldsRowConv">customer</span>}
                          </div>
                          {(l.companyName || l.source) && (
                            <div className="ldsLeadSub">
                              {[l.companyName, l.source].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="mono ldsNowrap">{l.phone || '—'}</td>
                        <td className="ldsEmailCell">{l.email || '—'}</td>
                        <td className="ldsNowrap">
                          {isAdmin ? (
                            <select
                              id={`lead-stage-${l.id}`}
                              name={`lead-stage-${l.id}`}
                              aria-label={`Stage for ${l.name}`}
                              className="ldsInlineSel"
                              value={l.stage}
                              onChange={(e) => updateLead.mutate({ lead: l, changes: { stage: e.target.value } })}
                            >
                              {LEAD_STAGES.filter(([id]) => id !== 'converted' || l.stage === 'converted' || !!l.convertedDealId).map(([id, label]) => (
                                <option key={id} value={id}>{label}</option>
                              ))}
                            </select>
                          ) : (
                            <span style={{ color: s[2] }}>{s[1]}</span>
                          )}
                        </td>
                        <td className="ldsNowrap">
                          {isAdmin ? (
                            <LeadDateCell
                              key={`${l.id}-${l.nextAt ?? ''}`}
                              leadId={l.id}
                              leadName={l.name}
                              initial={leadDate(l.nextAt)}
                              onCommit={(nextDate) => updateLead.mutate({ lead: l, changes: { nextAt: toNextAt(nextDate) } })}
                            />
                          ) : (
                            <span>{leadDate(l.nextAt) || '—'}</span>
                          )}
                        </td>
                        {isAdmin && (
                          <td className="ldsNowrap">
                            {usersQ.data ? (
                              <select
                                id={`lead-owner-${l.id}`}
                                name={`lead-owner-${l.id}`}
                                aria-label={`Assigned agent for ${l.name}`}
                                className="ldsInlineSel"
                                value={l.assignedToId || ''}
                                onChange={(e) => updateLead.mutate({ lead: l, changes: { assignedToId: e.target.value || null } })}
                              >
                                <option value="">Unassigned</option>
                                {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                              </select>
                            ) : (
                              <span>{userName(l.assignedToId)}</span>
                            )}
                          </td>
                        )}
                        <td className="ldsCommentCell" title={l.note || undefined}>
                          {l.note || ''}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="ldsEmptyBox">
              {leads.length
                ? 'No leads match this view.'
                : isAdmin
                  ? 'No leads yet. Add a lead to get started.'
                  : 'No leads assigned to you yet.'}
            </div>
          )}

          {pages > 1 && (
            <div className="ldsPager">
              <button type="button" className="btn gh ldsMiniBtn" disabled={!curPage} onClick={() => setPage(0)}>First</button>
              <button type="button" className="btn gh ldsMiniBtn" disabled={!curPage} onClick={() => setPage((p) => Math.max(0, p - 1))}>Previous</button>
              <span style={{ color: 'var(--mut)' }}>{curPage * LEAD_PAGE + 1}–{Math.min(filtered.length, (curPage + 1) * LEAD_PAGE)} of {filtered.length}</span>
              <button type="button" className="btn gh ldsMiniBtn" disabled={curPage >= pages - 1} onClick={() => setPage((p) => Math.min(pages - 1, p + 1))}>Next</button>
              <button type="button" className="btn gh ldsMiniBtn" disabled={curPage >= pages - 1} onClick={() => setPage(pages - 1)}>Last</button>
            </div>
          )}
        </div>
      </div>

      {openLead && (
        <LeadDrawer
          key={openLead.id}
          lead={openLead}
          isAdmin={isAdmin}
          canWork={canWork(openLead)}
          userName={userName}
          saving={updateLead.isPending || proposeChange.isPending}
          onClose={() => setOpenLeadId(null)}
          onSave={handleSave}
          onDecide={decideRequest}
          onDelete={isAdmin ? () => {
            if (window.confirm(`Delete the lead ${openLead.name}? This can't be undone from the app.`)) {
              deleteLead.mutate(openLead.id, { onSuccess: () => setOpenLeadId(null) });
            }
          } : undefined}
          onConvert={isAdmin ? () => convertLead.mutate(
            { lead: openLead, entityType: DEFAULT_ENTITY_TYPE },
            { onSuccess: ({ companyId }) => { setOpenLeadId(null); navigate(`/customers/${companyId}`); } },
          ) : undefined}
          converting={convertLead.isPending}
          onOpenCustomer={openCustomerFor(openLead)}
        />
      )}
    </>
  );
};

export default Leads;
