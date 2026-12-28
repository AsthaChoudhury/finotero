import { Fragment, type FC } from 'react';
import type { BusinessType } from '../../lib/businessTypes';
import { fmtValue, type Financials } from '../../lib/financials';
import { ratioSheet, yearHead } from '../../lib/ratioSheet';

/** Every ratio with its formula, what it still needs, and what lenders look for. */
export const RatioTable: FC<{ fin: Financials; type: BusinessType }> = ({ fin, type }) => {
  const sheet = ratioSheet(fin, type);
  if (!sheet) return null;
  const { years, at, rows, incomplete } = sheet;
  const projected = (i: number) => (years[i].basis === 'PROJECTED' ? 'finProj' : '');
  return (
    <div className="debtTable">
      <table className="anlT ratioT">
        <thead>
          <tr>
            <th>{fin.scale === 'L' ? 'Amounts in ₹ lakh' : 'Amounts in ₹ crore'}</th>
            {years.map((y, i) => { const [fy, basis] = yearHead(y); return <th key={y.year} className={projected(i)}>{fy}<div className="finBasis">{basis}</div></th>; })}
            <th className="norm">Lenders look for</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, n) => {
            const now = r.cells[at];
            return (
              <Fragment key={r.id}>
                {rows[n - 1]?.group !== r.group && <tr className="hd"><td colSpan={years.length + 2}>{r.group}</td></tr>}
                <tr>
                  <td>
                    <b>{r.label}</b><small>{r.formula}</small>
                    {now.value == null && <small className="gap">Needs {now.missing.join(', ')}</small>}
                    {now.partial.length > 0 && <small className="gap">{now.partial.join('; ')}</small>}
                  </td>
                  {r.cells.map((c, i) => (
                    <td
                      key={years[i].year} className={`mono ${projected(i)} ${i === at && r.tone ? `tone-${r.tone}` : ''}`}
                      title={c.value == null ? `Needs ${c.missing.join(', ')}` : c.partial.join('; ') || undefined}
                    >
                      {fmtValue(c.value, r.format, fin.scale)}{c.partial.length > 0 && <sup aria-label="incomplete">!</sup>}
                    </td>
                  ))}
                  <td className="norm">{r.norm}</td>
                </tr>
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="ratioFoot">
        {incomplete ? `${incomplete} of ${rows.length} are missing or incomplete (marked !) for ${yearHead(years[at])[0]}.` : `All worked out from complete figures for ${yearHead(years[at])[0]}.`}
        {' '}Colour is for that year, against common bank rules of thumb{type.id ? ' for this kind of business' : ''}, not any one lender's policy. Nothing is estimated.
        {years.some((y) => y.basis === 'PROJECTED') && ' Shaded years are projections.'}
      </p>
    </div>
  );
};
