import { useMemo, useState, type FC } from 'react';
import { REM_WIN, REM_KINDS, type Reminder } from '../types/reminder';
import { IconWhatsapp, IconClock } from '../components/icons/icon';
import { mockReminders } from '../data/mockData';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with a real `remList()`/`remFiltered()` equivalent, computed
// server-side (or client-side from shared data) from customers/applications/
// meetings/renewals once the backend exists. Empty for now.
export const Reminders: FC = () => {
  const [all] = useState<Reminder[]>(mockReminders);
  const [win, setWin] = useState('now');
  const [kind, setKind] = useState('');
  const [sel, setSel] = useState<Record<string, boolean>>({});
  const pushDays: number = 3; // TODO: from workspace settings (S.remPushDays)

  const days = (REM_WIN.find((w) => w[0] === win) || REM_WIN[0])[2];
  const inWin = (r: Reminder) => (r.due ? (r.late ?? 999) <= days : win === 'all');

  const inWindow = useMemo(() => all.filter(inWin), [all, win]);
  const list = useMemo(() => inWindow.filter((r) => !kind || r.kind === kind), [inWindow, kind]);
  const counts = (k: string) => inWindow.filter((r) => r.kind === k).length;

  const selectableIds = list.filter((r) => r.cid).map((r) => r.id);
  const selCount = selectableIds.filter((id) => sel[id]).length;
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => sel[id]);

  const toggleAll = (checked: boolean) => {
    setSel((prev) => {
      const next = { ...prev };
      selectableIds.forEach((id) => (next[id] = checked));
      return next;
    });
  };

  return (
    <>
      <div className="top">
        <div><h1>Reminders</h1><div className="subT">Everything due, in one queue</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
          {/* ===== one control bar: window + send actions ===== */}
          <div className="fbar" style={{ gap: 9 }}>
            <div className="tabs">
              {REM_WIN.map(([k, l]) => (
                <button key={k} className={`tab${win === k ? ' on' : ''}`} onClick={() => setWin(k)}>{l}</button>
              ))}
            </div>
            <span style={{ fontSize: 12, color: 'var(--mut)' }}>
              {list.length} waiting{kind ? ` · ${REM_KINDS[kind][0].toLowerCase()}` : ''}
              {win !== 'all' && list.length === all.length && all.length > 0 ? ' · everything is already due' : ''}
            </span>
            <button className={`btn${selCount ? ' pri' : ' gh'}`} style={{ marginLeft: 'auto' }}>
              <IconWhatsapp />Send today{selCount ? ` (${selCount})` : ''}
            </button>
            <button className="btn gh" title={`Push every selected reminder out by ${pushDays} days`}>
              <IconClock />Send after {pushDays} day{pushDays === 1 ? '' : 's'}
            </button>
          </div>

          {/* ===== selection row ===== */}
          {selectableIds.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, fontSize: 12, color: 'var(--mut)' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={allSelected} onChange={(e) => toggleAll(e.target.checked)} /> Select all in view
              </label>
              {selCount > 0 && <button className="lnk" style={{ fontSize: 11 }} onClick={() => setSel({})}>Clear selection</button>}
              <span style={{ marginLeft: 'auto' }}>Manual only — nothing is sent unless you pick it and press Send</span>
            </div>
          )}

          {/* ===== kind filter chips, only for kinds actually present ===== */}
          {inWindow.length > 0 && (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className={`fchip${kind ? '' : ' on'}`} onClick={() => setKind('')}>All</button>
              {Object.keys(REM_KINDS).filter((k) => counts(k)).map((k) => (
                <button key={k} className={`fchip${kind === k ? ' on' : ''}`} onClick={() => setKind(k)}>
                  <i style={{ background: REM_KINDS[k][1] }} />{REM_KINDS[k][0]}<b className="mono">{counts(k)}</b>
                </button>
              ))}
            </div>
          )}

          {/* ===== the list ===== */}
          <div className="panel">
            {list.length ? list.slice(0, 60).map((r) => {
              const [lab, col] = REM_KINDS[r.kind] || ['Reminder', '#6B7684'];
              return (
                <div key={r.id} className="li remRow">
                  {r.cid ? (
                    <input
                      type="checkbox" checked={!!sel[r.id]} aria-label="Select this reminder"
                      style={{ marginRight: 2, flex: '0 0 auto' }}
                      onChange={(e) => setSel((prev) => ({ ...prev, [r.id]: e.target.checked }))}
                    />
                  ) : <span style={{ width: 19, flex: '0 0 auto' }} />}
                  <button className="remKind" title="Click to view the message" style={{ color: col, background: col + '14', border: 'none', cursor: 'pointer' }}>{lab}</button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="hname">{r.title}</div>
                    <div className="hsub">{r.sub}</div>
                  </div>
                  <span className="mono" style={{ fontSize: 11, width: 78, textAlign: 'right', color: r.late == null ? 'var(--dim)' : r.late < 0 ? 'var(--red)' : r.late === 0 ? 'var(--gold)' : 'var(--mut)' }}>
                    {r.due ? (r.late! < 0 ? `${-r.late!}d late` : r.late === 0 ? `today${r.time ? ' ' + r.time : ''}` : `in ${r.late}d`) : '—'}
                  </span>
                  <span style={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                    {r.cid && r.kind === 'status' && <button className="btn gh" style={{ fontSize: 11 }}>Send</button>}
                    <button className="lnk" title="Move on 3 days" aria-label="Move on 3 days" style={{ fontSize: 11, fontWeight: 600 }}>3d</button>
                    <button className="lnk" title="Move on a week" aria-label="Move on a week" style={{ fontSize: 11, fontWeight: 600 }}>1w</button>
                  </span>
                </div>
              );
            }) : (
              <div className="empty">
                Nothing due{win === 'all' ? '' : ' in this window'}. {win === 'all' ? 'Every follow-up, update and renewal is clear.' : 'Try a longer window.'}
              </div>
            )}
          </div>

          {/* ===== how it works ===== */}
          <div style={{ fontSize: 12, color: 'var(--mut)', lineHeight: 1.7, padding: '0 2px' }}>
            <b>Manual:</b> nothing is chased on its own — tick the box on any reminder (or Select all), then choose <b>Send today</b> to
            open a draft for each customer, or <b>Send after {pushDays} days</b> to push the whole selection out instead. Only customers
            you have given a cadence show a status reminder. Change the push interval in Settings, or any single customer's cadence on their own page.
          </div>
        </div>
      </div>
    </>
  );
};

export default Reminders;
