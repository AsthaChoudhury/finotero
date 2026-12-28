/** Lays HTML blocks out on A4 pages inside a frame, and turns those pages into a PDF. */

const PAGE_W = 794;
const PAGE_H = 1123;

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s: string | number | null | undefined): string => String(s ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c]);

/** Hides PAN, Aadhaar and account numbers someone typed into free text. */
export const maskIds = (s: string): string => s
  .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, '[PAN]')
  .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[ID]')
  .replace(/\b\d{9,18}\b/g, '[number]');
/** Typed text, safe to put on a page. */
export const typed = (s: string | null | undefined) => esc(maskIds(s ?? ''));
export const typedLines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean).map(typed);

/** Identity documents are not named on either PDF. */
export const isIdentityDoc = (name: string) => /aadha+r|\bpan\b|passport|voter|driving|cheque|\bkyc\b/i.test(name);

export const longDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};
export const pdfName = (...parts: (string | false | null | undefined)[]) =>
  `${['Finotero', ...parts].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()}.pdf`;

export interface PageDoc {
  /** Top of the first page, and the slim one of the pages after it. */
  head: string; head2: string; foot: string;
  /** A block that does not fit moves to the next page. One with [data-rows] can also break between its rows. */
  blocks: string[];
  internal?: boolean;
}

