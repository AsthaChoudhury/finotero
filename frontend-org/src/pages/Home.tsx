// import { useState, type FC, type ReactNode } from 'react';
// import { HeroCard } from '../components/shared/HeroCard';
// import { Panel } from '../components/shared/Panel';
// import { PipelineRow, type PipelineStep } from '../components/shared/PipelineRow';
// import { ListItem } from '../components/shared/ListItem';
// import { FilterChips } from '../components/shared/FilterChips';
// import { fmtA, fmtD, PHASES } from '../types/pipeline';
// import { IconSpark, IconCheck, IconDrive, IconWhatsapp, IconMail } from '../components/icons/icon';
// import { CommonActions } from '../components/shared/CommonActions';

// // TODO: replace with `GET /api/home-summary` (or equivalent) once the
// // Spring Boot endpoint exists. Real-zero state, not fabricated numbers —
// // matches what a brand-new workspace with no data would actually show.
// interface WaitingItem {
//     appId: string; customerId: string; customerName: string; lender: string; status: string;
//     outcomeDate: string | null; ageDays: number | null; value: number;
// }
// interface NeedsItem {
//     appId: string; customerId: string; customerName: string; lender: string; status: string;
//     nextAction: string; kind: 'due' | 'quiet'; daysUntilOrQuiet: number;
// }
// interface ClosingItem { appId: string; customerId: string; customerName: string; lender: string; status: string; value: number }
// interface RenewalItem { customerId: string; customerName: string; lender: string; renewalStatus: string; daysUntil: number }
// interface ScheduleItem { id: string; date: string; time: string; title: string; note: string; daysUntil: number }

// interface KpiMonth { loginsM: number; loginsLM: number; sancM: number; sancLM: number; disbLM: number; winRate: number; wonCount: number; lostCount: number; medianTatDays: number | null }
// interface Source { key: 'drive' | 'wa' | 'mail'; label: string; connected: boolean; detail: string }

// interface HomeSummary {
//     waitingVal: number; waitingCount: number; oldestDays: number;
//     likelyVal: number; likelyCount: number; disbPendCount: number;
//     disbMTD: number; disbFY: number; liveCount: number; pipeVal: number;
//     stuckCount: number; dueCount: number;
//     freshCustomers: { id: string; name: string; product: string; amt: number | null; lenderCount: number; daysAgo: number }[];
//     waiting: WaitingItem[];
//     needs: NeedsItem[];
//     closing: ClosingItem[];
//     renewals: RenewalItem[];
//     schedule: ScheduleItem[];
//     customerCount: number; openDeals: number; docPendingCount: number; overdueFollowups: number; missingContactCount: number;
//     kpi: KpiMonth;
//     sources: Source[];
// }

// const emptySummary: HomeSummary = {
//     waitingVal: 0, waitingCount: 0, oldestDays: 0,
//     likelyVal: 0, likelyCount: 0, disbPendCount: 0,
//     disbMTD: 0, disbFY: 0, liveCount: 0, pipeVal: 0,
//     stuckCount: 0, dueCount: 0,
//     freshCustomers: [],
//     waiting: [], needs: [], closing: [], renewals: [], schedule: [],
//     customerCount: 0, openDeals: 0, docPendingCount: 0, overdueFollowups: 0, missingContactCount: 0,
//     kpi: { loginsM: 0, loginsLM: 0, sancM: 0, sancLM: 0, disbLM: 0, winRate: 0, wonCount: 0, lostCount: 0, medianTatDays: null },
//     sources: [
//         { key: 'drive', label: 'Google Drive', connected: false, detail: "Read each customer's folder automatically" },
//         { key: 'wa', label: 'WhatsApp', connected: false, detail: 'Not connected yet' },
//         { key: 'mail', label: 'Email', connected: false, detail: 'Not connected yet' },
//     ],
// };

// // NEXT_STEPS ported from the HTML — which action buttons a PipelineRow
// // offers, per pipeline stage.
// const NEXT_STEPS: Record<string, { label: string; to: string }[]> = {
//     meeting: [{ label: 'Mandate signed', to: 'mandate' }, { label: 'Not interested', to: 'custrej' }],
//     mandate: [{ label: 'Mandate signed', to: 'docs' }, { label: 'Not interested', to: 'custrej' }],
//     docs: [{ label: 'Docs complete', to: 'login' }, { label: 'Park', to: 'hold' }],
//     login: [{ label: 'Awaiting feedback', to: 'feedback' }, { label: 'Rejected', to: 'rejected' }],
//     feedback: [{ label: 'Queries raised', to: 'queries' }, { label: 'Sanctioned', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
//     queries: [{ label: 'Queries answered', to: 'feedback' }, { label: 'PD call set', to: 'pd' }, { label: 'Rejected', to: 'rejected' }],
//     pd: [{ label: 'PD done', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
//     legal: [{ label: 'Vetting done', to: 'sanction' }, { label: 'Park', to: 'hold' }],
//     sanction: [{ label: 'Term sheet in', to: 'ts' }, { label: 'Rejected', to: 'rejected' }, { label: 'Park', to: 'hold' }],
//     ts: [{ label: 'TS accepted', to: 'disbpend' }, { label: 'Customer dropped', to: 'custrej' }],
//     disbpend: [{ label: 'Money received', to: 'disbursed' }, { label: 'Park', to: 'hold' }],
// };

