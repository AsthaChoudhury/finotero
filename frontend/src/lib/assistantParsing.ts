// Ported from parseWhen()/fuzzyFind()/fuzzyFindBoth()/gcalLink()/icsFor().
// Real date-phrase and entity parsing, not a stub — same regex/weekday/
// month logic as the original. 'cust' entities are Company-grained now;
// lender names are resolved via the Lender[] list since Application only
// carries lenderId.
import type { Company } from '../types/company';
import type { Deal, Application } from '../types/deal';
import type { Lender } from '../types/lender';
import { searchEntities, type EntityHit } from './fuzzySearch';

const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MON = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const d2s = (d: Date) => d.toISOString().slice(0, 10);

const lenderNamesFor = (applications: Application[], lenders: Lender[]): string[] => {
  const byId = new Map(lenders.map((l) => [l.id, l.name]));
  return [...new Set(applications.map((a) => (a.lenderId && byId.get(a.lenderId)) || 'Unassigned'))].filter((l) => l !== 'Unassigned');
};

export interface WhenResult { date: string; time: string }

export function parseWhen(txt: string): WhenResult | null {
  const t = ` ${txt.toLowerCase()} `;
  const now = new Date();
  let date: string | null = null, time: string | null = null;

  const hm = t.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/) || t.match(/\b(\d{1,2}):(\d{2})\b/);
  if (hm) {
    let hh = +hm[1];
    const mm = hm[2] ? +hm[2] : 0;
    const ap = hm[3];
    if (ap === 'pm' && hh < 12) hh += 12;
    if (ap === 'am' && hh === 12) hh = 0;
    if (!ap && hh < 8) hh += 12; // "at 4" on a work calendar means 4pm
    if (hh < 24 && mm < 60) time = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  const iso = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  const dmy = t.match(/\b(\d{1,2})[/\-.](\d{1,2})(?:[/\-.](\d{2,4}))?\b/);
  const dmon = t.match(/\b(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/);
  const inN = t.match(/\bin\s+(\d{1,2})\s*(day|days|week|weeks)\b/);

  if (iso) date = iso[0];
  else if (dmon) {
    const d = new Date(now.getFullYear(), MON.indexOf(dmon[2]), +dmon[1]);
    if (d < now && Math.round((now.getTime() - d.getTime()) / 86400000) > 2) d.setFullYear(d.getFullYear() + 1);
    date = d2s(d);
  } else if (dmy) {
    const y = dmy[3] ? (+dmy[3] < 100 ? 2000 + +dmy[3] : +dmy[3]) : now.getFullYear();
    const d = new Date(y, +dmy[2] - 1, +dmy[1]);
    if (!isNaN(d.getTime())) date = d2s(d);
  } else if (/\btoday\b|\btonight\b/.test(t)) date = d2s(now);
  else if (/\btomorrow\b|\btmrw\b/.test(t)) { const d = new Date(now); d.setDate(d.getDate() + 1); date = d2s(d); }
  else if (/\bday after\b/.test(t)) { const d = new Date(now); d.setDate(d.getDate() + 2); date = d2s(d); }
  else if (inN) { const d = new Date(now); d.setDate(d.getDate() + (+inN[1]) * (/week/.test(inN[2]) ? 7 : 1)); date = d2s(d); }
  else {
    const wd = WD.findIndex((w) => new RegExp(`\\b${w.slice(0, 3)}[a-z]*\\b`).test(t));
    if (wd >= 0) {
      const d = new Date(now);
      const nextWeek = /\bnext\b/.test(t);
      let add = (wd - d.getDay() + 7) % 7;
      if (add === 0) add = 7;
      if (nextWeek && add < 7) add += 7;
      d.setDate(d.getDate() + add);
      date = d2s(d);
    }
  }

  if (!date && !time) return null;
  if (!date) date = d2s(now);
  return { date, time: time || '10:00' };
}

// "Zenith Foods LLP" is typed as "Zenith Foods": drop the legal suffix.
const LEGAL_TAIL = /[\s,.]+(private limited|pvt\.? ?ltd\.?|pvt|limited|ltd\.?|llp|inc\.?|& co\.?|and co\.?)\s*$/i;
const coreName = (n: string) => { let s = n.trim(); for (let i = 0; i < 2; i++) s = s.replace(LEGAL_TAIL, ''); return s; };
const mentions = (t: string, name: string) => {
  const n = name.toLowerCase(), core = coreName(n);
  return (n.length > 2 && t.includes(n.slice(0, Math.min(n.length, 18)))) || (core.length > 2 && t.includes(core));
};

// Best single company/lender mentioned in the sentence — typo tolerant.
export function fuzzyFind(txt: string, companies: Company[], deals: Deal[], applications: Application[], lenders: Lender[]): EntityHit | null {
  const t = (txt || '').toLowerCase();
  let best: EntityHit | null = null;
  companies.forEach((c) => {
    const n = c.name.toLowerCase();
    if (mentions(t, c.name)) {
      const sc = 100 + n.length;
      if (!best || sc > best.score) best = { type: 'cust', id: c.id, label: c.name, score: sc };
    }
  });
  lenderNamesFor(applications, lenders).forEach((l) => {
    const n = l.toLowerCase();
    if (n.length > 2 && t.includes(n)) {
      const sc = 100 + n.length + 0.5;
      if (!best || sc > best.score) best = { type: 'lender', id: l, label: l, score: sc };
    }
  });
  if (best) return best;
  const e = searchEntities(t, companies, deals, applications, lenders, 1)[0];
  return e && e.score > 0.55 ? e : null;
}

// The best company AND the best lender mentioned, independently — lets
// "ICICI Acme Corp" resolve to both at once.
export function fuzzyFindBoth(
  txt: string, companies: Company[], applications: Application[], lenders: Lender[],
): { cust: EntityHit | null; lender: EntityHit | null } {
  const t = (txt || '').toLowerCase();
  let cust: EntityHit | null = null, lender: EntityHit | null = null;
  companies.forEach((c) => {
    const n = c.name.toLowerCase();
    if (mentions(t, c.name)) {
      const sc = 100 + n.length;
      if (!cust || sc > cust.score) cust = { type: 'cust', id: c.id, label: c.name, score: sc };
    }
  });
  lenderNamesFor(applications, lenders).forEach((l) => {
    const n = l.toLowerCase();
    if (n.length > 2 && t.includes(n)) {
      const sc = 100 + n.length;
      if (!lender || sc > lender.score) lender = { type: 'lender', id: l, label: l, score: sc };
    }
  });
  return { cust, lender };
}

export interface Meeting { id: string; kind: 'meeting' | 'call' | 'visit' | 'task'; date: string; time: string; title: string; note: string; link?: string }

export function icsFor(m: Meeting): string {
  const dt = (d: string, t: string) => `${d.replace(/-/g, '')}T${String(t || '10:00').replace(':', '')}00`;
  const [hh, mm] = String(m.time || '10:00').split(':').map(Number);
  const e = new Date(2000, 0, 1, hh, mm + 45);
  const end = `${String(e.getHours()).padStart(2, '0')}:${String(e.getMinutes()).padStart(2, '0')}`;
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Finotero//EN', 'BEGIN:VEVENT',
    `UID:${m.id}@finotero`, `DTSTAMP:${dt(d2s(new Date()), '09:00')}`,
    `DTSTART:${dt(m.date, m.time)}`, `DTEND:${dt(m.date, end)}`,
    `SUMMARY:${m.title.replace(/[,;]/g, ' ')}`, `DESCRIPTION:${(m.note || '').replace(/[,;\n]/g, ' ')}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export function gcalLink(m: Meeting): string {
  const s = `${m.date.replace(/-/g, '')}T${String(m.time || '10:00').replace(':', '')}00`;
  const [hh, mm] = String(m.time || '10:00').split(':').map(Number);
  const e = new Date(2000, 0, 1, hh, mm + 45);
  const en = `${m.date.replace(/-/g, '')}T${String(e.getHours()).padStart(2, '0')}${String(e.getMinutes()).padStart(2, '0')}00`;
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(m.title)}&dates=${s}/${en}&details=${encodeURIComponent(m.note || '')}`;
}

// suggestFor() — autocomplete chips under the assistant input: blank-state
// starters, then company/lender name completion on the last word typed,
// then contextual follow-ups (a time, a lender, a stage) depending on the
// verb at the start of the line.
export interface Suggestion { label: string; value: string; hint: string }

export function suggestFor(txt: string, companies: Company[], applications: Application[], lenders: Lender[]): Suggestion[] {
  const t = txt.trim().toLowerCase();
  const out: Suggestion[] = [];
  if (!t) {
    return [
      ['Meet ', 'Meet ', 'schedule'], ['WhatsApp ', 'WhatsApp ', 'message'],
      ['Documents pending for ', 'Documents pending for ', 'documents'],
      ['Documents available for ', 'Documents available for ', 'documents'],
      ['Status of ', 'Status of ', 'status'],
      ["Send today's updates", "Send today's updates", 'reminders'],
      ['Note on ', 'Note on ', 'record'], ['Who should I log ', 'Who should I log ', 'lender fit'],
      ['How many sanctions this month', 'How many sanctions this month', 'numbers'],
    ].map(([label, value, hint]) => ({ label, value, hint }));
  }

  const words = t.split(/\s+/);
  const last = words[words.length - 1];
  const lenderNames = lenderNamesFor(applications, lenders);

  if (last.length > 1) {
    const custStarts: string[] = [], custIncl: string[] = [];
    companies.forEach((c) => {
      const nl = c.name.toLowerCase();
      if (nl.startsWith(last)) custStarts.push(c.name); else if (nl.includes(last)) custIncl.push(c.name);
    });
    [...custStarts, ...custIncl].slice(0, 8).forEach((n) => {
      if (out.length < 10) out.push({ label: n, value: txt.slice(0, txt.length - last.length) + n + ' ', hint: 'customer' });
    });

    const lendStarts: string[] = [], lendIncl: string[] = [];
    lenderNames.forEach((l) => {
      const ll = l.toLowerCase();
      if (ll.startsWith(last)) lendStarts.push(l); else if (ll.includes(last)) lendIncl.push(l);
    });
    [...lendStarts, ...lendIncl].slice(0, 8).forEach((l) => {
      if (out.length < 12) out.push({ label: l, value: txt.slice(0, txt.length - last.length) + l + ' ', hint: 'lender' });
    });
  }

  const wantsWhen = /^(meet|call|visit|remind|follow)/.test(t);
  if (wantsWhen && !parseWhen(t) && out.length < 10) {
    ['tomorrow 11am', 'today 4pm', 'friday 3pm', 'next monday 10am'].forEach((w) => {
      if (out.length < 12) out.push({ label: `${txt.trim()} ${w}`, value: `${txt.trim()} ${w}`, hint: 'when' });
    });
  }
  if (/^(whatsapp|wa|message|msg|text|email|mail)\b/.test(t) && out.length < 10) {
    ['about documents', 'with a status update', 'to follow up'].forEach((w) => {
      if (out.length < 12 && !t.includes(w)) out.push({ label: `${txt.trim()} ${w}`, value: `${txt.trim()} ${w}`, hint: 'what to say' });
    });
  }
  if (/^(log|send to|mark|move)\b/.test(t) && out.length < 10) {
    if (/^(mark|move)/.test(t)) {
      ['sanctioned', 'rejected', 'disbursed', 'on hold'].forEach((w) => {
        if (out.length < 12 && !t.includes(w)) out.push({ label: `${txt.trim()} ${w}`, value: `${txt.trim()} ${w}`, hint: 'stage' });
      });
    } else {
      lenderNames.slice(0, 4).forEach((l) => {
        if (out.length < 12) out.push({ label: `${txt.trim()} ${l}`, value: `${txt.trim()} ${l}`, hint: 'lender' });
      });
    }
  }
  return out;
}
