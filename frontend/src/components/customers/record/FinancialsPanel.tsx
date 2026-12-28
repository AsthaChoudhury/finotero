import { Fragment, useState, type FC } from 'react';
import { Link } from 'react-router-dom';
import type { UseQueryResult } from '@tanstack/react-query';
import { errorMessage } from '../../../lib/api';
import { BUSINESS_TYPES, FAMILIES, businessType } from '../../../lib/businessTypes';
import { BASES, FIGURES, SECTIONS, fmtAmount, fmtFigure, fmtValue, fyLabel, type Check, type Financials } from '../../../lib/financials';
import { useDeleteFinancialYear, useSetBusinessType } from '../../../lib/mutations';
import type { ApiCompany, ApiFinancialYear } from '../../../lib/queries';
import { RatioTable } from '../../analytics/RatioTable';
import { FinancialYearModal } from './FinancialYearModal';

interface Props {
  company: ApiCompany;
  yearsQ: UseQueryResult<ApiFinancialYear[]>;
  fin?: Financials;
  /** Monthly EMIs in the debt schedule. */
  emi: number | null;
  canEdit: boolean;
}

const SEVERITY: Record<Check['severity'], string> = { bad: 'Check', warn: 'Look', info: 'Note' };

const Tiles: FC<{ fin: Financials }> = ({ fin }) => {
  if (!fin.latest) return null;
  const { row: r, year } = fin.latest;
  const amt = (v: number | null) => fmtAmount(v, fin.scale);
  const pct = (v: number | null, what: string) => (v == null ? '' : `${fmtValue(v, 'pct', fin.scale)} ${what}`);
  const parts = (...list: (string | false)[]) => list.filter(Boolean).join(' · ');
  const run = fin.runway;
  const tiles: [string, string, string, boolean?][] = [
    ['Turnover', amt(r.revenue), r.revG == null ? '' : `${r.revG >= 0 ? '+' : ''}${fmtValue(r.revG, 'pct', fin.scale)} on ${fyLabel(year.year - 1)}`],
    ['Operating EBITDA', amt(r.opEbitda), parts(pct(r.ebM, 'margin'), !!r.otherIncome && `other income ${amt(r.otherIncome)} kept out`), (r.opEbitda ?? 0) < 0],
    ['PAT', amt(r.pat), pct(r.patM, 'of turnover'), (r.pat ?? 0) < 0],
    ['Cash profit', amt(r.cashProfit), 'PAT + depreciation', (r.cashProfit ?? 0) < 0],
    ['Net worth', amt(r.nw), r.nwAdj == null ? '' : `adjusted ${amt(r.nwAdj)} with promoter loans`, (r.nw ?? 0) < 0],
    ['Total debt', amt(r.debt), parts(r.debtTerm != null && `term ${amt(r.debtTerm)}`, r.debtWC != null && `WC ${amt(r.debtWC)}`, !!r.debtPromoter && `promoters ${amt(r.debtPromoter)}`)],
    ['DSCR', fmtValue(r.dscr, 'x', fin.scale), r.dscr == null ? 'needs PAT, depreciation, interest, and current maturities or EMIs'
      : r.dscrHow === 'emi' ? 'approximate: debt service taken as 12 × EMIs + interest, so it reads low' : '(PAT + depreciation + interest) ÷ (interest + current maturities)', r.dscr != null && r.dscr < 1],
    ['Cash runway', 'text' in run ? run.text : run.kind === 'profit' ? 'Not burning' : '—', run.note, run.kind === 'burn' && run.months < 12],
  ];
  return (
    <>
      <p className="finHint">Latest year <b>{fyLabel(year.year)}</b> · {BASES[year.basis][0]}{year.source && `, ${year.source}`}</p>
      <div className="lendGlance">
        {tiles.map(([label, value, note, bad]) => (
          <div key={label}><span>{label}</span><b style={bad ? { color: 'var(--red)' } : undefined}>{value}</b>{note && <em>{note}</em>}</div>
        ))}
      </div>
    </>
  );
};