// const stepsFor = (status: string): PipelineStep[] =>
//     (NEXT_STEPS[status] || []).map((s) => ({
//         label: s.label,
//         variant: s.to === 'disbursed' ? 'go' : ['rejected', 'custrej'].includes(s.to) ? 'no' : 'default',
//     }));

// // Matches delta() in vHome() — % change vs last month, or "new" if last
// // month was zero.
// const delta = (a: number, b: number, lastMonthShort: string) => {
//     if (b === 0) return a ? { text: 'new', color: 'var(--teal)' } : { text: '—', color: undefined };
//     const p = Math.round(((a - b) / b) * 100);
//     return { text: `${p >= 0 ? '+' : ''}${p}% vs ${lastMonthShort}`, color: p >= 0 ? 'var(--teal)' : 'var(--red)' };
// };

// export const Home: FC = () => {
//     const [d] = useState<HomeSummary>(emptySummary);
//     const [tipsOn, setTipsOn] = useState(true);
//     const [stageFilter, setStageFilter] = useState('');
//     const month = new Date().toLocaleString('en', { month: 'long' });
//     const needsStageCounts: Record<string, number> = {}; // TODO: live per-stage counts from backend

//     return (
//         <>

//             <div className="top">
//                 <div>
//                     <h1>Overview</h1>
//                     <div className="subT">Where your book stands today</div>
//                 </div>
//                 <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>

//                     <CommonActions />
//                 </div>
//             </div>

//             <div className="body">
//                 <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
//                     {/* ===== hero KPI band ===== */}
//                     <div className="heroBand">
//                         <HeroCard
//                             lead
//                             label="Sanctioned · not yet disbursed"
//                             value={fmtA(d.waitingVal)}
//                             valueColor="var(--gold)"
//                             valueSize="big"
//                             sub={`${d.waitingCount} file${d.waitingCount === 1 ? '' : 's'} overdue${d.oldestDays ? ` · oldest ${d.oldestDays} days` : ''}`}
//                             foot={d.waitingCount ? undefined : 'Every sanctioned file has been disbursed.'}
//                         />
//                         <HeroCard
//                             label="Closest to closing"
//                             value={fmtA(d.likelyVal)}
//                             valueColor="#9C8420"
//                             sub={`${d.likelyCount} at sanction or term sheet`}
//                             foot={`${d.disbPendCount} more awaiting disbursement`}
//                         />
//                         <HeroCard
//                             label={`Disbursed · ${month}`}
//                             value={fmtA(d.disbMTD)}
//                             valueColor="var(--gold)"
//                             sub={`${fmtA(d.disbFY)} so far this FY`}
//                             foot={`${d.liveCount} files live · ${fmtA(d.pipeVal)} in play`}
//                         />
//                         <HeroCard
//                             label="Gone quiet"
//                             value={d.stuckCount}
//                             valueColor={d.stuckCount ? 'var(--red)' : 'var(--teal)'}
//                             sub="no movement in 7+ days"
//                             foot={d.dueCount ? `${d.dueCount} follow-up${d.dueCount === 1 ? '' : 's'} due` : 'no follow-ups due'}
//                         />
//                     </div>

//                     {/* ===== new this week ===== */}
//                     {d.freshCustomers.length > 0 && (
//                         <div className="panel newPanel">
//                             <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
//                                 <span className="newBadge"><IconSpark />New this week</span>
//                                 {d.freshCustomers.length} customer{d.freshCustomers.length === 1 ? '' : 's'} added in the last 7 days
//                                 <span className="mono" style={{ marginLeft: 'auto', letterSpacing: 0, textTransform: 'none', fontSize: 12, color: 'var(--mut)' }}>
//                                     {fmtA(d.freshCustomers.reduce((s, c) => s + (c.amt || 0), 0))} of requirement
//                                 </span>
//                             </h3>
//                             <div style={{ display: 'flex', gap: 9, overflowX: 'auto', padding: '0 15px 14px' }}>
//                                 {d.freshCustomers.slice(0, 8).map((c) => (
//                                     <button key={c.id} className="newCard">
//                                         <div style={{ fontWeight: 600, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
//                                         <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 3 }}>{c.product || '—'} · {fmtA(c.amt)}</div>
//                                         <div style={{ fontSize: 11, color: c.lenderCount ? 'var(--mut)' : 'var(--red)', marginTop: 5 }}>
//                                             {c.lenderCount ? `${c.lenderCount} lender${c.lenderCount === 1 ? '' : 's'} logged` : 'no lender yet'}
//                                         </div>
//                                         <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>
//                                             added {c.daysAgo === 0 ? 'today' : `${c.daysAgo}d ago`}
//                                         </div>
//                                     </button>
//                                 ))}
//                             </div>
//                         </div>
//                     )}

//                     {/* ===== tip bar ===== */}
//                     {tipsOn && (
//                         <div className="tipBar">
//                             <IconSpark />
//                             <div style={{ flex: 1 }}>
//                                 Press <b className="mono">⌘K</b> to jump anywhere, <b className="mono">⌘J</b> for the assistant,
//                                 and drag cards between columns on Deals to move a stage.
//                             </div>
//                             <button className="btn gh" style={{ fontSize: 11 }} onClick={() => setTipsOn(false)}>Got it</button>
//                         </div>
//                     )}

