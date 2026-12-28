import type { FC } from 'react';
import { Link } from 'react-router-dom';
import { crossChecks, type CreditFile } from '../../lib/creditRead';
import { fmtD } from '../../types/pipeline';
import { fmtAmount } from '../../lib/financials';
import type { ApiCreditAnalysis } from '../../lib/queries';
import { SEV, type Insight, type ParsedReport } from '../../types/creditAnalysis';

export type SavedReport = ApiCreditAnalysis<ParsedReport, unknown, Insight[] | null>;
const amt = (v: number | undefined) => (v == null ? '—' : fmtAmount(v, 'auto'));
const x = (v: number | undefined) => (v == null ? '—' : `${v.toFixed(2)}×`);

/** The latest saved credit report, and how it and the loans compare with the accounts. */
export const CreditReportPanel: FC<{ file: CreditFile; reports: SavedReport[] }> = ({ file, reports }) => {
  const checks = crossChecks(file.fin, file.loans, file.report);
  const latest = reports[0];
  const d = latest?.parsedData;
  const facts = d ? ([
    ['Score', d.score], ['Severity', d.severity], ['Suggested limit', d.limit && `₹${d.limit} Cr`], ['Rating', d.rating?.trim()], ['Turnover', amt(d.revenue)], ['PAT', amt(d.pat)],
    ['Net worth', amt(d.netWorth)], ['Total debt', amt(d.totalDebt)], ['Debt / equity', x(d.de)], ['Interest cover', x(d.icr)], ['Current ratio', x(d.currentRatio)],
    ['Fund diversion', d.diversion && `${d.diversion}%`],
  ] as [string, string | undefined][]).filter(([, v]) => v && v !== '—') : [];
  return (
    <>
      <div className="panel">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          Credit report
          <Link className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} to="/analytics?tab=reads">Read a report</Link>
        </h3>
        {!latest && <div className="empty">No credit report is saved for this customer. Read one, and link it to one of their deals.</div>}
        {latest && (
          <>
            <p className="finHint">Saved {fmtD(latest.createdAt)}{reports.length > 1 && ` · the latest of ${reports.length}`}. Figures as the report states them.</p>
            <div className="lendGlance">{facts.map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
            {!!latest.insights?.length && (
              <ul className="finList">
                {latest.insights.map((i) => <li key={i.title}><i className={i.sev === 'bad' ? 'bad' : i.sev === 'warn' ? 'warn' : ''}>{SEV[i.sev][0]}</i><b>{i.title}</b><span>{i.body}</span><span>{i.action}</span></li>)}
              </ul>
            )}
          </>
        )}
      </div>
      <div className="panel">
        <h3>Do the sources agree?</h3>
        {checks.length ? (
          <ul className="finList">
            {checks.map((c) => (
              <li key={c.label}>
                <i className={c.tone ?? ''}>{c.tone === 'bad' ? 'Mismatch' : c.tone === 'warn' ? 'Check' : c.tone === 'ok' ? 'Agrees' : 'Incomplete'}</i>
                <b>{c.label}: {c.sources.map(([n, v]) => `${n} ${fmtAmount(v, 'auto')}`).join(', ')}{c.gap != null && c.tone && ` (${c.gap >= 0 ? '+' : '−'}${Math.abs(c.gap * 100).toFixed(1)}%)`}</b>
                <span>{c.note}</span>
              </li>
            ))}
          </ul>
        ) : <div className="empty">Nothing to compare yet. It needs a year with debt and loans in the debt schedule, or a saved credit report.</div>}
      </div>
    </>
  );
};
