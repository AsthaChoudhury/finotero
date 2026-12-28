import { useState, type FC } from 'react';
import { errorMessage } from '../../../lib/api';
import { localIsoDate } from '../../../lib/date';
import { crore, debtTiles, maturingSoon, openAsk, total } from '../../../lib/debt';
import { fmtAmount, fyLabel, type Financials } from '../../../lib/financials';
import { useDeleteFacility } from '../../../lib/mutations';
import {
  disbursedOf, useCompanyFacilities, type ApiApplication, type ApiCompany, type ApiCompanyFacility, type ApiDeal, type ApiLender,
} from '../../../lib/queries';
import { fmtA, stg } from '../../../types/pipeline';
import { FacilityModal } from './FacilityModal';

interface Props {
  company: ApiCompany;
  deals: ApiDeal[];
  applications: ApiApplication[];
  lenders: ApiLender[];
  disbByApp: Map<string, number>;
  dealLabel: (a: ApiApplication) => string | undefined;
  canEdit: boolean;
  /** Undefined until the yearly figures have loaded. */
  fin?: Financials;
}

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Loans the customer already has, and what we have arranged for them. */
export const DebtPanel: FC<Props> = ({ company, deals, applications, lenders, disbByApp, dealLabel, canEdit, fin }) => {
  const listQ = useCompanyFacilities(company.id);
  const remove = useDeleteFacility(company.id);
  const [editing, setEditing] = useState<{ facility?: ApiCompanyFacility } | null>(null);

  const list = listQ.data ?? [];
  const soon = maturingSoon(list, localIsoDate());
  const debtYears = (fin?.actual ?? []).filter((y) => y.row.debt != null);
  const ours = applications.filter((a) => Number(a.sanctionedAmount) > 0 || disbursedOf(a, disbByApp) > 0);
  const onRemove = (f: ApiCompanyFacility) => {
    if (window.confirm(`Remove the ${f.lender} ${f.type ?? 'loan'} from the debt schedule?`)) remove.mutate(f.id);
  };

  return (
    <>
      <div className="panel">
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          Debt schedule
          {canEdit && listQ.data && <button type="button" className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={() => setEditing({})}>Add a loan</button>}
        </h3>
        {listQ.isPending && <div className="empty">Loading…</div>}
        {listQ.isError && !listQ.data && (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load the loans: {errorMessage(listQ.error)}{' '}
            <button type="button" className="btn gh" onClick={() => listQ.refetch()}>Retry</button>
          </div>
        )}
        {listQ.data && !list.length && (
          <div className="empty">No existing loans on record.{canEdit && ' Add them from the sanction letters or loan statements.'}</div>
        )}
        {list.length > 0 && (
          <>
            <div className="lendGlance">
              {debtTiles(list, openAsk(deals, applications), fin).map((t) => (
                <div key={t.key}><span>{t.label}</span><b>{t.value}</b>{t.note && <em>{t.note}</em>}</div>
              ))}
            </div>
            {soon.length > 0 && (
              <div className="debtSoon">
                <b>Ending in the next 12 months:</b>{' '}
                {soon.map((f) => `${[f.lender, f.type].filter(Boolean).join(' ')}, ${day(f.maturityDate!)}`).join(' · ')}
              </div>
            )}
            <div className="debtTable">
              <table className="anlT">
                <thead>
                  <tr>
                    <th>Lender</th><th className="txt">Facility</th><th>Sanctioned</th><th>Outstanding</th><th>Rate</th><th>EMI</th>
                    <th className="txt">Tenor / end date</th><th className="txt">Security</th>{canEdit && <th aria-label="Actions" />}
                  </tr>
                </thead>
                <tbody>
                  {list.map((f) => (
                    <tr key={f.id}>
                      <td>{f.lender}</td>
                      <td className="txt">{f.type ?? '—'}</td>
                      <td className="mono">{crore(f.sanctioned)}</td>
                      <td className="mono">{crore(f.outstanding)}</td>
                      <td className="mono">{f.rate == null ? '—' : `${f.rate}%`}</td>
                      <td className="mono">{crore(f.emi)}</td>
                      <td className="txt">{[f.tenorMonths && `${f.tenorMonths} mo`, f.maturityDate && day(f.maturityDate)].filter(Boolean).join(' · ') || '—'}</td>
                      <td className="txt sec">{f.security ?? '—'}</td>
                      {canEdit && (
                        <td>
                          <span className="debtAct">
                            <button type="button" className="btn gh" aria-label={`Edit ${f.lender} loan`} disabled={remove.isPending} onClick={() => setEditing({ facility: f })}>Edit</button>
                            <button type="button" className="btn gh" aria-label={`Remove ${f.lender} loan`} disabled={remove.isPending} onClick={() => onRemove(f)}>Remove</button>
                          </span>
                        </td>
                      )}
                    </tr>
                  ))}
                  {list.length > 1 && (
                    <tr className="tot">
                      <td>Total</td><td /><td className="mono">{crore(total(list, 'sanctioned'))}</td><td className="mono">{crore(total(list, 'outstanding'))}</td>
                      <td /><td className="mono">{crore(total(list, 'emi'))}</td><td /><td />{canEdit && <td />}
                    </tr>
                  )}
                </tbody>
              </table>
              <div style={{ marginTop: 6, fontSize: 12, color: 'var(--dim)' }}>Amounts in ₹ crore</div>
            </div>
          </>
        )}
      </div>

      {fin && debtYears.length > 0 && (
        <div className="panel">
          <h3>Debt over the years</h3>
          <div className="debtTable">
            <table className="anlT">
              <thead><tr><th>Year end</th><th>Term loans</th><th>Working capital</th><th>From promoters</th><th>Total debt</th></tr></thead>
              <tbody>
                {debtYears.map(({ year, row }) => (
                  <tr key={year.year}>
                    <td>{fyLabel(year.year)}</td>
                    {[row.debtTerm, row.debtWC, row.debtPromoter, row.debt].map((v, i) => <td key={i} className="mono">{fmtAmount(v, fin.scale)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--dim)' }}>From the balance sheets under Financials.</div>
          </div>
        </div>
      )}

      {ours.length > 0 && (
        <div className="panel">
          <h3>Through Finotero</h3>
          <div className="debtTable">
            <table className="anlT">
              <thead><tr><th>Lender</th><th className="txt">Stage</th><th>Sanctioned</th><th>Disbursed</th></tr></thead>
              <tbody>
                {ours.map((a) => (
                  <tr key={a.id}>
                    <td>{a.lenderName || 'Unassigned'}{dealLabel(a) && <div style={{ fontSize: 12, color: 'var(--dim)' }}>{dealLabel(a)}</div>}</td>
                    <td className="txt">{stg(a.status).name}</td>
                    <td className="mono">{fmtA(a.sanctionedAmount)}</td>
                    <td className="mono">{fmtA(disbursedOf(a, disbByApp))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 6, fontSize: 12, color: 'var(--dim)' }}>Amounts in ₹ crore. These are not added to the existing debt above.</div>
          </div>
        </div>
      )}

      {editing && (
        <FacilityModal companyId={company.id} companyName={company.name} facility={editing.facility} lenders={lenders} onClose={() => setEditing(null)} />
      )}
    </>
  );
};
