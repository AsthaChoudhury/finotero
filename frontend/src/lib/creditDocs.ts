import type { BusinessType } from './businessTypes';
import { bankFinance, crossChecks, creditNote, growthRate, signals, type CreditFile, type CreditNote, type Risk } from './creditRead';
import { total } from './debt';
import { BASES, fmtValue, fyLabel, type Financials } from './financials';
import { bullets, esc, isIdentityDoc, longDate, maskIds, section, table, typed, type PageDoc } from './pdfPages';
import { croreText } from './pitch';
import { judge, norm, ratioSheet, type NormKey, type SheetRow, type Tone } from './ratioSheet';

type N = number | null;
const NONE = '—';
const num = (v: N) => (v == null ? NONE : croreText(v));
const money = (v: N) => (v == null ? NONE : `₹${croreText(v)} Cr`.replace('₹−', '−₹'));
const pct = (v: N) => (v == null ? NONE : `${(v * 100).toFixed(1)}%`.replace('-', '−'));
const x = (v: N) => (v == null ? NONE : `${v.toFixed(2)}×`.replace('-', '−'));
const whole = (v: N) => (v == null ? NONE : String(Math.round(v)).replace('-', '−'));
const signed = (v: number) => `${v >= 0 ? '+' : ''}${pct(v)}`;
const some = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' · ');
const toned = (text: string, tone: Tone | null | undefined) => (tone ? `<span class="tn-${tone}">${text}</span>` : text);

export interface DocFacts {
  company: string; entity: string; type: BusinessType;
  /** Typed under Highlights: promoters, customers and the like. */
  facts: [string, string][];
  /** YYYY-MM-DD */
  today: string; author: string;
}

// ---- the credit note ----

const NOTE_ROWS = ['revenue', 'ebM', 'pat', 'cashProfit', 'tnw', 'tol', 'de', 'dEb', 'room', 'roa', 'roe', 'cof', 'icr', 'dscr', 'cr', 'orderCover', 'ccc'];
export interface NoteTable { heads: (readonly [string, string])[]; rows: { label: string; values: string[] }[] }
/** The ratio sheet's main rows for the last three actual years. */
export const noteTable = (fin: Financials | undefined, type: BusinessType): NoteTable | null => {
  const sheet = fin && ratioSheet(fin, type);
  if (!sheet) return null;
  const shown = sheet.years.flatMap((y, i) => (y.basis === 'PROJECTED' ? [] : [i])).slice(-3);
  const drop = type.family === 'nbfc' ? ['dEb', 'cashProfit'] : [];
  const rows = NOTE_ROWS.flatMap((id) => sheet.rows.find((r) => r.id === id && !drop.includes(id)) ?? [])
    .map((r: SheetRow) => ({ label: r.label, values: shown.map((i) => (r.format === 'amt' ? num(r.cells[i].value) : fmtValue(r.cells[i].value, r.format, 'Cr'))) }))
    .filter((r) => r.values.some((v) => v !== NONE));
  return { heads: shown.map((i) => [fyLabel(sheet.years[i].year), BASES[sheet.years[i].basis][1]] as const), rows };
};

export const missingDocs = (pending: string[]) => {
  const open = pending.filter((d) => !isIdentityDoc(d)).map(maskIds);
  const hidden = pending.length - open.length;
  return hidden ? [...open, `${hidden} identity document${hidden === 1 ? '' : 's'}`] : open;
};
export const askText = ({ ask }: CreditFile) => (ask.amount ? some(`Ask ${money(ask.amount)}`, ask.products.join(', ')) : 'No open ask');
const NOTE_BASIS = [
  'Ratios use the formulas in the ratio sheet. A dash means the figure is not on file; nothing is estimated.',
  'Benchmarks are common Indian bank norms, not any one lender’s policy.',
  'The suggested structure follows from these figures and is for discussion.',
];
/** What an empty list in the note says: figures with nothing notable are not the same as no figures. */
export const nothingFound = ({ fin }: CreditFile) => (fin?.latest ? 'Nothing stands out on these figures.' : 'Nothing on file.');
const riskWord = (r: Risk) => (r.tone === 'bad' ? 'Concern' : 'Watch');

export interface NoteParts { file: CreditFile; info: DocFacts }