export const section = (title: string, body: string) => (body ? `<div class="sec"><div class="h">${esc(title)}</div>${body}</div>` : '');
/** The cells are HTML. The first column and those named in `left` are aligned left. A row of one cell is a heading. */
export const table = (heads: string[], rows: string[][], left: number[] = [], strong: number[] = []) => {
  const cls = (i: number) => (left.includes(i) ? ' class="l"' : '');
  return `<table><thead><tr>${heads.map((h, i) => `<th${cls(i)}>${h}</th>`).join('')}</tr></thead><tbody data-rows>${
    rows.map((r, n) => (r.length === 1 && heads.length > 1 ? `<tr class="g"><td colspan="${heads.length}">${r[0]}</td></tr>` : `<tr${strong.includes(n) ? ' class="b"' : ''}>${r.map((c, i) => `<td${cls(i)}>${c}</td>`).join('')}</tr>`)).join('')}</tbody></table>`;
};
export const bullets = (items: string[]) => (items.length ? `<ul data-rows>${items.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');

// Only fonts that come with the computer: a web font the app has loaded is missing in the frame, so text would be
// measured in one font and drawn in another.
const CSS = `*{box-sizing:border-box}
body{margin:0;background:#E9ECF2;font-family:"Helvetica Neue",Helvetica,Arial,sans-serif;color:#141B2D}
.pg{position:relative;display:flex;flex-direction:column;width:${PAGE_W}px;height:${PAGE_H}px;margin:0 auto 18px;overflow:hidden;background:#fff}
.bd{flex:1;min-height:0;display:flex;flex-direction:column;gap:16px;padding:22px 40px 12px;overflow:hidden}.bd>*{flex:none}
.hd{padding:22px 40px;background:#0B1F4D;color:#fff}
.hd .r{display:flex;justify-content:space-between;align-items:flex-start;font-size:10px;font-weight:600;letter-spacing:2px}.hd .rt{text-align:right;line-height:1.7;color:#C7D2FE}
.hd h1{margin:18px 0 6px;font-family:Georgia,"Times New Roman",serif;font-size:27px;line-height:1.2;overflow-wrap:anywhere}.hd .sub{font-size:12px;color:#C7D2FE}
.tl{display:grid;gap:10px;margin-top:18px}.tl>div{min-width:0;padding:10px 12px;border-radius:10px;background:#F1F5FF;color:#0B1F4D;overflow-wrap:anywhere}
.tl b{font-family:Georgia,"Times New Roman",serif;font-size:22px}.tl b.t{font-size:16px}.tl small{margin-left:4px;font-size:11px;font-weight:700}.tl span{display:block;margin-top:3px;font-size:10.5px;line-height:1.35;color:#3B4A6B}
.hd2{display:flex;justify-content:space-between;gap:20px;padding:14px 40px;background:#0B1F4D;color:#fff;font-size:10px;font-weight:600;letter-spacing:2px}.hd2 span:last-child{font-size:11px;font-weight:500;letter-spacing:0;color:#C7D2FE}
.fac{padding:12px 16px;border-radius:10px;background:#0B1F4D;color:#fff;overflow-wrap:anywhere}.fac .k{font-size:9.5px;font-weight:600;letter-spacing:2px;color:#C7D2FE}.fac .v{margin-top:4px;font-size:15px;font-weight:700}.fac .s{margin-top:4px;font-size:10.5px;color:#C7D2FE}
.sec .h{display:flex;align-items:center;gap:10px;margin-bottom:8px;font-size:9.5px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#1E40AF}.sec .h:after{content:"";flex:1;height:1px;background:#C7D2FE}
.kv,.dc{display:grid;grid-template-columns:1fr 1fr;column-gap:28px}.kv>div{display:grid;grid-template-columns:96px 1fr;gap:10px;padding:7px 0;border-bottom:1px solid #E5E8EF;font-size:11.5px;overflow-wrap:anywhere}.kv span{color:#5A6478}.kv b{font-weight:600}
.dc>div{padding:6px 0;border-bottom:1px solid #E5E8EF;font-size:11px}
.ch{display:grid;grid-template-columns:110px 1fr;gap:10px;padding:5px 0;font-size:11px}.ch>span{padding-top:3px;color:#5A6478}.ch div{display:flex;flex-wrap:wrap;gap:6px}.ch i{padding:3px 10px;border-radius:12px;background:#EEF2FF;color:#1E3A8A;font-size:10.5px;font-style:normal;overflow-wrap:anywhere}
.hl>div{display:grid;grid-template-columns:22px 1fr;margin-bottom:7px;font-size:11.5px;line-height:1.5;overflow-wrap:anywhere}.hl b{color:#1E40AF}
table{width:100%;border-collapse:collapse;font-size:11px}th{padding:6px 8px;border-bottom:1.5px solid #141B2D;font-size:9.5px;font-weight:600;text-align:right;vertical-align:bottom;color:#5A6478}th small{display:block;font-weight:400}
td{padding:7px 8px;border-bottom:1px solid #E5E8EF;text-align:right;vertical-align:top;overflow-wrap:anywhere}th:first-child,td:first-child,th.l,td.l{text-align:left}tr.b td{font-weight:700}
.tn-bad{color:#B42318}.tn-warn{color:#8A5A00}.tn-ok{color:#0F6B4A}td .tn-bad,td .tn-warn,td .tn-ok{font-weight:600}
tr.g td{padding-top:9px;background:#F5F6FA;font-size:9.5px;font-weight:700;color:#5A6478}
.sec .tl{margin-top:0}.sec .tl b{font-size:17px}
.sec .tl b span{display:inline;margin:0;font-size:inherit;color:inherit}.sec .tl b .tn-bad{color:#B42318}.sec .tl b .tn-warn{color:#8A5A00}.sec .tl b .tn-ok{color:#0F6B4A}
.two{display:grid;grid-template-columns:1fr 1fr;gap:24px}
.nt{margin-top:6px;font-size:9.5px;line-height:1.5;color:#6B7487}
.cs p{margin:0 0 4px;font-size:11.5px;line-height:1.5;overflow-wrap:anywhere}
ul{margin:2px 0;padding-left:18px;font-size:11.5px;line-height:1.5}li{margin:3px 0;overflow-wrap:anywhere}
.ft{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-top:auto;padding:14px 40px;background:#0B1F4D;color:#C7D2FE;font-size:10px;line-height:1.6}.ft b{color:#fff;font-size:10.5px;letter-spacing:2px}.ft .rr{text-align:right}
.int .hd,.int .hd2,.int .ft{background:#3A2A0A}.int .hd .rt,.int .hd .sub,.int .hd2 span:last-child,.int .ft{color:#F5DEB3}.int .sec .h{color:#8A5A00}.int .sec .h:after{background:#F0DDB5}.int .tl>div{background:#FFF7E8;color:#3A2A0A}.int .tl span{color:#6B5836}`;

/** The empty document for the preview frame. */
export const FRAME_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${CSS}</style></head><body></body></html>`;

const make = (doc: Document, html: string) => {
  const t = doc.createElement('template');
  t.innerHTML = html;
  return t.content.firstElementChild as HTMLElement;
};

/** Fills the frame's document with pages and returns how many there are. */
export const layOut = (doc: Document, { head, head2, foot, blocks, internal }: PageDoc): number => {
  doc.body.className = internal ? 'int' : '';
  doc.body.replaceChildren();
  let body: HTMLElement;
  const newPage = () => {
    const page = make(doc, `<div class="pg">${doc.body.children.length ? head2 : head}<div class="bd"></div>${foot}</div>`);
    doc.body.append(page);
    body = page.querySelector<HTMLElement>('.bd')!;
  };
  const fits = () => body.scrollHeight <= body.clientHeight + 1;
  newPage();
  for (const html of blocks.filter(Boolean)) {
    let block = make(doc, html);
    body!.append(block);
    if (fits()) continue;
    if (body!.children.length > 1) {
      block.remove();
      newPage();
      body!.append(block);
    }
    // Taller than a page: carry the last rows over until the rest fits.
    while (!fits()) {
      const rows = block.querySelector<HTMLElement>('[data-rows]');
      if (!rows || rows.children.length < 2) break;
      const next = block.cloneNode(true) as HTMLElement;
      const nextRows = next.querySelector<HTMLElement>('[data-rows]')!;
      nextRows.replaceChildren();
      while (!fits() && rows.children.length > 1) nextRows.prepend(rows.lastElementChild!);
      const title = next.querySelector('.h');
      if (title && !title.textContent!.endsWith('continued')) title.textContent += ' · continued';
      newPage();
      body!.append(next);
      block = next;
    }
  }
  const pages = doc.querySelectorAll('.pg');
  pages.forEach((p, i) => p.querySelectorAll('.pn').forEach((n) => { n.textContent = `${i + 1} / ${pages.length}`; }));
  return pages.length;
};

/** Draws each page as an image and saves them as one PDF. */
export const savePdf = async (doc: Document, fileName: string) => {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  // html2canvas finds the baseline with an inline image in the app's page, where our base styles make images blocks.
  const fix = document.createElement('style');
  fix.textContent = 'body > div[style*="visibility: hidden"] > img { display: inline !important; }';
  document.head.append(fix);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  let first = true;
  try {
    for (const page of doc.querySelectorAll<HTMLElement>('.pg')) {
      const canvas = await html2canvas(page, { scale: 2, backgroundColor: '#ffffff', logging: false, width: PAGE_W, height: PAGE_H, windowWidth: PAGE_W });
      if (!first) pdf.addPage();
      first = false;
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
    }
  } finally {
    fix.remove();
  }
  pdf.save(fileName);
};
