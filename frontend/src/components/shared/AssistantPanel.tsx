import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtD } from '../../types/pipeline';
import {
  suggestFor, icsFor, gcalLink,
  type Meeting, type Suggestion,
} from '../../lib/assistantParsing';
import { parseInstruction, runIntent } from '../../lib/assistantIntents';
import { IconX, IconRefresh, IconDownload } from '../icons/icon';
import type { Company } from '../../types/company';
import type { Deal, Application, Disbursement } from '../../types/deal';
import type { Lender } from '../../types/lender';
import type { DocRecord } from '../../types/documents';
import type { EntityHit } from '../../lib/fuzzySearch';

interface LogEntry { html: string; me: boolean }

interface AssistantPanelProps {
  open: boolean;
  onClose: () => void;
  companies: Company[];
  deals: Deal[];
  applications: Application[];
  lenders: Lender[];
  disbursements: Disbursement[];
  meetings: Meeting[];
  docsByCompany: Record<string, Record<string, DocRecord>>;
  onAddMeeting: (m: Meeting, who: EntityHit) => void;
  onDeleteMeeting: (id: string) => void;
  onEditMeeting: (id: string) => void;
}

const todayISO = () => new Date().toISOString().slice(0, 10);

// Matches assistHtml()/assistRun()/parseInstruction()/execIntent() — the
// chat-style panel now runs the real instruction parser for everything,
// not just scheduling. Genuinely actionable intents (status/pending/ask
// answers, navigation, export) run for real; anything needing a write to
// shared state that doesn't exist yet (stage, cadence, snooze, note,
// mandate, log, newcust, message) gets an honest answer plus a link to
// where it can be done by hand today — see runIntent() in
// lib/assistantIntents.ts.
export const AssistantPanel: FC<AssistantPanelProps> = ({
  open, onClose, companies, deals, applications, lenders, disbursements, meetings, docsByCompany, onAddMeeting, onDeleteMeeting, onEditMeeting,
}) => {
  const navigate = useNavigate();
  const [text, setText] = useState('');
  const [log, setLog] = useState<LogEntry[]>([]);
  const [sugI, setSugI] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => { if (open) setTimeout(() => inputRef.current?.focus(), 0); }, [open]);

  const upcoming = useMemo(
    () => meetings.filter((m) => m.date >= todayISO()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [meetings],
  );
  const suggestions = useMemo<Suggestion[]>(
    () => (open ? suggestFor(text, companies, applications, lenders) : []),
    [open, text, companies, applications, lenders],
  );

  const say = (html: string, me = false) => setLog((prev) => [...prev, { html, me }]);

  const send = () => {
    const t = text.trim();
    if (!t) return;
    say(t, true);
    setText('');

    const p = parseInstruction(t, companies, deals, applications, lenders);

    if (p.kind === 'schedule') {
      if (!p.who) { say("I couldn't tell who this is with — mention their name, e.g. \"meet Acme Corp tomorrow 4pm\"."); return; }
      if (!p.when) { say('When? Try adding a day and time, e.g. "tomorrow 4pm" or "friday 3pm".'); return; }
      const label = p.type === 'meeting' ? 'Meeting' : p.type === 'call' ? 'Call' : p.type === 'visit' ? 'Visit' : 'Follow up';
      const m: Meeting = { id: crypto.randomUUID(), kind: p.type, date: p.when.date, time: p.when.time, title: `${label} — ${p.who.label}`, note: '' };
      onAddMeeting(m, p.who);
      say(`Scheduled <b>${m.title}</b> for <b>${fmtD(m.date)}</b>${m.time ? ` at ${m.time}` : ''}.`);
      return;
    }

    if (p.kind === 'unsure') {
      say('I wasn’t sure if that’s a question or a task. Ask about a customer, e.g. <b>status of Acme Corp</b>, or schedule with <b>meet Acme Corp tomorrow 4pm</b>.');
      return;
    }

    const result = runIntent(p, companies, deals, applications, lenders, disbursements, docsByCompany);
    say(result.say);
    if (result.navigateTo && (p.kind === 'nav' || p.kind === 'view' || p.kind === 'openfile' || p.kind === 'newcust')) {
      onClose();
      navigate(result.navigateTo);
    }
  };

  const applySuggestion = (s: Suggestion) => { setText(s.value); inputRef.current?.focus(); };

  if (!open) return null;

  return (
    <>
      <div className="overlay" onClick={onClose} />
      <aside className="assist">
        <div className="assistTop">
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>Assistant</div>
            <div style={{ fontSize: 12, color: 'var(--mut)', marginTop: 2 }}>Type an instruction — meetings, calls, reminders, or just jump somewhere</div>
          </div>
          <button className="btn gh" onClick={onClose}><IconX /></button>
        </div>

        <div className="assistBody">
          {log.map((l, i) => (
            <div key={i} className={`bub ${l.me ? 'me' : 'bot'}`} dangerouslySetInnerHTML={{ __html: l.html }} />
          ))}
          {!log.length && (
            <div className="bub bot">
              I can do a few things from one line:
              <div style={{ marginTop: 8, lineHeight: 1.85, fontSize: 12 }}>
                <b>meet</b> Acme Corp tomorrow 4pm<br />
                <b>status of</b> Acme Corp<br />
                <b>documents pending for</b> Acme Corp<br />
                <b>how many</b> sanctions this month<br />
                <b>show</b> customers &nbsp;·&nbsp; <b>ICICI Acme Corp</b> opens that file<br />
                <span style={{ color: 'var(--dim)' }}>marking a file, sending updates and drafting a mandate point you to the right page for now</span>
              </div>
            </div>
          )}
          {upcoming.length > 0 && (
            <>
              <div className="lbl" style={{ margin: '14px 0 7px' }}>Upcoming</div>
              {upcoming.slice(0, 6).map((m) => (
                <div className="meetRow" key={m.id}>
                  <span className="mono meetD">{fmtD(m.date)}<br /><span style={{ color: 'var(--dim)' }}>{m.time || ''}</span></span>
                  <span style={{ flex: 1, minWidth: 0, cursor: 'pointer' }} title="Edit" onClick={() => onEditMeeting(m.id)}>
                    <div style={{ fontWeight: 600, fontSize: 12 }}>{m.title}</div>
                    {m.note && <div style={{ fontSize: 11, color: 'var(--mut)' }}>{m.note}</div>}
                  </span>
                  <a className="lnk" href={gcalLink(m)} target="_blank" rel="noopener noreferrer" title="Add to Google Calendar"><IconRefresh /></a>
                  <button
                    className="lnk" title="Download .ics" aria-label="Download .ics"
                    onClick={() => {
                      const url = URL.createObjectURL(new Blob([icsFor(m)], { type: 'text/calendar' }));
                      const el = document.createElement('a'); el.href = url; el.download = `${m.title}.ics`; el.click();
                      URL.revokeObjectURL(url);
                    }}
                  >
                    <IconDownload />
                  </button>
                  <button className="lnk" title="Remove" aria-label="Remove" onClick={() => onDeleteMeeting(m.id)}><IconX /></button>
                </div>
              ))}
            </>
          )}
        </div>

        <div className="assistFoot">
          {suggestions.length > 0 && (
            <div className="sugs">
              {suggestions.slice(0, 8).map((s, i) => (
                <button key={i} className={`sug${i === sugI ? ' on' : ''}`} onClick={() => applySuggestion(s)}>
                  {s.label}<span className="sugH">{s.hint}</span>
                </button>
              ))}
            </div>
          )}
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              ref={inputRef}
              value={text}
              placeholder="e.g. meet Acme Corp tomorrow 4pm — ↑↓ to pick a suggestion, Tab to fill it in"
              style={{ flex: 1 }}
              onChange={(e) => { setText(e.target.value); setSugI(0); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') send();
                if (e.key === 'ArrowDown' && suggestions.length) { e.preventDefault(); setSugI((p) => Math.min(suggestions.length - 1, p + 1)); }
                if (e.key === 'ArrowUp' && suggestions.length) { e.preventDefault(); setSugI((p) => Math.max(0, p - 1)); }
                if (e.key === 'Tab' && suggestions[sugI]) { e.preventDefault(); applySuggestion(suggestions[sugI]); }
              }}
            />
            <button className="btn pri" onClick={send}>Send</button>
          </div>
        </div>
      </aside>
    </>
  );
};