export const creditNoteDoc = ({ file, info }: NoteParts, note: CreditNote = creditNote(file)): PageDoc => {
  const name = typed(info.company);
  const figures = noteTable(file.fin, file.type);
  const none = '<div class="nt">Nothing on file.</div>';
  const quiet = `<div class="nt">${nothingFound(file)}</div>`;
  const missing = missingDocs(file.pendingDocs);
  const blocks = [
    section('Confidence', `<div style="font-size:11.5px;line-height:1.5"><b class="tn-${{ High: 'ok', Medium: 'warn', Low: 'bad' }[note.confidence]}">${note.confidence}</b> · ${esc(note.reasons.join(' · '))}</div>`),
    section('Business', `<div class="kv">${[['Business', info.type.id ? info.type.name : 'type not chosen yet'], ['Constitution', info.entity], ...info.facts]
      .map(([k, v]) => `<div><span>${esc(k)}</span><b>${typed(v)}</b></div>`).join('')}</div>`),
    section('Key numbers', figures ? table(['₹ crore unless marked', ...figures.heads.map(([fy, basis]) => `${fy}<small>${esc(basis)}</small>`)], figures.rows.map((r) => [esc(r.label), ...r.values])) : none),
    section('Strengths', note.strengths.length ? bullets(note.strengths.map(esc)) : quiet),
    section('Risks and red flags', note.risks.length ? bullets(note.risks.map((r) => `${toned(`<b>${riskWord(r)}</b>`, r.tone)} ${esc(r.text)} <span class="nt">(${esc(r.source)})</span>`)) : quiet),
    section('Suggested structure, for discussion', note.structure.length ? bullets(note.structure.map(esc)) : quiet),
    section(`Documents pending${file.pendingDocs.length ? ` · ${file.pendingDocs.length}` : ''}`, missing.length ? bullets(missing.map(esc)) : '<div class="nt">None on the checklist.</div>'),
    section('Assumptions', bullets(NOTE_BASIS.map(esc))),
  ];
  return {
    head: `<div class="hd"><div class="r"><span>FINOTERO.AI</span><span class="rt">CREDIT NOTE · DRAFT<br>${esc(longDate(info.today).toUpperCase())}<br>${esc(info.author.toUpperCase())}</span></div><h1>${name}</h1><div class="sub">${typed(askText(file))}</div></div>`,
    head2: `<div class="hd2"><span>FINOTERO.AI</span><span>${name} · credit note</span></div>`,
    foot: '<div class="ft"><div>Drafted from what is on file. Check it before it goes to a lender.<br>Not a credit decision or a sanction.</div><div class="rr"><b>FINOTERO.AI</b><br><span class="pn"></span></div></div>',
    blocks,
  };
};

/** The same note as plain text, for an email. */
export const creditNoteText = ({ file, info }: NoteParts, note: CreditNote = creditNote(file)): string => {
  const figures = noteTable(file.fin, file.type);
  const list = (items: string[]) => (items.length ? items : [nothingFound(file)]).map((i) => `• ${i}`);
  return maskIds([
    `CREDIT NOTE: ${info.company}`, some(info.type.id && info.type.name, info.entity, askText(file)), `Confidence: ${note.confidence} (${note.reasons.join('; ')})`, '',
    ...(info.facts.length ? ['BUSINESS', ...info.facts.map(([k, v]) => `${k}: ${v}`), ''] : []),
    'KEY NUMBERS (₹ crore unless marked)',
    ...(figures ? [['', ...figures.heads.map((h) => h.join(' '))].join('\t'), ...figures.rows.map((r) => [r.label, ...r.values].join('\t'))] : ['Nothing on file']), '',
    'STRENGTHS', ...list(note.strengths), '',
    'RISKS AND RED FLAGS', ...list(note.risks.map((r) => `${riskWord(r)}: ${r.text} (${r.source})`)), '',
    'SUGGESTED STRUCTURE, FOR DISCUSSION', ...list(note.structure), '',
    'DOCUMENTS PENDING', ...(file.pendingDocs.length ? list(missingDocs(file.pendingDocs)) : ['None on the checklist']), '',
    ...NOTE_BASIS,
  ].join('\n'));
};

// ---- the credit snapshot ----

