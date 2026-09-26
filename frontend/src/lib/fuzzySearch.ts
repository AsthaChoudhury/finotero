// Ported verbatim from lev()/fzScore()/searchEntities() — a compact,
// typo-tolerant token-match scorer (0..1), not a full NLP library. Kept
// exact rather than approximated since the thresholds elsewhere (0.34,
// 0.4, 0.55) are tuned against this specific scoring curve.
//
// 'cust' entities are now Company-grained (id = companyId) — search text
// is pooled across the company and all its deals, since referrer/product/
// remarks live on Deal now, not the company itself.
import type { Company } from '../types/company';
import type { Deal, Application } from '../types/deal';
import type { Lender } from '../types/lender';

const norm = (s: string) => String(s || '').toLowerCase().trim().replace(/\s+/g, ' ');

export function lev(a: string, b: string): number {
  a = a || ''; b = b || '';
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev: number[] = [], cur: number[] = [];
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return prev[n];
}

// Score a free-text query against some text — token best-match, typo
// tolerant, 0..1.
export function fzScore(q: string, text: string): number {
  q = norm(q); text = norm(text);
  if (!q || !text) return 0;
  if (text.includes(q)) return 1;
  const qw = q.split(' ').filter((w) => w.length > 1);
  const tw = text.split(' ').filter(Boolean);
  if (!qw.length || !tw.length) return 0;
  let total = 0;
  qw.forEach((w) => {
    let best = 0;
    tw.forEach((t) => {
      let s = t === w ? 1 : t.startsWith(w) ? 0.9 : (w.length > 2 && t.includes(w)) ? 0.8 : 0;
      if (s < 0.75) {
        const ml = Math.max(w.length, t.length);
        const ls = 1 - lev(w, t) / ml;
        if (ls > 0.72) s = Math.max(s, ls * 0.86);
        else if (w.length <= 6 && t.length <= 8 && [...w].sort().join('') === [...t].sort().join('')) s = Math.max(s, 0.8);
      }
      if (s > best) best = s;
    });
    total += best;
  });
  return total / qw.length;
}

const companyText = (c: Company, deals: Deal[]) => [
  c.name, c.contactEmail, c.contactPhone,
  ...deals.flatMap((d) => [d.referrer, d.productId, d.remarks]),
].filter(Boolean).join(' ');

export interface EntityHit {
  type: 'cust' | 'lender';
  id: string; // company id, or lender name (lenders still route by name)
  label: string;
  score: number;
  n?: number; // lender: file count
}

// Ranks companies + lenders (that have at least one file) against a query.
export function searchEntities(
  q: string,
  companies: Company[],
  deals: Deal[],
  applications: Application[],
  lenders: Lender[],
  limit = 8,
): EntityHit[] {
  const res: EntityHit[] = [];
  const lenderNameById = new Map(lenders.map((l) => [l.id, l.name]));
  const lenderNameFor = (id: string | null) => (id ? lenderNameById.get(id) : undefined) || 'Unassigned';

  companies.forEach((c) => {
    const compDeals = deals.filter((d) => d.companyId === c.id);
    const nameSc = fzScore(q, c.name);
    const anySc = fzScore(q, companyText(c, compDeals));
    const score = Math.max(nameSc, anySc * 0.7);
    if (score > 0.34) res.push({ type: 'cust', id: c.id, label: c.name, score });
  });

  const lenderNames = [...new Set(applications.map((a) => lenderNameFor(a.lenderId)))].filter((l) => l !== 'Unassigned');
  lenderNames.forEach((l) => {
    const n = applications.filter((a) => lenderNameFor(a.lenderId) === l).length;
    if (!n) return;
    const sc = fzScore(q, l);
    if (sc > 0.4) res.push({ type: 'lender', id: l, label: l, score: sc, n });
  });

  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}