//                     {/* ===== waiting on money ===== */}
//                     <Panel
//                         title={`Sanctioned but not disbursed — from ${month} or earlier, or sitting 21+ days`}
//                         headerExtra={<span className="mono" style={{ color: 'var(--gold)', letterSpacing: 0, fontSize: 12, textTransform: 'none' }}>{fmtA(d.waitingVal)}</span>}
//                     >
//                         {d.waiting.length ? d.waiting.map((w) => (
//                             <PipelineRow
//                                 key={w.appId}
//                                 customerName={w.customerName}
//                                 lenderName={w.lender}
//                                 status={w.status}
//                                 subLine={w.outcomeDate ? `sanctioned ${fmtD(w.outcomeDate)}` : 'no date on file'}
//                                 steps={stepsFor(w.status)}
//                                 rightBadge={
//                                     <span className="hage mono" style={{ color: w.ageDays == null ? 'var(--dim)' : w.ageDays > 60 ? 'var(--red)' : w.ageDays > 30 ? 'var(--amber)' : 'var(--mut)' }}>
//                                         {w.ageDays == null ? 'no date' : `${w.ageDays}d`}
//                                     </span>
//                                 }
//                                 rightValue={fmtA(w.value)}
//                             />
//                         )) : <div className="empty">No sanctioned file is overdue.</div>}
//                     </Panel>

//                     <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 13, alignItems: 'start' }}>
//                         {/* ===== needs you today ===== */}
//                         <Panel
//                             title={<>Follow-ups due and stalled files
//                                 <span style={{ fontWeight: 400, color: 'var(--dim)', fontSize: 12 }}>
//                                     {d.needs.length > 5 ? `top 5 of ${d.needs.length}` : `${d.needs.length} open`}
//                                 </span>
//                             </>}
//                             headerExtra={<FilterChips counts={needsStageCounts} active={stageFilter} compact onChange={setStageFilter} />}
//                         >
//                             {d.needs.length ? d.needs.map((n) => (
//                                 <PipelineRow
//                                     key={n.appId}
//                                     customerName={n.customerName}
//                                     lenderName={n.lender}
//                                     status={n.status}
//                                     subLine={n.kind === 'due' && n.nextAction ? n.nextAction : undefined}
//                                     steps={stepsFor(n.status)}
//                                     rightBadge={
//                                         <span className="mono" style={{ fontSize: 11, color: n.kind === 'due' ? (n.daysUntilOrQuiet < 0 ? 'var(--red)' : n.daysUntilOrQuiet === 0 ? 'var(--gold)' : 'var(--mut)') : 'var(--red)' }}>
//                                             {n.kind === 'due'
//                                                 ? (n.daysUntilOrQuiet < 0 ? `${-n.daysUntilOrQuiet}d late` : n.daysUntilOrQuiet === 0 ? 'today' : `in ${n.daysUntilOrQuiet}d`)
//                                                 : `${n.daysUntilOrQuiet}d quiet`}
//                                         </span>
//                                     }
//                                 />
//                             )) : <div className="empty">No follow-ups due and nothing stalled.</div>}
//                         </Panel>

//                         {/* ===== right rail ===== */}
//                         <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
//                             <Panel title="Closest to closing">
//                                 {d.closing.length ? d.closing.slice(0, 4).map((c) => (
//                                     <ListItem
//                                         key={c.appId}
//                                         leading={<span className="dotc" style={{ background: '#9C8420' }} />}
//                                         title={<div className="pairLine"><span className="hname">{c.customerName}</span><span className="pairX">×</span><span className="hname lend">{c.lender}</span></div>}
//                                         sub={c.status}
//                                         trailing={<span className="mono" style={{ fontWeight: 500, color: '#9C8420' }}>{fmtA(c.value)}</span>}
//                                     />
//                                 )) : <div className="empty">Nothing at sanction or term sheet yet.</div>}
//                             </Panel>

//                             <Panel title="Renewals inside 90 days">
//                                 {d.renewals.length ? d.renewals.slice(0, 4).map((r) => (
//                                     <ListItem
//                                         key={r.customerId}
//                                         title={r.customerName}
//                                         sub={`${r.lender || 'no lender on file'} · ${r.renewalStatus || 'Due'}`}
//                                         trailing={<span className="mono" style={{ fontSize: 11, color: r.daysUntil < 0 ? 'var(--red)' : r.daysUntil <= 30 ? 'var(--gold)' : 'var(--mut)' }}>{r.daysUntil < 0 ? `${-r.daysUntil}d over` : `${r.daysUntil}d`}</span>}
//                                     />
//                                 )) : <div className="empty">No renewal dates set. Add one on any customer to start tracking trail income.</div>}
//                             </Panel>

