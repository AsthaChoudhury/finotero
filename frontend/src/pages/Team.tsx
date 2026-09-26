import { useMemo, useState, type FC } from 'react';
import { fmtA } from '../types/pipeline';
import type { User } from '../types/team';
import type { Deal, Application } from '../types/deal';
import { IconPlus } from '../components/icons/icon';
import { mockDeals, mockApplications, mockUsers, companyNameFor, lenderNameFor } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

interface AgentStats { custN: number; liveN: number; pipeVal: number; overdue: number; disb: number }

// Assignment lives on Deal now, not Company (confirmed grain — a company
// with two concurrent deals can have each one owned by a different agent).
// "Customers" below means distinct companies among an agent's deals.
// TODO: replace with real shared data (`GET /api/v1/users`, `GET /api/v1/deals`,
// `GET /api/applications`) once the backend exists. Empty for now — the
// current user starts as the one seeded admin, matching a fresh workspace.
const CURRENT_USER_ID = 'u_owner';

export const Team: FC = () => {
  const [users, setUsers] = useState<User[]>(mockUsers);
  const [deals] = useState<Deal[]>(mockDeals);
  const [apps] = useState<Application[]>(mockApplications);
  const [teamQ, setTeamQ] = useState('');
  const [teamFilt, setTeamFilt] = useState('all');
  const [newName, setNewName] = useState('');
  const [newPin, setNewPin] = useState('');
  const [newRole, setNewRole] = useState<'agent' | 'admin'>('agent');

  const agentUsers = users.filter((u) => u.role === 'agent');
  const unassignedC = deals.filter((d) => !d.assignedTo).length;
  const isSettled = (status: string) => status === 'disbursed' || ['hold', 'rejected', 'custrej'].includes(status);
  const unassignedA = apps.filter((a) => {
    const d = deals.find((x) => x.id === a.dealId);
    return d && !d.assignedTo && !isSettled(a.status);
  }).length;

  const statsFor = (uid: string): AgentStats => {
    const myDeals = deals.filter((d) => d.assignedTo === uid);
    const dealIds = new Set(myDeals.map((d) => d.id));
    const myApps = apps.filter((a) => dealIds.has(a.dealId));
    const live = myApps.filter((a) => !isSettled(a.status));
    const t0 = new Date().toISOString().slice(0, 10);
    const overdue = live.filter((a) => a.nextActionDate && a.nextActionDate <= t0).length;
    const pipeVal = live.reduce((s, a) => s + (a.loggedAmount || 0), 0);
    const disb = myApps.filter((a) => a.status === 'disbursed').length;
    return { custN: new Set(myDeals.map((d) => d.companyId)).size, liveN: live.length, pipeVal, overdue, disb };
  };

  const dealRows = useMemo(() => {
    const tq = teamQ.trim().toLowerCase();
    return deals
      .map((d) => ({ d, live: apps.filter((a) => a.dealId === d.id && !isSettled(a.status)) }))
      .filter(({ d, live }) => {
        if (teamFilt === 'unassigned' && d.assignedTo) return false;
        if (teamFilt === 'active' && !live.length) return false;
        if (teamFilt.startsWith('u_') && teamFilt !== 'u_owner' && d.assignedTo !== teamFilt) return false;
        if (tq && !`${companyNameFor(d.companyId)} ${d.referrer || ''} ${d.productId || ''}`.toLowerCase().includes(tq)) return false;
        return true;
      })
      .sort((a, b) => (a.d.assignedTo || '￿').localeCompare(b.d.assignedTo || '￿') || companyNameFor(a.d.companyId).localeCompare(companyNameFor(b.d.companyId)));
  }, [deals, apps, teamQ, teamFilt]);

  const addAgent = () => {
    if (!newName.trim()) return;
    setUsers((prev) => [...prev, {
      id: crypto.randomUUID(), name: newName.trim(), username: newName.trim().toLowerCase().replace(/\s+/g, '.'),
      role: newRole, pinHash: newPin ? 'set' : null, mustChange: true,
    }]);
    setNewName(''); setNewPin(''); setNewRole('agent');
  };

  const lendCell = (live: Application[]) => {
    const ns = live.map((a) => lenderNameFor(a.lenderId));
    if (!ns.length) return '—';
    const head = ns.slice(0, 3).join(', ');
    return ns.length > 3 ? `${head} +${ns.length - 3}` : head;
  };

  return (
    <>
      <div className="top"><div><h1>Team</h1><div className="subT">Who holds what</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div></div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* ===== per-agent book cards ===== */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            {agentUsers.map((u) => {
              const s = statsFor(u.id);
              return (
                <div key={u.id} className="panel" style={{ padding: 14, flex: 1, minWidth: 200, cursor: 'pointer' }} title="Open this book">
                  <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    {u.name}<span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--acc)' }}>View book ›</span>
                  </div>
                  <div className="kpis" style={{ gap: 8 }}>
                    {[['Customers', s.custN], ['Live files', s.liveN], ['Pipeline', fmtA(s.pipeVal)], ['Overdue', s.overdue]].map(([l, v], i) => (
                      <div className="kpi" key={i} style={{ padding: 8 }}>
                        <div className="lbl" style={{ fontSize: 9 }}>{l}</div>
                        <div className="v mono" style={{ fontSize: 16, color: l === 'Overdue' && s.overdue ? 'var(--red)' : undefined }}>{v}</div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            <div className="panel" style={{ padding: 14, flex: 1, minWidth: 200 }}>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 8 }}>Unassigned</div>
              <div className="kpis" style={{ gap: 8 }}>
                <div className="kpi" style={{ padding: 8 }}><div className="lbl" style={{ fontSize: 9 }}>Deals</div><div className="v mono" style={{ fontSize: 16 }}>{unassignedC}</div></div>
                <div className="kpi" style={{ padding: 8 }}><div className="lbl" style={{ fontSize: 9 }}>Files</div><div className="v mono" style={{ fontSize: 16 }}>{unassignedA}</div></div>
              </div>
            </div>
          </div>

          {/* ===== agents table ===== */}
          <div className="panel" style={{ padding: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 10 }}>Agents</div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ textAlign: 'left', fontSize: 11, color: 'var(--dim)' }}>
                  <th style={{ padding: '6px 10px' }}>Name</th><th style={{ padding: '6px 10px' }}>Role</th>
                  <th style={{ padding: '6px 10px' }}>Username</th><th style={{ padding: '6px 10px' }}>Password</th>
                  <th style={{ padding: '6px 10px' }} />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderTop: '1px solid var(--line)' }}>
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      {u.role === 'agent' ? <button className="lnk" style={{ fontWeight: 600 }}>{u.name}</button> : <span style={{ fontWeight: 600 }}>{u.name}</span>}
                    </td>
                    <td style={{ padding: '8px 10px', fontSize: 12 }}>
                      {u.id === CURRENT_USER_ID
                        ? <span style={{ color: 'var(--dim)' }}>{u.role === 'admin' ? 'Admin' : 'Agent'}</span>
                        : (
                          <select
                            style={{ fontSize: 12 }} value={u.role}
                            onChange={(e) => setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, role: e.target.value as 'agent' | 'admin' } : x)))}
                          >
                            <option value="agent">Agent</option><option value="admin">Admin</option>
                          </select>
                        )}
                    </td>
                    <td className="mono" style={{ padding: '8px 10px', color: 'var(--mut)', fontSize: 12 }}>{u.username}</td>
                    <td style={{ padding: '8px 10px', color: 'var(--dim)', fontSize: 12 }}>
                      {!u.pinHash ? 'Not set yet' : u.mustChange ? 'Temporary' : 'Set'}
                      {u.id !== CURRENT_USER_ID && <> · <button className="lnk" style={{ fontSize: 11 }}>{u.pinHash ? 'reset' : 'set'}</button></>}
                    </td>
                    <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                      {u.role === 'agent' && (
                        <>
                          <button className="btn" style={{ fontSize: 11 }}>View book</button>{' '}
                          <button className="btn gh" style={{ fontSize: 11 }} onClick={() => setUsers((prev) => prev.filter((x) => x.id !== u.id))}>Remove</button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <input placeholder="Agent name" style={{ flex: 1, fontSize: 12 }} value={newName} onChange={(e) => setNewName(e.target.value)} />
              <input type="password" autoComplete="new-password" placeholder="Temporary password" style={{ width: 160, fontSize: 12 }} value={newPin} onChange={(e) => setNewPin(e.target.value)} />
              <select style={{ fontSize: 12 }} value={newRole} onChange={(e) => setNewRole(e.target.value as 'agent' | 'admin')}>
                <option value="agent">Agent</option><option value="admin">Admin</option>
              </select>
              <button className="btn pri" onClick={addAgent}><IconPlus />Add agent</button>
            </div>
          </div>

          {/* ===== assign work ===== */}
          <div className="panel" style={{ padding: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Assign work</div>
            <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 10 }}>
              One owner per deal. Whoever holds it has every right on that requirement — lender files, documents, forwarding, drafts and escalation.
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 10, flexWrap: 'wrap' }}>
              <input placeholder="Find a customer" style={{ fontSize: 12, padding: '4px 8px', minWidth: 170 }} value={teamQ} onChange={(e) => setTeamQ(e.target.value)} />
              {([['all', `All (${deals.length})`], ['unassigned', `Unassigned (${unassignedC})`], ['active', 'With live files'],
              ...agentUsers.map((u) => [u.id, u.name] as [string, string])] as [string, string][]).map(([k, l]) => (
                <button key={k} className={`btn${teamFilt === k ? ' pri' : ' gh'}`} style={{ fontSize: 11 }} onClick={() => setTeamFilt(k)}>{l}</button>
              ))}
              <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--dim)' }}>{dealRows.length} shown</span>
            </div>
            {dealRows.length ? (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', fontSize: 11, color: 'var(--dim)' }}>
                      <th style={{ padding: '6px 10px' }}>Customer</th><th style={{ padding: '6px 10px' }}>Assigned to</th>
                      <th style={{ padding: '6px 10px' }}>Product</th><th style={{ padding: '6px 10px' }}>Live files</th>
                      <th style={{ padding: '6px 10px' }}>Lenders</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dealRows.map(({ d, live }) => (
                      <tr key={d.id} style={{ borderTop: '1px solid var(--line)' }}>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}><button className="lnk">{companyNameFor(d.companyId)}</button></td>
                        <td style={{ padding: '8px 10px', whiteSpace: 'nowrap' }}>
                          <select style={{ fontSize: 12, padding: '3px 6px' }} value={d.assignedTo || ''} onChange={() => { }}>
                            <option value="">Unassigned</option>
                            {agentUsers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                          </select>
                        </td>
                        <td style={{ padding: '8px 10px', fontSize: 12, color: 'var(--mut)', whiteSpace: 'nowrap' }}>{d.productId || '—'}</td>
                        <td className="mono" style={{ padding: '8px 10px', fontSize: 12 }}>{live.length}</td>
                        <td style={{ padding: '8px 10px', fontSize: 11, color: 'var(--dim)', maxWidth: 280, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{lendCell(live)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div style={{ padding: 18, fontSize: 12, color: 'var(--mut)' }}>No customers match that.</div>}
          </div>
        </div>
      </div>
    </>
  );
};

export default Team;