/** Yearly figures typed in from the accounts, read for the kind of business. */
export const FinancialsPanel: FC<Props> = ({ company, yearsQ, fin, emi, canEdit }) => {
  const [editing, setEditing] = useState<{ saved?: ApiFinancialYear } | null>(null);
  const setType = useSetBusinessType(company.id);
  const remove = useDeleteFinancialYear(company.id);
  const type = businessType(company.businessType);
  const saved = yearsQ.data ?? [];
  const years = fin?.years ?? [];

  const onRemove = (year: ApiFinancialYear) => {
    if (window.confirm(`Remove all ${fyLabel(year.year)} figures for ${company.name}?`)) remove.mutate(year.id);
  };
  const projected = (i: number) => (years[i].basis === 'PROJECTED' ? 'finProj' : undefined);
  const heads = years.map((y, i) => (
    <th key={y.year} className={projected(i)}>{fyLabel(y.year)}<div className="finBasis" title={y.source ?? undefined}>{BASES[y.basis][1]}</div></th>
  ));

  return (
    <>
      <div className="panel">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          Financials
          <span style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
            {fin?.latest && <Link className="btn gh" style={{ fontSize: 11 }} to={`/analytics/${company.id}`}>Full breakdown in Analytics</Link>}
            {canEdit && yearsQ.data && <button type="button" className="btn gh" style={{ fontSize: 11 }} onClick={() => setEditing({})}>Add a year</button>}
          </span>
        </h3>
        <label className="finType">
          <span>Type of business</span>
          <select
            className="q" disabled={!canEdit || setType.isPending} value={(setType.isPending ? setType.variables : type.id) ?? ''}
            onChange={(e) => setType.mutate(e.target.value || null)}
          >
            <option value="">Not chosen yet</option>
            {FAMILIES.map(([family, label]) => (
              <optgroup key={family} label={label}>
                {BUSINESS_TYPES.filter((t) => t.family === family).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </optgroup>
            ))}
          </select>
          {!type.id && <em>It decides which figures and ratios are shown.</em>}
        </label>
        {yearsQ.isPending && <div className="empty">Loading…</div>}
        {yearsQ.isError && !yearsQ.data && (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load the figures: {errorMessage(yearsQ.error)}{' '}
            <button type="button" className="btn gh" onClick={() => yearsQ.refetch()}>Retry</button>
          </div>
        )}
        {yearsQ.data && !saved.length && (
          <div className="empty">No yearly figures on file.{canEdit && ' Add a year from the balance sheet and profit and loss account.'}</div>
        )}
        {fin && <Tiles fin={fin} />}
      </div>

      {fin && years.length > 0 && (
        <div className="panel">
          <h3>Year by year</h3>
          <div className="debtTable">
            <table className="anlT">
              <thead><tr><th>{fin.scale === 'L' ? 'Amounts in ₹ lakh' : 'Amounts in ₹ crore'}</th>{heads}</tr></thead>
              <tbody>
                {fin.table.map((r, i) => (
                  <Fragment key={r.id}>
                    {fin.table[i - 1]?.group !== r.group && (
                      <tr className="hd"><td colSpan={years.length + 1}>{r.group === 'For this type' && type.id ? type.name : r.group}</td></tr>
                    )}
                    <tr>
                      <td title={r.hint || undefined}>{r.label}</td>
                      {r.values.map((v, j) => <td key={years[j].year} className={`mono ${projected(j) ?? ''}`}>{fmtValue(v, r.format, fin.scale)}</td>)}
                    </tr>
                  </Fragment>
                ))}
                {canEdit && (
                  <tr>
                    <td />
                    {saved.map((y) => (
                      <td key={y.id}>
                        <span className="debtAct">
                          <button type="button" className="btn gh" aria-label={`Edit ${fyLabel(y.year)}`} disabled={remove.isPending} onClick={() => setEditing({ saved: y })}>Edit</button>
                          <button type="button" className="btn gh" aria-label={`Remove ${fyLabel(y.year)}`} disabled={remove.isPending} onClick={() => onRemove(y)}>Remove</button>
                        </span>
                      </td>
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--dim)' }}>
              Hover a row's name for how it is worked out.{years.some((y) => y.basis === 'PROJECTED') && ' Shaded years are projections.'}
              {emi == null && ' EMIs come from the debt schedule.'}
            </div>
          </div>
          {fin.latest && (
            <details className="finRaw">
              <summary>Ratio sheet: formulas, and what lenders look for</summary>
              <RatioTable fin={fin} type={type} />
            </details>
          )}
          {SECTIONS.map(([section, label]) => {
            const rows = FIGURES.filter((f) => f.section === section && years.some((y) => y.figures[f.key] != null));
            return rows.length > 0 && (
              <details key={section} className="finRaw">
                <summary>{label}, as typed in</summary>
                <div className="debtTable">
                  <table className="anlT">
                    <thead><tr><th />{heads}</tr></thead>
                    <tbody>
                      {rows.map((f) => (
                        <tr key={f.key}>
                          <td>{f.label}</td>
                          {years.map((y, i) => <td key={y.year} className={`mono ${projected(i) ?? ''}`}>{fmtFigure(f.key, y.figures[f.key] ?? null, fin.scale)}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            );
          })}
        </div>
      )}

      {fin && fin.missing.length > 0 && (
        <div className="panel">
          <h3>{type.id ? 'Matters for this business, not on file' : 'Worth asking for'}</h3>
          <ul className="finList">
            {fin.missing.map(([key, label, why]) => <li key={key}><b>{label}</b><span>{why}</span></li>)}
          </ul>
        </div>
      )}

      {fin && fin.checks.length > 0 && (
        <div className="panel">
          <h3>Needs a second look</h3>
          <ul className="finList">
            {fin.checks.map((c) => (
              <li key={c.text}><i className={c.severity}>{SEVERITY[c.severity]}</i><b>{c.text}</b>{c.why && <span>{c.why}</span>}</li>
            ))}
          </ul>
        </div>
      )}

      {editing && (
        <FinancialYearModal company={company} type={type} saved={editing.saved} years={saved} onClose={() => setEditing(null)} />
      )}
    </>
  );
};