//                             <Panel
//                                 title="Your schedule"
//                                 headerExtra={<button className="btn gh" style={{ fontSize: 11, fontWeight: 400, color: 'var(--gold)' }}><IconSpark />Schedule something</button>}
//                             >
//                                 {d.schedule.length ? d.schedule.slice(0, 4).map((m) => (
//                                     <ListItem
//                                         key={m.id}
//                                         leading={<span className="mono" style={{ width: 64, flex: '0 0 64px', fontSize: 11, color: 'var(--mut)' }}>{fmtD(m.date)}<br /><span style={{ color: 'var(--dim)' }}>{m.time}</span></span>}
//                                         title={m.title}
//                                         sub={m.note.slice(0, 64)}
//                                         trailing={<span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{m.daysUntil === 0 ? 'today' : m.daysUntil === 1 ? 'tomorrow' : `in ${m.daysUntil}d`}</span>}
//                                     />
//                                 )) : <div className="empty" style={{ padding: 16 }}>Nothing scheduled. Type an instruction in the assistant — "meet Acme Corp tomorrow 4pm".</div>}
//                             </Panel>
//                         </div>
//                     </div>

//                     {/* ===== monthly KPI strip ===== */}
//                     <div className="kpis">
//                         {(() => {
//                             const lastMonthShort = new Date(new Date().setMonth(new Date().getMonth() - 1)).toLocaleString('en', { month: 'short' });
//                             const dLogin = delta(d.kpi.loginsM, d.kpi.loginsLM, lastMonthShort);
//                             const dSanc = delta(d.kpi.sancM, d.kpi.sancLM, lastMonthShort);
//                             const dDisb = delta(d.disbMTD, d.kpi.disbLM, lastMonthShort);
//                             const items: { l: string; v: string | number; s: ReactNode; c?: string }[] = [
//                                 { l: `Logins · ${month.slice(0, 3)}`, v: d.kpi.loginsM, s: <span style={{ color: dLogin.color }}>{dLogin.text}</span> },
//                                 { l: `Sanctions · ${month.slice(0, 3)}`, v: d.kpi.sancM, s: <span style={{ color: dSanc.color }}>{dSanc.text}</span>, c: '#9C8420' },
//                                 { l: `Disbursed · ${month.slice(0, 3)}`, v: fmtA(d.disbMTD), s: <span style={{ color: dDisb.color }}>{dDisb.text}</span>, c: 'var(--gold)' },
//                                 { l: 'Win rate', v: `${d.kpi.winRate}%`, s: `${d.kpi.wonCount} won · ${d.kpi.lostCount} lost` },
//                                 { l: 'Median TAT', v: d.kpi.medianTatDays != null ? `${d.kpi.medianTatDays}d` : '—', s: 'login to outcome', c: d.kpi.medianTatDays != null && d.kpi.medianTatDays > 30 ? 'var(--red)' : undefined },
//                             ];
//                             return items.map((it, i) => (
//                                 <div className="kpi" key={i}>
//                                     <div className="lbl">{it.l}</div>
//                                     <div className="v mono" style={it.c ? { color: it.c } : undefined}>{it.v}</div>
//                                     <div className="s">{it.s}</div>
//                                 </div>
//                             ));
//                         })()}
//                     </div>

//                     {/* ===== book at a glance ===== */}
//                     <Panel title="Your book at a glance">
//                         <div style={{ padding: '0 18px 16px', display: 'flex', flexWrap: 'wrap', gap: 11 }}>
//                             {[
//                                 ['Customers in book', d.customerCount, `${d.openDeals} with a live file`],
//                                 ['Live files', d.liveCount, `${fmtA(d.pipeVal)} Cr in play`],
//                                 ['Disbursed this month', `${fmtA(d.disbMTD)} Cr`, `${fmtA(d.disbFY)} Cr this FY`],
//                                 ['Documents pending', d.docPendingCount, `customer${d.docPendingCount === 1 ? '' : 's'} still owe something`],
//                                 ['Follow-ups overdue', d.overdueFollowups, d.overdueFollowups ? 'needs a nudge today' : 'all caught up'],
//                                 ['Missing contact info', d.missingContactCount, d.missingContactCount ? 'no phone or email on file' : 'every customer reachable'],
//                             ].map(([l, v, s], i) => (
//                                 <div key={i} style={{ flex: 1, minWidth: 170, border: '1px solid var(--line)', borderRadius: 12, padding: '13px 15px', background: '#fff' }}>
//                                     <div className="lbl">{l}</div>
//                                     <div className="mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-.6px', marginTop: 6 }}>{v}</div>
//                                     <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>{s}</div>
//                                 </div>
//                             ))}
//                         </div>
//                     </Panel>

//                     {/* ===== quiet footer: phase strip + connected sources ===== */}
//                     <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 13, alignItems: 'start' }}>
//                         <Panel title={`Live pipeline by phase · ${d.liveCount} files · ${fmtA(d.pipeVal)}`}>
//                             <div style={{ padding: '2px 17px 15px' }}>
//                                 <div className="pstrip">
//                                     {PHASES.map((p, i) => {
//                                         const v = 0; // TODO: sum of live application values per phase, from backend
//                                         return v ? <div key={i} style={{ flex: v, background: p.c }} title={`${p.name} — ${fmtA(v)}`} /> : null;
//                                     })}
//                                 </div>
//                                 <div className="plegend">
//                                     {PHASES.map((p, i) => (
//                                         <div className="pleg" key={i}>
//                                             <i style={{ background: p.c }} />
//                                             <div><div>{p.name}</div><div className="pv mono">0 files · {fmtA(0)}</div></div>
//                                         </div>
//                                     ))}
//                                 </div>
//                             </div>
//                         </Panel>

