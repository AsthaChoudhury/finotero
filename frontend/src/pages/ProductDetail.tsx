import { useMemo, useState, type FC } from 'react';
import { useParams } from 'react-router-dom';
import { fmtA, fmtD, STAGES, PARKED, isSettled } from '../types/pipeline';
import { StatStrip, type StatStripItem } from '../components/shared/StatStrip';
import { ListItem } from '../components/shared/ListItem';
import { CommonActions } from '../components/shared/CommonActions';
import type { Application } from '../types/customer';
import { mockApplications } from '../data/mockData';

// TODO: replace with real shared applications data once the backend exists.
export const ProductDetail: FC = () => {
  const { name = '' } = useParams();
  const [apps] = useState<Application[]>(mockApplications);
  const files = useMemo(() => apps.filter((a) => (a.product || '—') === name), [apps, name]);

  const o = useMemo(() => {
    let n = 0, live = 0, logged = 0, sanc = 0, disb = 0, won = 0, lost = 0;
    const cust = new Set<string>(); const tat: number[] = [];
    files.forEach((a) => {
      n++; if (!isSettled(a.status)) live++;
      logged += a.loggedAmt || 0; sanc += a.sanctionedAmt || 0;
      disb += a.disbursements.reduce((s, d) => s + d.amount, 0);
      if (a.status === 'disbursed') won++;
      if (['rejected', 'custrej'].includes(a.status)) lost++;
      if (a.loginDate && a.outcomeDate) tat.push(Math.round((new Date(a.outcomeDate).getTime() - new Date(a.loginDate).getTime()) / 86400000));
      cust.add(a.customerId);
    });
    const avg = tat.length ? Math.round(tat.reduce((x, y) => x + y, 0) / tat.length) : null;
    const rate = won + lost ? Math.round((won / (won + lost)) * 100) : null;
    return { n, live, logged, sanc, disb, won, lost, avg, rate, custCount: cust.size };
  }, [files]);

  const topLenders = useMemo(() => {
    const m: Record<string, { n: number; disb: number; won: number; lost: number }> = {};
    files.forEach((a) => {
      const z = m[a.lender] || (m[a.lender] = { n: 0, disb: 0, won: 0, lost: 0 });
      z.n++; z.disb += a.disbursements.reduce((s, d) => s + d.amount, 0);
      if (a.status === 'disbursed') z.won++;
      if (['rejected', 'custrej'].includes(a.status)) z.lost++;
    });
    return Object.entries(m).map(([k, z]) => ({ k, ...z })).sort((a, b) => b.disb - a.disb || b.won - a.won).slice(0, 6);
  }, [files]);

  const stageMix = [...STAGES, ...PARKED].map((s) => ({ s, n: files.filter((a) => a.status === s.id).length })).filter((x) => x.n);

  const kpis: StatStripItem[] = [
    { label: 'Files', value: o.n, sub: `${o.live} live` },
    { label: 'Logged', value: fmtA(o.logged), sub: `${o.custCount} customers` },
    { label: 'Sanctioned', value: fmtA(o.sanc), sub: `${o.won} won · ${o.lost} lost`, color: '#9C8420' },
    { label: 'Disbursed', value: fmtA(o.disb), sub: 'money released', color: 'var(--gold)' },
    { label: 'Win rate', value: o.rate == null ? '—' : `${o.rate}%`, sub: o.avg != null ? `${o.avg}d average TAT` : '', color: o.rate != null && o.rate < 40 ? 'var(--red)' : undefined },
  ];

  if (!o.n) {
    return (
      <>
        <div className="top"><div><h1>{name}</h1><div className="subT">Product</div></div></div>
        <div className="body"><div className="empty">No files under {name} yet.</div></div>
      </>
    );
  }

  return (
    <>
      <div className="top">
        <div><h1>{name}</h1><div className="subT">Product</div></div>
        <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
          <CommonActions />
        </div>
      </div>
      <div className="body">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <StatStrip items={kpis} />
          <div className="recGrid" style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 13, alignItems: 'start' }}>
            <div className="panel">
              <h3>Files</h3>
              <div className="tw" style={{ maxHeight: 'none', border: 'none', borderRadius: 0 }}>
                <table style={{ minWidth: 480 }}>
                  <thead><tr><th>Lender</th><th>Stage</th><th style={{ textAlign: 'right' }}>Sanctioned</th><th>Login</th></tr></thead>
                  <tbody>
                    {[...files].sort((a, b) => (b.sanctionedAmt || b.loggedAmt || 0) - (a.sanctionedAmt || a.loggedAmt || 0)).map((a) => (
                      <tr key={a.id}>
                        <td style={{ fontWeight: 500 }}><button className="heroLink">{a.lender}</button></td>
                        <td>{a.status}</td>
                        <td className="mono" style={{ textAlign: 'right' }}>{fmtA(a.sanctionedAmt)}</td>
                        <td>{fmtD(a.loginDate)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
              <div className="panel">
                <h3>Lenders that fund {name}</h3>
                {topLenders.length ? topLenders.map((l) => (
                  <ListItem
                    key={l.k}
                    title={l.k}
                    sub={`${l.n} files · ${l.won} won · ${l.lost} lost`}
                    trailing={<span className="mono" style={{ color: l.disb ? 'var(--gold)' : 'var(--dim)' }}>{fmtA(l.disb)}</span>}
                  />
                )) : <div className="empty">No lender has funded this product yet.</div>}
              </div>
              <div className="panel">
                <h3>Where these files sit</h3>
                <div style={{ padding: '2px 17px 15px' }}>
                  {stageMix.map((x) => (
                    <div key={x.s.id} style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '5px 0' }}>
                      <span style={{ width: 7, height: 7, borderRadius: '50%', background: x.s.c }} />
                      <span style={{ flex: 1, fontSize: 12 }}>{x.s.name}</span>
                      <span className="mono" style={{ fontSize: 12, color: 'var(--mut)' }}>{x.n}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default ProductDetail;
