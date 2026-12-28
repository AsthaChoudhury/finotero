import { BASES, fyLabel, type Financials } from './financials';
import { averageRate, openAsk } from './debt';
import { lastActivity, splitLenderFiles } from './lenderRows';
import type { DealRemark } from './notes';
import { PROSPECT_KINDS } from './companyNames';
import {
  bullets, esc, isIdentityDoc, longDate, section, table, typed, typedLines, type PageDoc,
} from './pdfPages';
import { askLine, croreText, type Ask, type Chosen, type Highlights, type PitchContact, type PitchItem } from './pitch';
import type { ApiApplication, ApiCompanyFacility, ApiCompanyNote, ApiCompanyProspect, ApiDeal } from './queries';
import { MANDATE_ST, isParked, isSettled, stg } from '../types/pipeline';

export interface PitchDocs { inHand: string[]; pending: string[] }

interface Common {
  company: string; entity: string;
  /** Empty when no type is chosen. */
  businessType: string;
  highlights: Highlights; chosen: Chosen;
  fin?: Financials; loans: ApiCompanyFacility[]; docs: PitchDocs;
  /** YYYY-MM-DD */
  today: string;
}

const NONE = '—';
const amt = (v: number | null | undefined) => (v == null ? NONE : croreText(v));
const pct = (v: number | null) => (v == null ? NONE : `${(v * 100).toFixed(1)}%`.replace('-', '−'));
const x = (v: number | null) => (v == null ? NONE : `${v.toFixed(2)}×`);
const day = (iso: string | null | undefined) =>
  (iso ? new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const some = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;

/** The last four years that are not projections. */
const recentYears = (fin: Financials | undefined) => (fin?.actual ?? []).slice(-4);
type Year = ReturnType<typeof recentYears>[number];
const yearsTable = (years: Year[], rows: [string, (y: Year) => string, boolean?][]) => {
  const known = rows.filter(([, value]) => years.some((y) => value(y) !== NONE));
  if (!known.length) return '';
  return table(
    ['₹ crore', ...years.map((y) => `${fyLabel(y.year.year)}<small>${esc(BASES[y.year.basis][1])}</small>`)],
    known.map(([label, value]) => [esc(label), ...years.map(value)]), [], known.flatMap(([, , strong], i) => (strong ? [i] : [])),
  );
};

const customSections = (h: Highlights) =>
  h.sections.map((s) => `<div class="sec cs"><div class="h">${typed(s.title)}</div><div data-rows>${typedLines(s.lines).map((l) => `<p>${l}</p>`).join('')}</div></div>`);

// ---- the lender one-pager ----

export interface OnePagerInput extends Common {
  ask: Ask; contacts: PitchContact[];
  /** The deal has a Drive folder to share. */
  hasDrive: boolean;
}

/** Highlights with a place of their own on the page, so they are not repeated under Key highlights. */
const OWN_PLACE = ['promoters', 'customers', 'concentration', 'orderbook', 'scale'];

/** For lenders. Other lenders are counted, never named. */
export const onePager = (p: OnePagerInput): PageDoc => {
  const { ask, chosen: ch, today } = p;
  const point = (key: string) => ch.points.find((i) => i.key === key);
  const name = typed(p.company);
  const typedIn = [...ch.tiles, ...ch.points].some((i) => !i.source) || p.highlights.sections.length > 0;
  const tile = (i: PitchItem) => `<div><b>${typed(i.big)}</b>${i.unit && `<small>${esc(i.unit)}</small>`}<span>${typed(some(i.label, i.sub !== i.big && i.sub))}</span></div>`;
  const head = `<div class="hd"><div class="r"><span>FINOTERO.AI</span><span class="rt">CREDIT FACILITY REQUEST · STRICTLY CONFIDENTIAL<br>${esc(longDate(today).toUpperCase())}</span></div>
<h1>${name}</h1><div class="sub">${esc(some(p.businessType, p.entity))}</div>${
  ch.tiles.length ? `<div class="tl" style="grid-template-columns:repeat(${ch.tiles.length},1fr)">${ch.tiles.map(tile).join('')}</div>` : ''}</div>`;
  const people = p.contacts.map((c) => esc(some(c.name, c.phone, c.email))).join('<br>');
  const foot = `<div class="ft"><div>Figures taken by Finotero from the company's documents${typedIn ? ' and information given by the company' : ''}.<br>Subject to the lender's own diligence. Not an offer of credit.</div><div class="rr"><b>FINOTERO.AI</b><br>${people}</div></div>`;

  const blocks: string[] = [];
  const line = askLine(ask);
  if (line || ask.security) {
    blocks.push(`<div class="fac"><div class="k">FACILITY REQUESTED</div><div class="v">${typed(line)}</div>${ask.security ? `<div class="s">Security offered: ${typed(ask.security)}</div>` : ''}</div>`);
  }
  const facts = ([
    ['Legal entity', p.company], ['Constitution', p.entity], ['Business', p.businessType], ['Promoters', point('promoters')?.sub], ['Usage', ask.purpose],
  ] as const).filter(([, v]) => v);
  blocks.push(section('Company', `<div class="kv">${facts.map(([k, v]) => `<div><span>${k}</span><b>${typed(v)}</b></div>`).join('')}</div>`));

  const points = ch.points.filter((i) => !OWN_PLACE.includes(i.key));
  blocks.push(section('Key highlights', points.length ? `<div class="hl" data-rows>${points.map((i, n) => `<div><b>${n + 1}</b><span>${typed(i.line)}</span></div>`).join('')}</div>` : ''));

  const chips = ([['customers', 'Key customers'], ['concentration', 'Concentration'], ['scale', 'Scale'], ['orderbook', 'Order book']] as const).flatMap(([key, label]) => {
    const text = point(key)?.sub;
    // A comma before a digit is part of a number.
    return text ? [`<div class="ch"><span>${label}</span><div>${text.split(/\s*[;·]\s*|,\s+(?=\D)/).filter(Boolean).map((t) => `<i>${typed(t)}</i>`).join('')}</div></div>`] : [];
  });
  blocks.push(section('Business and scale', chips.join('')));
  blocks.push(...customSections(p.highlights));

  const loans = p.loans.filter((f) => f.sanctioned != null || f.outstanding != null);
  if (loans.length) {
    const types = [...new Set(loans.map((f) => f.type?.trim() || 'Facility'))];
    let partial = false;
    const rows = types.map((type) => {
      const own = loans.filter((f) => (f.type?.trim() || 'Facility') === type);
      const total = (k: 'sanctioned' | 'outstanding') => {
        const known = own.flatMap((f) => f[k] ?? []);
        if (!known.length) return NONE;
        if (known.length < own.length) partial = true;
        return croreText(known.reduce((s, v) => s + v, 0)) + (known.length < own.length ? '*' : '');
      };
      return [typed(type), total('sanctioned'), total('outstanding'), count(new Set(own.map((f) => f.lender.trim().toLowerCase())).size, 'lender')];
    });
    blocks.push(section('Debt and banking', `${table(['₹ crore', 'Sanctioned', 'Outstanding', 'Lenders'], rows, [3])}<div class="nt">“—” is not on file; nothing is estimated.${partial ? ' * Some loans of this type have no figure on file and are not in the total.' : ''}</div>`));
  }

  const years = recentYears(p.fin);
  const accounts = yearsTable(years, [
    ['Revenue from operations', (y) => amt(y.row.revenue), true], ['Operating EBITDA', (y) => amt(y.row.opEbitda)],
    ['Operating EBITDA margin', (y) => pct(y.row.ebM)], ['Profit after tax', (y) => amt(y.row.pat), true],
    ['Net worth', (y) => amt(y.row.nw)], ['Total debt', (y) => amt(y.row.debt)],
  ]);
  if (accounts) {
    blocks.push(section('Profit and loss and balance sheet', `${accounts}<div class="nt">“—” is not on file; nothing is estimated. Operating EBITDA = profit before tax + finance cost + depreciation − other income − exceptional items; where those are not on file, EBITDA as reported less other income.</div>`));
  }

  const docs = p.docs.inHand.filter((d) => !isIdentityDoc(d));
  if (docs.length) {
    blocks.push(section(p.hasDrive ? 'Documents in the shared data room' : 'Documents available', `<div class="dc" data-rows>${docs.map((d) => `<div>${typed(d)}</div>`).join('')}</div><div class="nt">${p.hasDrive ? 'Shared through the Drive link in the covering email; further documents on request.' : 'Shared on request.'}</div>`));
  }
  const sources = [
    accounts && `yearly figures (${years.map((y) => `${fyLabel(y.year.year)} ${BASES[y.year.basis][0].toLowerCase()}`).join(', ')})`,
    loans.length > 0 && 'the debt schedule', typedIn && 'information given by the company to Finotero',
  ].filter(Boolean);
  if (sources.length) blocks.push(section('Sources', `<div class="nt">All figures are from: ${esc(sources.join('; '))}. Prepared ${esc(longDate(today))}.</div>`));

  return { head, head2: `<div class="hd2"><span>FINOTERO.AI</span><span>${name} · <span class="pn"></span></span></div>`, foot, blocks };
};

// ---- the internal note ----

export interface InternalNoteInput extends Common {
  former: string; author: string; owner: string;
  deals: ApiDeal[]; applications: ApiApplication[]; dealLabel: (a: ApiApplication) => string | undefined;
  notes: ApiCompanyNote[]; remarks: DealRemark[]; prospects: ApiCompanyProspect[];
}

/** Everything on the customer, for Finotero only. Here lenders are named. */
export const internalNote = (p: InternalNoteInput): PageDoc => {
  const { applications: apps, chosen: ch, deals, today } = p;
  const name = typed(p.company);
  const live = apps.filter((a) => !isSettled(a.status));
  const ask = openAsk(deals, apps);
  const signed = deals.filter((d) => d.mandateStatus === 'signed').length;
  const mandate = !deals.length ? NONE : deals.length > 1 ? `${signed} of ${deals.length} signed`
    : (MANDATE_ST.find((m) => m.id === deals[0].mandateStatus) ?? MANDATE_ST[0]).s;
  const tile = (value: string, unit: string, note: string, text = false) => `<div><b${text ? ' class="t"' : ''}>${typed(value)}</b>${unit && `<small>${esc(unit)}</small>`}<span>${esc(note)}</span></div>`;
  const head = `<div class="hd"><div class="r"><span>FINOTERO.AI · INTERNAL</span><span class="rt">INTERNAL NOTE · NOT FOR LENDERS<br>${esc(longDate(today).toUpperCase())}<br>${esc(p.author.toUpperCase())}</span></div>
<h1>${name}</h1><div class="sub">${typed(some(p.businessType, p.entity, p.former))}</div><div class="tl" style="grid-template-columns:repeat(4,1fr)">${
  tile(ask == null ? NONE : `₹${croreText(ask)}`, ask == null ? '' : 'Cr', 'ask on open deals')}${tile(String(live.length), `of ${apps.length}`, 'live lender files')}${
  tile(mandate, '', deals.length > 1 ? 'mandates' : 'mandate', true)}${tile(p.owner || NONE, '', 'owner', true)}</div></div>`;
  const foot = `<div class="ft"><div>Internal to Finotero. Contains notes and lender names; do not send to lenders.<br>Only what is on file; nothing is estimated.</div><div class="rr"><b>FINOTERO.AI</b><br><span class="pn"></span></div></div>`;
  const blocks: string[] = [];

  const next = live.filter((a) => a.nextAction).sort((a, b) => (a.nextActionDate ?? '9999').localeCompare(b.nextActionDate ?? '9999'));
  const latest = apps.flatMap((a) => { const at = lastActivity(a); return at ? [{ a, at }] : []; }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
  blocks.push(section('Where it stands', bullets([
    ...next.slice(0, 5).map((a) => `Next: ${typed(a.nextAction)}${a.nextActionDate ? `, by ${day(a.nextActionDate)}` : ''} (${typed(a.lenderName ?? 'no lender set')})`),
    ...(latest ? [`Last activity: ${day(latest.at)}, ${typed(latest.a.lenderName ?? 'no lender set')} at ${esc(stg(latest.a.status).name)}`] : []),
  ])));
  blocks.push(section(`Notes · ${p.notes.length}`, bullets(p.notes.map((n) => `${n.pinned ? '<b>Pinned</b> · ' : ''}${day(n.createdAt)}, ${esc(n.authorName)}: ${typed(n.text)}`))));
  blocks.push(section('Deal remarks', bullets(p.remarks.map((r) => `${r.label ? `<b>${esc(r.label)}</b>: ` : ''}${typed(r.text)}`))));
  blocks.push(section(ch.mine ? 'Highlights for lenders' : 'Highlights for lenders (not chosen yet)', bullets(
    [...ch.tiles, ...ch.points].map((i) => `${typed(i.line)} <span class="nt">(${esc(i.source || 'given by us or the company')})</span>`))));
  blocks.push(...customSections(p.highlights));

  if (apps.length) {
    const { active, parked } = splitLenderFiles(apps);
    blocks.push(section(`Lenders · ${active.length} active`, table(['Lender', 'Stage', 'Asked ₹ Cr', 'Sanctioned ₹ Cr', 'Last activity', 'Next step or remark'], [...active, ...parked].map((a) => [
      typed(a.lenderName ?? 'No lender set') + (p.dealLabel(a) ? `<div class="nt">${esc(p.dealLabel(a))}</div>` : ''),
      esc(stg(a.status).short) + (isParked(a.status) ? ' (off)' : ''), amt(a.loggedAmount || null), amt(a.sanctionedAmount || null),
      day(lastActivity(a)), typed((!isParked(a.status) && a.nextAction) || a.lenderRemarks),
    ]), [1, 4, 5])));
  }

  const accounts = yearsTable(recentYears(p.fin), [
    ['Revenue', (y) => amt(y.row.revenue), true], ['Growth', (y) => pct(y.row.revG)], ['Operating EBITDA', (y) => amt(y.row.opEbitda)],
    ['Operating EBITDA margin', (y) => pct(y.row.ebM)], ['PAT', (y) => amt(y.row.pat), true], ['Net worth', (y) => amt(y.row.nw)],
    ['Total debt', (y) => amt(y.row.debt)], ['Debt / equity', (y) => x(y.row.de)], ['Interest cover', (y) => x(y.row.icr)], ['DSCR', (y) => x(y.row.dscr)],
    ['Current ratio', (y) => x(y.row.cr)], ['Debtor days', (y) => (y.row.dso == null ? NONE : String(Math.round(y.row.dso)))],
  ]);
  blocks.push(section('Financials', accounts || '<div class="nt">No yearly figures on file.</div>'));
  blocks.push(section('Needs a second look', bullets((p.fin?.checks ?? []).filter((c) => c.severity !== 'info').map((c) => `<b>${esc(c.text)}</b>${c.why && `. ${esc(c.why)}`}`))));

  if (p.loans.length) {
    const rate = averageRate(p.loans);
    blocks.push(section(`Debt schedule · ${p.loans.length}`, `${table(['Lender', 'Facility', 'Sanctioned ₹ Cr', 'Outstanding ₹ Cr', 'EMI ₹ Cr', 'Rate', 'Ends'], p.loans.map((f) => [
      typed(f.lender), typed(f.type), amt(f.sanctioned), amt(f.outstanding), amt(f.emi), f.rate == null ? NONE : `${f.rate}%`, day(f.maturityDate) || NONE,
    ]), [1])}${rate == null ? '' : `<div class="nt">Average rate ${rate.toFixed(1)}%, weighted by outstanding.</div>`}`));
  }

  const named = (list: string[]) => {
    const open = list.filter((d) => !isIdentityDoc(d));
    return [open.map(typed).join(', '), open.length < list.length && `${list.length - open.length} identity`].filter(Boolean).join(' and ');
  };
  blocks.push(section('Documents', bullets(([['In hand', p.docs.inHand], ['Pending', p.docs.pending]] as const)
    .flatMap(([label, list]) => (list.length ? [`<b>${label} (${list.length})</b>: ${named(list)}`] : [])))));
  blocks.push(section('Possible lenders, investors and buyers', bullets(p.prospects.map((q) =>
    `${typed(q.name)}${q.kind ? ` (${esc(PROSPECT_KINDS[q.kind])})` : ''}${q.note ? `: ${typed(q.note)}` : ''}`))));

  return { head, head2: `<div class="hd2"><span>FINOTERO.AI · INTERNAL</span><span>${name} · internal note</span></div>`, foot, blocks, internal: true };
};