//                         <Panel title="Connected sources">
//                             <div style={{ padding: '0 12px 12px' }}>
//                                 <div className="intbar">
//                                     {d.sources.map((s) => (
//                                         <div className="intcard" key={s.key}>
//                                             <span style={{ color: s.connected ? 'var(--teal)' : 'var(--dim)' }}>
//                                                 {s.key === 'drive' ? <IconDrive /> : s.key === 'wa' ? <IconWhatsapp /> : <IconMail />}
//                                             </span>
//                                             <div style={{ flex: 1 }}>
//                                                 <div style={{ fontWeight: 500 }}>{s.label}</div>
//                                                 <div style={{ fontSize: 11, color: 'var(--dim)' }}>{s.detail}</div>
//                                             </div>
//                                             {s.connected ? (
//                                                 <>
//                                                     <span className="stpill" style={{ color: 'var(--teal)', background: '#0E8A801A', marginRight: 7 }}><IconCheck />Connected</span>
//                                                     <button className="btn"><IconSpark />Resync</button>
//                                                 </>
//                                             ) : (
//                                                 <button className="btn pri">Connect</button>
//                                             )}
//                                         </div>
//                                     ))}
//                                 </div>
//                             </div>
//                         </Panel>
//                     </div>
//                 </div>
//                 <CommonActions />
//             </div>

//         </>
//     );
// };

// export default Home;

import { useState, type FC, type ReactNode } from 'react';
import { HeroCard } from '../components/shared/HeroCard';
import { Panel } from '../components/shared/Panel';
import { PipelineRow, type PipelineStep } from '../components/shared/PipelineRow';
import { ListItem } from '../components/shared/ListItem';
import { FilterChips } from '../components/shared/FilterChips';
import { fmtA, fmtD, PHASES } from '../types/pipeline';
import { IconSpark } from '../components/icons/icon';
import { SourcesBar, defaultSources, type Source } from '../components/shared/Sourcesbar';

// TODO: replace with `GET /api/home-summary` (or equivalent) once the
// Spring Boot endpoint exists. Real-zero state, not fabricated numbers —
// matches what a brand-new workspace with no data would actually show.
interface WaitingItem {
    appId: string; customerId: string; customerName: string; lender: string; status: string;
    outcomeDate: string | null; ageDays: number | null; value: number;
}
interface NeedsItem {
    appId: string; customerId: string; customerName: string; lender: string; status: string;
    nextAction: string; kind: 'due' | 'quiet'; daysUntilOrQuiet: number;
}
interface ClosingItem { appId: string; customerId: string; customerName: string; lender: string; status: string; value: number }
interface RenewalItem { customerId: string; customerName: string; lender: string; renewalStatus: string; daysUntil: number }
interface ScheduleItem { id: string; date: string; time: string; title: string; note: string; daysUntil: number }

interface KpiMonth { loginsM: number; loginsLM: number; sancM: number; sancLM: number; disbLM: number; winRate: number; wonCount: number; lostCount: number; medianTatDays: number | null }

interface HomeSummary {
    waitingVal: number; waitingCount: number; oldestDays: number;
    likelyVal: number; likelyCount: number; disbPendCount: number;
    disbMTD: number; disbFY: number; liveCount: number; pipeVal: number;
    stuckCount: number; dueCount: number;
    freshCustomers: { id: string; name: string; product: string; amt: number | null; lenderCount: number; daysAgo: number }[];
    waiting: WaitingItem[];
    needs: NeedsItem[];
    closing: ClosingItem[];
    renewals: RenewalItem[];
    schedule: ScheduleItem[];
    customerCount: number; openDeals: number; docPendingCount: number; overdueFollowups: number; missingContactCount: number;
    kpi: KpiMonth;
    sources: Source[];
}

const emptySummary: HomeSummary = {
    waitingVal: 0, waitingCount: 0, oldestDays: 0,
    likelyVal: 0, likelyCount: 0, disbPendCount: 0,
    disbMTD: 0, disbFY: 0, liveCount: 0, pipeVal: 0,
    stuckCount: 0, dueCount: 0,
    freshCustomers: [],
    waiting: [], needs: [], closing: [], renewals: [], schedule: [],
    customerCount: 0, openDeals: 0, docPendingCount: 0, overdueFollowups: 0, missingContactCount: 0,
    kpi: { loginsM: 0, loginsLM: 0, sancM: 0, sancLM: 0, disbLM: 0, winRate: 0, wonCount: 0, lostCount: 0, medianTatDays: null },
    sources: defaultSources,
};

