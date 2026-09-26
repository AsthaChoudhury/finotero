import { useMemo, useState, type FC } from 'react';
import { useNavigate } from 'react-router-dom';
import { fmtA, isSettled } from '../types/pipeline';
import { StatStrip, type StatStripItem } from '../components/shared/StatStrip';
import { CommonActions } from '../components/shared/CommonActions';
import type { Application } from '../types/deal';
import { mockApplications, mockDeals, mockDisbursements, lenderNameFor } from '../data/mockData';

interface ProductStat {
  p: string; n: number; live: number; logged: number; sanc: number; disb: number;
  won: number; lost: number; avg: number | null; rate: number | null;
  custCount: number; lendCount: number;
}

// TODO: replace with real shared applications data (`GET /api/applications`,
// same source Deals/Lenders need) once the backend exists. Empty for now.
export const Products: FC = () => {
  const navigate = useNavigate();
  const [apps] = useState<Application[]>(mockApplications);
  const dealCompanyId = useMemo(() => new Map(mockDeals.map((d) => [d.id, d.companyId])), []);

  // Matches prodStats() — one row per product, aggregated from applications.
  const list = useMemo<ProductStat[]>(() => {
    const m: Record<string, ProductStat & { custSet: Set<string>; lendSet: Set<string>; tat: number[] }> = {};
    apps.forEach((a) => {
      const k = a.productId || '—';
      const o = m[k] || (m[k] = { p: k, n: 0, live: 0, logged: 0, sanc: 0, disb: 0, won: 0, lost: 0, avg: null, rate: null, custCount: 0, lendCount: 0, custSet: new Set(), lendSet: new Set(), tat: [] });
      o.n++;
      if (!isSettled(a.status)) o.live++;
      o.logged += a.loggedAmount || 0;
      o.sanc += a.sanctionedAmount || 0;
      o.disb += mockDisbursements.filter((ds) => ds.applicationId === a.id).reduce((s, ds) => s + ds.amount, 0);
      if (a.status === 'disbursed') o.won++;
      if (['rejected', 'custrej'].includes(a.status)) o.lost++;
      if (a.loginDate && a.outcomeDate) {
        const t = Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000);
        if (t >= 0) o.tat.push(t);
      }
      const companyId = dealCompanyId.get(a.dealId);
      if (companyId) o.custSet.add(companyId);
      o.lendSet.add(lenderNameFor(a.lenderId));
    });
    return Object.values(m).map((o) => ({
      ...o,
      avg: o.tat.length ? Math.round(o.tat.reduce((x, y) => x + y, 0) / o.tat.length) : null,
      rate: o.won + o.lost ? Math.round((o.won / (o.won + o.lost)) * 100) : null,
      custCount: o.custSet.size,
      lendCount: o.lendSet.size,
    })).sort((a, b) => b.disb - a.disb || b.sanc - a.sanc || b.n - a.n);
  }, [apps, dealCompanyId]);

  const tot = list.reduce((s, o) => s + o.logged, 0) || 1;
  const widest = [...list].sort((a, b) => b.custCount - a.custCount)[0];
  const fastest = list.filter((o) => o.avg != null).sort((a, b) => a.avg! - b.avg!)[0];

  const kpis: StatStripItem[] = [
    { label: 'Products in play', value: list.length, sub: `across ${apps.length} files` },
    { label: 'Best by money', value: list[0]?.p || '—', sub: list[0] ? `${fmtA(list[0].disb)} disbursed` : '', color: 'var(--gold)' },
    { label: 'Widest reach', value: widest?.p || '—', sub: widest ? `${widest.custCount} customers` : '' },
    { label: 'Fastest', value: fastest?.p || '—', sub: fastest ? `${fastest.avg}d average TAT` : '' },
  ];

  return (
    <>
      <div className="top">
        <div><h1>Products</h1><div className="subT">What you're actually selling, by the numbers</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>

      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <StatStrip items={kpis} />

          {list.length ? (
            <div className="tw" style={{ maxHeight: 'none' }}>
              <table style={{ minWidth: 940 }}>
                <thead>
                  <tr>
                    <th className="nm">Product</th>
                    <th>Share of book</th>
                    <th style={{ textAlign: 'right' }}>Files</th>
                    <th style={{ textAlign: 'right' }}>Live</th>
                    <th style={{ textAlign: 'right' }}>Logged</th>
                    <th style={{ textAlign: 'right' }}>Sanctioned</th>
                    <th style={{ textAlign: 'right' }}>Disbursed</th>
                    <th style={{ textAlign: 'right' }}>Win rate</th>
                    <th style={{ textAlign: 'right' }}>Avg TAT</th>
                    <th style={{ textAlign: 'right' }}>Customers</th>
                    <th style={{ textAlign: 'right' }}>Lenders</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((o) => (
                    <tr key={o.p} style={{ cursor: 'pointer' }} onClick={() => navigate(`/products/${encodeURIComponent(o.p)}`)}>
                      <td className="nm"><button className="heroLink">{o.p}</button></td>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="progBar" style={{ width: 96 }}><i style={{ width: `${Math.round((o.logged / tot) * 100)}%`, background: '#2C7E9B' }} /></span>
                          <span className="mono" style={{ fontSize: 11, color: 'var(--dim)' }}>{Math.round((o.logged / tot) * 100)}%</span>
                        </span>
                      </td>
                      <td className="mono" style={{ textAlign: 'right' }}>{o.n}</td>
                      <td className="mono" style={{ textAlign: 'right', color: o.live ? 'var(--text)' : 'var(--dim)' }}>{o.live}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{fmtA(o.logged)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: '#9C8420' }}>{fmtA(o.sanc)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: o.disb ? 'var(--gold)' : 'var(--dim)' }}>{fmtA(o.disb)}</td>
                      <td className="mono" style={{ textAlign: 'right', color: o.rate == null ? 'var(--dim)' : o.rate >= 50 ? 'var(--teal)' : 'var(--red)' }}>{o.rate == null ? '—' : `${o.rate}%`}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{o.avg == null ? '—' : `${o.avg}d`}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{o.custCount}</td>
                      <td className="mono" style={{ textAlign: 'right' }}>{o.lendCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty">No files logged against any product yet.</div>
          )}
        </div>
      </div>
    </>
  );
};

export default Products;
