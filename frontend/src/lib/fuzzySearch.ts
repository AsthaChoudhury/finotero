// Ported verbatim from lev()/fzScore()/searchEntities() — a compact,
// typo-tolerant token-match scorer (0..1), not a full NLP library. Kept
// exact rather than approximated since the thresholds elsewhere (0.34,
// 0.4, 0.55) are tuned against this specific scoring curve.
import type { Customer, Application } from '../types/customer';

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

const custText = (c: Customer) => [c.name, c.fi, c.referredBy, c.product, c.remarks, c.phone, c.email].filter(Boolean).join(' ');

export interface EntityHit {
  type: 'cust' | 'lender';
  id: string; // customer id, or lender name
  label: string;
  score: number;
  n?: number; // lender: file count
}

// Ranks customers + lenders (that have at least one file) against a query.
export function searchEntities(q: string, customers: Customer[], applications: Application[], limit = 8): EntityHit[] {
  const res: EntityHit[] = [];
  customers.forEach((c) => {
    const nameSc = fzScore(q, c.name);
    const anySc = fzScore(q, custText(c));
    const score = Math.max(nameSc, anySc * 0.7);
    if (score > 0.34) res.push({ type: 'cust', id: c.id, label: c.name, score });
  });
  const lenders = [...new Set(applications.map((a) => a.lender))].filter((l) => l !== 'Unassigned');
  lenders.forEach((l) => {
    const n = applications.filter((a) => a.lender === l).length;
    if (!n) return;
    const sc = fzScore(q, l);
    if (sc > 0.4) res.push({ type: 'lender', id: l, label: l, score: sc, n });
  });
  return res.sort((a, b) => b.score - a.score).slice(0, limit);
}