// NEXT_STEPS ported from the HTML — which action buttons a PipelineRow
// offers, per pipeline stage.
const NEXT_STEPS: Record<string, { label: string; to: string }[]> = {
    meeting: [{ label: 'Mandate signed', to: 'mandate' }, { label: 'Not interested', to: 'custrej' }],
    mandate: [{ label: 'Mandate signed', to: 'docs' }, { label: 'Not interested', to: 'custrej' }],
    docs: [{ label: 'Docs complete', to: 'login' }, { label: 'Park', to: 'hold' }],
    login: [{ label: 'Awaiting feedback', to: 'feedback' }, { label: 'Rejected', to: 'rejected' }],
    feedback: [{ label: 'Queries raised', to: 'queries' }, { label: 'Sanctioned', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
    queries: [{ label: 'Queries answered', to: 'feedback' }, { label: 'PD call set', to: 'pd' }, { label: 'Rejected', to: 'rejected' }],
    pd: [{ label: 'PD done', to: 'sanction' }, { label: 'Rejected', to: 'rejected' }],
    legal: [{ label: 'Vetting done', to: 'sanction' }, { label: 'Park', to: 'hold' }],
    sanction: [{ label: 'Term sheet in', to: 'ts' }, { label: 'Rejected', to: 'rejected' }, { label: 'Park', to: 'hold' }],
    ts: [{ label: 'TS accepted', to: 'disbpend' }, { label: 'Customer dropped', to: 'custrej' }],
    disbpend: [{ label: 'Money received', to: 'disbursed' }, { label: 'Park', to: 'hold' }],
};

const stepsFor = (status: string): PipelineStep[] =>
    (NEXT_STEPS[status] || []).map((s) => ({
        label: s.label,
        variant: s.to === 'disbursed' ? 'go' : ['rejected', 'custrej'].includes(s.to) ? 'no' : 'default',
    }));

// Matches delta() in vHome() — % change vs last month, or "new" if last
// month was zero.
const delta = (a: number, b: number, lastMonthShort: string) => {
    if (b === 0) return a ? { text: 'new', color: 'var(--teal)' } : { text: '—', color: undefined };
    const p = Math.round(((a - b) / b) * 100);
    return { text: `${p >= 0 ? '+' : ''}${p}% vs ${lastMonthShort}`, color: p >= 0 ? 'var(--teal)' : 'var(--red)' };
};

export const Home: FC = () => {
    const [d] = useState<HomeSummary>(emptySummary);
    const [tipsOn, setTipsOn] = useState(true);
    const [stageFilter, setStageFilter] = useState('');
    const month = new Date().toLocaleString('en', { month: 'long' });
    const needsStageCounts: Record<string, number> = {}; // TODO: live per-stage counts from backend

    return (
        <>
            <div className="top">
                <div>
                    <h1>Overview</h1>
                    <div className="subT">Where your book stands today</div>
                </div>
            </div>

            <div className="body">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
                    {/* ===== hero KPI band ===== */}
                    <div className="heroBand">
                        <HeroCard
                            lead
                            label="Sanctioned · not yet disbursed"
                            value={fmtA(d.waitingVal)}
                            valueColor="var(--gold)"
                            valueSize="big"
                            sub={`${d.waitingCount} file${d.waitingCount === 1 ? '' : 's'} overdue${d.oldestDays ? ` · oldest ${d.oldestDays} days` : ''}`}
                            foot={d.waitingCount ? undefined : 'Every sanctioned file has been disbursed.'}
                        />
                        <HeroCard
                            label="Closest to closing"
                            value={fmtA(d.likelyVal)}
                            valueColor="#9C8420"
                            sub={`${d.likelyCount} at sanction or term sheet`}
                            foot={`${d.disbPendCount} more awaiting disbursement`}
                        />
                        <HeroCard
                            label={`Disbursed · ${month}`}
                            value={fmtA(d.disbMTD)}
                            valueColor="var(--gold)"
                            sub={`${fmtA(d.disbFY)} so far this FY`}
                            foot={`${d.liveCount} files live · ${fmtA(d.pipeVal)} in play`}
                        />
                        <HeroCard
                            label="Gone quiet"
                            value={d.stuckCount}
                            valueColor={d.stuckCount ? 'var(--red)' : 'var(--teal)'}
                            sub="no movement in 7+ days"
                            foot={d.dueCount ? `${d.dueCount} follow-up${d.dueCount === 1 ? '' : 's'} due` : 'no follow-ups due'}
                        />
                    </div>

                    {/* ===== new this week ===== */}
                    {d.freshCustomers.length > 0 && (
                        <div className="panel newPanel">
                            <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                                <span className="newBadge"><IconSpark />New this week</span>
                                {d.freshCustomers.length} customer{d.freshCustomers.length === 1 ? '' : 's'} added in the last 7 days
                                <span className="mono" style={{ marginLeft: 'auto', letterSpacing: 0, textTransform: 'none', fontSize: 12, color: 'var(--mut)' }}>
                                    {fmtA(d.freshCustomers.reduce((s, c) => s + (c.amt || 0), 0))} of requirement
                                </span>
                            </h3>
                            <div style={{ display: 'flex', gap: 9, overflowX: 'auto', padding: '0 15px 14px' }}>
                                {d.freshCustomers.slice(0, 8).map((c) => (
                                    <button key={c.id} className="newCard">
                                        <div style={{ fontWeight: 600, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</div>
                                        <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 3 }}>{c.product || '—'} · {fmtA(c.amt)}</div>
                                        <div style={{ fontSize: 11, color: c.lenderCount ? 'var(--mut)' : 'var(--red)', marginTop: 5 }}>
                                            {c.lenderCount ? `${c.lenderCount} lender${c.lenderCount === 1 ? '' : 's'} logged` : 'no lender yet'}
                                        </div>
                                        <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>
                                            added {c.daysAgo === 0 ? 'today' : `${c.daysAgo}d ago`}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ===== tip bar ===== */}
                    {tipsOn && (
                        <div className="tipBar">
                            <IconSpark />
                            <div style={{ flex: 1 }}>
                                Press <b className="mono">⌘K</b> to jump anywhere, <b className="mono">⌘J</b> for the assistant,
                                and drag cards between columns on Deals to move a stage.
                            </div>
                            <button className="btn gh" style={{ fontSize: 11 }} onClick={() => setTipsOn(false)}>Got it</button>
                        </div>
                    )}

                    {/* ===== waiting on money ===== */}
                    <Panel
                        title={`Sanctioned but not disbursed — from ${month} or earlier, or sitting 21+ days`}
                        headerExtra={<span className="mono" style={{ color: 'var(--gold)', letterSpacing: 0, fontSize: 12, textTransform: 'none' }}>{fmtA(d.waitingVal)}</span>}
                    >
                        {d.waiting.length ? d.waiting.map((w) => (
                            <PipelineRow
                                key={w.appId}
                                customerName={w.customerName}
                                lenderName={w.lender}
                                status={w.status}
                                subLine={w.outcomeDate ? `sanctioned ${fmtD(w.outcomeDate)}` : 'no date on file'}
                                steps={stepsFor(w.status)}
                                rightBadge={
                                    <span className="hage mono" style={{ color: w.ageDays == null ? 'var(--dim)' : w.ageDays > 60 ? 'var(--red)' : w.ageDays > 30 ? 'var(--amber)' : 'var(--mut)' }}>
                                        {w.ageDays == null ? 'no date' : `${w.ageDays}d`}
                                    </span>
                                }
                                rightValue={fmtA(w.value)}
                            />
                        )) : <div className="empty">No sanctioned file is overdue.</div>}
                    </Panel>

                    <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1.25fr 1fr', gap: 13, alignItems: 'start' }}>
                        {/* ===== needs you today ===== */}
                        <Panel
                            title={<>Follow-ups due and stalled files
                                <span style={{ fontWeight: 400, color: 'var(--dim)', fontSize: 12 }}>
                                    {d.needs.length > 5 ? `top 5 of ${d.needs.length}` : `${d.needs.length} open`}
                                </span>
                            </>}
                            headerExtra={<FilterChips counts={needsStageCounts} active={stageFilter} compact onChange={setStageFilter} />}
                        >
                            {d.needs.length ? d.needs.map((n) => (
                                <PipelineRow
                                    key={n.appId}
                                    customerName={n.customerName}
                                    lenderName={n.lender}
                                    status={n.status}
                                    subLine={n.kind === 'due' && n.nextAction ? n.nextAction : undefined}
                                    steps={stepsFor(n.status)}
                                    rightBadge={
                                        <span className="mono" style={{ fontSize: 11, color: n.kind === 'due' ? (n.daysUntilOrQuiet < 0 ? 'var(--red)' : n.daysUntilOrQuiet === 0 ? 'var(--gold)' : 'var(--mut)') : 'var(--red)' }}>
                                            {n.kind === 'due'
                                                ? (n.daysUntilOrQuiet < 0 ? `${-n.daysUntilOrQuiet}d late` : n.daysUntilOrQuiet === 0 ? 'today' : `in ${n.daysUntilOrQuiet}d`)
                                                : `${n.daysUntilOrQuiet}d quiet`}
                                        </span>
                                    }
                                />
                            )) : <div className="empty">No follow-ups due and nothing stalled.</div>}
                        </Panel>

                        {/* ===== right rail ===== */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
                            <Panel title="Closest to closing">
                                {d.closing.length ? d.closing.slice(0, 4).map((c) => (
                                    <ListItem
                                        key={c.appId}
                                        leading={<span className="dotc" style={{ background: '#9C8420' }} />}
                                        title={<div className="pairLine"><span className="hname">{c.customerName}</span><span className="pairX">×</span><span className="hname lend">{c.lender}</span></div>}
                                        sub={c.status}
                                        trailing={<span className="mono" style={{ fontWeight: 500, color: '#9C8420' }}>{fmtA(c.value)}</span>}
                                    />
                                )) : <div className="empty">Nothing at sanction or term sheet yet.</div>}
                            </Panel>

                            <Panel title="Renewals inside 90 days">
                                {d.renewals.length ? d.renewals.slice(0, 4).map((r) => (
                                    <ListItem
                                        key={r.customerId}
                                        title={r.customerName}
                                        sub={`${r.lender || 'no lender on file'} · ${r.renewalStatus || 'Due'}`}
                                        trailing={<span className="mono" style={{ fontSize: 11, color: r.daysUntil < 0 ? 'var(--red)' : r.daysUntil <= 30 ? 'var(--gold)' : 'var(--mut)' }}>{r.daysUntil < 0 ? `${-r.daysUntil}d over` : `${r.daysUntil}d`}</span>}
                                    />
                                )) : <div className="empty">No renewal dates set. Add one on any customer to start tracking trail income.</div>}
                            </Panel>

                            <Panel
                                title="Your schedule"
                                headerExtra={<button className="btn gh" style={{ fontSize: 11, fontWeight: 400, color: 'var(--gold)' }}><IconSpark />Schedule something</button>}
                            >
                                {d.schedule.length ? d.schedule.slice(0, 4).map((m) => (
                                    <ListItem
                                        key={m.id}
                                        leading={<span className="mono" style={{ width: 64, flex: '0 0 64px', fontSize: 11, color: 'var(--mut)' }}>{fmtD(m.date)}<br /><span style={{ color: 'var(--dim)' }}>{m.time}</span></span>}
                                        title={m.title}
                                        sub={m.note.slice(0, 64)}
                                        trailing={<span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{m.daysUntil === 0 ? 'today' : m.daysUntil === 1 ? 'tomorrow' : `in ${m.daysUntil}d`}</span>}
                                    />
                                )) : <div className="empty" style={{ padding: 16 }}>Nothing scheduled. Type an instruction in the assistant — "meet Acme Corp tomorrow 4pm".</div>}
                            </Panel>
                        </div>
                    </div>

                    {/* ===== monthly KPI strip ===== */}
                    <div className="kpis">
                        {(() => {
                            const lastMonthShort = new Date(new Date().setMonth(new Date().getMonth() - 1)).toLocaleString('en', { month: 'short' });
                            const dLogin = delta(d.kpi.loginsM, d.kpi.loginsLM, lastMonthShort);
                            const dSanc = delta(d.kpi.sancM, d.kpi.sancLM, lastMonthShort);
                            const dDisb = delta(d.disbMTD, d.kpi.disbLM, lastMonthShort);
                            const items: { l: string; v: string | number; s: ReactNode; c?: string }[] = [
                                { l: `Logins · ${month.slice(0, 3)}`, v: d.kpi.loginsM, s: <span style={{ color: dLogin.color }}>{dLogin.text}</span> },
                                { l: `Sanctions · ${month.slice(0, 3)}`, v: d.kpi.sancM, s: <span style={{ color: dSanc.color }}>{dSanc.text}</span>, c: '#9C8420' },
                                { l: `Disbursed · ${month.slice(0, 3)}`, v: fmtA(d.disbMTD), s: <span style={{ color: dDisb.color }}>{dDisb.text}</span>, c: 'var(--gold)' },
                                { l: 'Win rate', v: `${d.kpi.winRate}%`, s: `${d.kpi.wonCount} won · ${d.kpi.lostCount} lost` },
                                { l: 'Median TAT', v: d.kpi.medianTatDays != null ? `${d.kpi.medianTatDays}d` : '—', s: 'login to outcome', c: d.kpi.medianTatDays != null && d.kpi.medianTatDays > 30 ? 'var(--red)' : undefined },
                            ];
                            return items.map((it, i) => (
                                <div className="kpi" key={i}>
                                    <div className="lbl">{it.l}</div>
                                    <div className="v mono" style={it.c ? { color: it.c } : undefined}>{it.v}</div>
                                    <div className="s">{it.s}</div>
                                </div>
                            ));
                        })()}
                    </div>

                    {/* ===== book at a glance ===== */}
                    <Panel title="Your book at a glance">
                        <div style={{ padding: '0 18px 16px', display: 'flex', flexWrap: 'wrap', gap: 11 }}>
                            {[
                                ['Customers in book', d.customerCount, `${d.openDeals} with a live file`],
                                ['Live files', d.liveCount, `${fmtA(d.pipeVal)} Cr in play`],
                                ['Disbursed this month', `${fmtA(d.disbMTD)} Cr`, `${fmtA(d.disbFY)} Cr this FY`],
                                ['Documents pending', d.docPendingCount, `customer${d.docPendingCount === 1 ? '' : 's'} still owe something`],
                                ['Follow-ups overdue', d.overdueFollowups, d.overdueFollowups ? 'needs a nudge today' : 'all caught up'],
                                ['Missing contact info', d.missingContactCount, d.missingContactCount ? 'no phone or email on file' : 'every customer reachable'],
                            ].map(([l, v, s], i) => (
                                <div key={i} style={{ flex: 1, minWidth: 170, border: '1px solid var(--line)', borderRadius: 12, padding: '13px 15px', background: '#fff' }}>
                                    <div className="lbl">{l}</div>
                                    <div className="mono" style={{ fontSize: 20, fontWeight: 600, letterSpacing: '-.6px', marginTop: 6 }}>{v}</div>
                                    <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 4 }}>{s}</div>
                                </div>
                            ))}
                        </div>
                    </Panel>

                    {/* ===== quiet footer: phase strip + connected sources ===== */}
                    <div className="grid2" style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 13, alignItems: 'start' }}>
                        <Panel title={`Live pipeline by phase · ${d.liveCount} files · ${fmtA(d.pipeVal)}`}>
                            <div style={{ padding: '2px 17px 15px' }}>
                                <div className="pstrip">
                                    {PHASES.map((p, i) => {
                                        const v = 0; // TODO: sum of live application values per phase, from backend
                                        return v ? <div key={i} style={{ flex: v, background: p.c }} title={`${p.name} — ${fmtA(v)}`} /> : null;
                                    })}
                                </div>
                                <div className="plegend">
                                    {PHASES.map((p, i) => (
                                        <div className="pleg" key={i}>
                                            <i style={{ background: p.c }} />
                                            <div><div>{p.name}</div><div className="pv mono">0 files · {fmtA(0)}</div></div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </Panel>

                        <Panel title="Connected sources">
                            <div style={{ padding: '0 12px 12px' }}>
                                <SourcesBar sources={d.sources} />
                            </div>
                        </Panel>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Home;