export interface SnapshotParts {
  file: CreditFile; info: DocFacts;
  deal: { live: string[]; sanctioned: number; disbursed: number; mandate: string };
  /** YYYY-MM-DD */
  reportDate?: string;
}

const REPORT_LEVEL = (s: string): Tone | null => (/high/i.test(s) ? 'bad' : /medium|moderate/i.test(s) ? 'warn' : /low/i.test(s) ? 'ok' : null);

export const snapshotDoc = ({ file, info, deal, reportDate }: SnapshotParts): PageDoc => {
  const { fin, loans, report, type: { family } } = file;
  const name = typed(info.company);
  const latest = fin?.latest;
  const fy = latest ? fyLabel(latest.year.year) : '';
  const blocks: string[] = [];
  const small = (text: string) => `<div class="nt">${text}</div>`;
  blocks.push(`<div style="font-size:11.5px;line-height:1.5;color:#3B4A6B">${esc(latest
    ? some(`Latest actual year ${fy}, ${BASES[latest.year.basis][0].toLowerCase()}`, latest.year.source && maskIds(latest.year.source), reportDate && `credit report saved ${longDate(reportDate)}`, 'amounts in ₹ crore')
    : 'No yearly figures are on file. Key numbers, trend and bank finance are left out rather than estimated.')}</div>`);

  if (fin && latest) {
    const { row: r } = latest;
    const before = fin.actual.find((p) => p.year.year === latest.year.year - 1);
    const growth = growthRate(fin);
    const tile = (label: string, value: string, note = '', tone: Tone | null = null) => `<div><span>${esc(label)}</span><b>${toned(value, tone)}</b><span>${esc(note)}</span></div>`;
    const ratio = (label: string, key: NormKey, v: N, note: string) => tile(label, x(v), note, judge(key, v, family));
    const loss = (v: N): Tone | null => (v != null && v < 0 ? 'bad' : null);
    const tiles = [
      tile('Turnover', money(r.revenue), r.revG == null ? '' : `${signed(r.revG)} on ${fyLabel(latest.year.year - 1)}`),
      tile('Operating EBITDA', money(r.opEbitda), r.ebM == null ? '' : `${pct(r.ebM)} margin`, loss(r.opEbitda)),
      tile('PAT', money(r.pat), r.patM == null ? '' : `${pct(r.patM)} of turnover`, loss(r.pat)),
      tile('Net worth', money(r.nw), r.nw != null && before?.row.nw != null ? `${r.nw >= before.row.nw ? 'up' : 'down'} from ${money(before.row.nw)}` : '', loss(r.nw)),
      tile('Total debt', money(r.debt), some(r.debtTerm != null && `term ${num(r.debtTerm)}`, r.debtWC != null && `short-term ${num(r.debtWC)}`)),
      ratio('Debt / equity', 'de', r.de, 'borrowings ÷ net worth'), ratio('TOL / TNW', 'tol', r.tol, norm('tol', family).text),
      ...(family === 'nbfc' ? [tile('Return on assets', pct(r.roa), norm('roa', family).text, judge('roa', r.roa, family)), tile('Return on equity', pct(r.roe), norm('roe', family).text, judge('roe', r.roe, family))]
        : [ratio('Interest cover', 'icr', r.icr, norm('icr', family).text), ratio('DSCR', 'dscr', r.dscr, r.dscrHow === 'emi' ? 'approximate, from the EMIs' : norm('dscr', family).text),
          ratio('Debt ÷ EBITDA', 'dEb', r.dEb, norm('dEb', family).text), ratio('Current ratio', 'cr', r.cr, norm('cr', family).text)]),
      growth ? tile(`Growth a year, ${growth.years} yr`, pct(growth.rate), `${fyLabel(growth.from)} to ${fy}`, growth.rate < 0 ? 'warn' : null) : '',
    ].filter(Boolean);
    blocks.push(section(`Key numbers · ${fy}`, `<div class="tl" style="grid-template-columns:repeat(4,1fr)">${tiles.join('')}</div>`));

    const years = fin.actual.slice(-4);
    type Y = (typeof years)[number];
    const groups: [string, [string, (y: Y) => string][]][] = [
      ['Profit and loss', [['Turnover', (y) => num(y.row.revenue)], ['Growth', (y) => (y.row.revG == null ? NONE : signed(y.row.revG))], ['Operating EBITDA', (y) => num(y.row.opEbitda)],
        ['Operating EBITDA margin', (y) => pct(y.row.ebM)], ['Finance cost', (y) => num(y.year.figures.financeCost ?? null)], ['PAT', (y) => num(y.row.pat)]]],
      ['Balance sheet', [['Net worth', (y) => num(y.row.nw)], ['Total debt', (y) => num(y.row.debt)], ['Current assets', (y) => num(y.row.ca)], ['Current liabilities', (y) => num(y.row.cl)]]],
      ['Ratios', [['Debt / equity', (y) => x(y.row.de)], ['TOL / TNW', (y) => x(y.row.tol)], ['Interest cover', (y) => x(y.row.icr)], ['DSCR', (y) => x(y.row.dscr)], ['Debt ÷ operating EBITDA', (y) => x(y.row.dEb)], ['Current ratio', (y) => x(y.row.cr)]]],
      ['Working capital, days', [['Debtor days', (y) => whole(y.row.dso)], ['Inventory days', (y) => whole(y.row.dio)], ['Creditor days', (y) => whole(y.row.dpo)], ['Cash cycle', (y) => whole(y.row.ccc)]]],
    ];
    const heads = years.map((y) => `${fyLabel(y.year.year)}<small>${esc(BASES[y.year.basis][1])}</small>`);
    // Two blocks, so the first can share page one with the key numbers.
    for (const [title, first, part] of [['Trend', '₹ crore', groups.slice(0, 2)], ['Trend · ratios and working capital', '', groups.slice(2)]] as const) {
      const rows = part.flatMap(([name, list]) => {
        const known = list.map(([label, get]) => [esc(label), ...years.map(get)]).filter(([, ...v]) => v.some((c) => c !== NONE));
        return known.length ? [[name], ...known] : [];
      });
      if (rows.length) blocks.push(section(title, table([first, ...heads], rows)));
    }

    const bank = family === 'nbfc' || family === 'realty' ? null : bankFinance(fin);
    if (bank) {
      const over = bank.headroom != null && bank.headroom < 0;
      const lines: [string, string, boolean?][] = [
        ['Current assets', num(bank.assets)], ['Less: current liabilities other than bank borrowings', num(bank.otherLiabilities)], ['Working-capital gap', num(bank.gap)],
        ['Borrower margin, 25% of current assets', num(bank.margin)], ['Permitted bank finance, Tandon Method II', num(bank.method2), true], ['Method I, for comparison', num(bank.method1)],
        ...(bank.shortTerm == null ? [] : [['Short-term borrowings today', num(bank.shortTerm)] as [string, string]]),
        ...(bank.headroom == null ? [] : [[over ? 'Drawn above permitted finance' : 'Headroom', toned(num(Math.abs(bank.headroom)), over ? 'bad' : 'ok'), true] as [string, string, boolean]]),
        ...(r.revenue != null && r.revenue <= 100 ? [['Turnover method: 20% of turnover, for limits up to ₹5 Cr', num(0.2 * r.revenue)] as [string, string]] : []),
      ];
      blocks.push(section(`Bank finance capacity · ${fy}`, table(['₹ crore', fy], lines.map(([a, b]) => [esc(a), b]), [], lines.flatMap(([, , b], i) => (b ? [i] : [])))
        + small('Short-term borrowings can include current maturities of term loans, so headroom is indicative.')));
    }
  }

  if (report) {
    const facts = ([
      ['Score', report.score], ['Severity', report.severity, REPORT_LEVEL(report.severity ?? '')], ['Suggested limit', report.limit && `₹${report.limit} Cr`], ['External rating', report.rating?.trim()],
      ['Civil / cheque-bounce cases', report.civilNI?.length ? report.civilNI.join(' / ') : undefined],
      ['Insolvency cases', report.pending?.length ? `${report.pending[0]} (${report.pending[1]} pending)` : undefined], ['Fund diversion indicator', report.diversion && `${report.diversion}%`],
    ] as [string, string | undefined, Tone?][]).filter(([, v]) => v);
    if (facts.length) blocks.push(section('Credit report', `<div class="kv">${facts.map(([k, v, t]) => `<div><span>${esc(k)}</span><b>${toned(typed(v), t)}</b></div>`).join('')}</div>${small('As the report states them.')}`));
  }
  const checks = crossChecks(fin, loans, report);
  if (checks.length) {
    blocks.push(section('Cross-checks', table(['₹ crore', 'First source', 'Second source', 'Difference'], checks.map((c) => [
      esc(c.label), ...c.sources.map(([n, v]) => `${num(v)}<div class="nt" style="margin:0">${esc(n)}</div>`), c.gap == null || !c.tone ? 'not comparable yet' : toned(signed(c.gap), c.tone)]))
      + small([...new Set(checks.filter((c) => c.tone !== 'ok').map((c) => esc(c.note)))].join('<br>'))));
  }
  const found = fin ? signals(fin, family).filter((s) => s.tone !== 'ok') : [];
  if (found.length) blocks.push(section('What a lender will ask about', table(['', 'Finding', 'Have ready'], found.map((s) => [toned(s.tone === 'bad' ? 'Concern' : 'Watch', s.tone), esc(s.text), esc(s.ask)]), [1, 2])));

  const listed = loans.length ? some(total(loans, 'sanctioned') != null && `sanctioned ${money(total(loans, 'sanctioned'))}`, total(loans, 'outstanding') != null && `outstanding ${money(total(loans, 'outstanding'))}`,
    `${loans.length} loan${loans.length === 1 ? '' : 's'}`) : '';
  blocks.push(section('Deal status', table(['', ''], [
    ['Funding asked', file.ask.amount ? typed(some(money(file.ask.amount), file.ask.products.join(', '))) : 'no open ask'], ['Lenders working on it', deal.live.length ? typed(deal.live.join(', ')) : 'none live'],
    ['Sanctioned through Finotero', deal.sanctioned ? money(deal.sanctioned) : 'none yet'], ['Disbursed through Finotero', deal.disbursed ? money(deal.disbursed) : 'none yet'],
    ['Mandate', esc(deal.mandate)], ...(listed ? [['Existing loans in the debt schedule', listed]] : []),
  ], [1]).replace(/<thead>.*?<\/thead>/, '')));

  const limits = (key: NormKey) => { const { warn, bad, high } = norm(key, family); return `${high ? 'under' : 'above'} ${warn}× watch, ${high ? 'under' : 'above'} ${bad}× concern`; };
  blocks.push(section('Basis and definitions', bullets([
    'A dash means the figure is not on file, or the ratio means nothing, such as debt over a negative net worth. Projected years are left out of every number here.',
    'Operating EBITDA = PBT + finance cost + depreciation − other income − exceptional items; where those are not on file, printed EBITDA less other income.',
    'TOL / TNW = all outside liabilities ÷ net worth as reported; intangibles are not taken off. DSCR = (PAT + depreciation + finance cost) ÷ (finance cost + principal due).',
    ...(family === 'nbfc' ? [`Colours follow common rules of thumb for lenders: debt / equity ${limits('de')}.`]
      : [`Colours follow common bank rules of thumb for this kind of business, not any one lender’s policy: debt / equity ${limits('de')}; TOL / TNW ${limits('tol')}; interest cover ${limits('icr')}; current ratio ${limits('cr')}.`]),
    'The deal section is from our records on the date prepared.',
  ].map(esc))));

  return {
    internal: true,
    head: `<div class="hd"><div class="r"><span>FINOTERO.AI · INTERNAL</span><span class="rt">CREDIT SNAPSHOT<br>${esc(longDate(info.today).toUpperCase())}<br>${esc(info.author.toUpperCase())}</span></div><h1>${name}</h1><div class="sub">${typed(some(info.type.id && info.type.name, info.entity, askText(file)))}</div></div>`,
    head2: `<div class="hd2"><span>FINOTERO.AI · INTERNAL</span><span>${name} · credit snapshot</span></div>`,
    foot: '<div class="ft"><div>Internal working note. Figures as stated in the documents; ratios worked out from them.<br>Not a credit decision or a sanction.</div><div class="rr"><b>FINOTERO.AI</b><br><span class="pn"></span></div></div>',
    blocks,
  };
};
