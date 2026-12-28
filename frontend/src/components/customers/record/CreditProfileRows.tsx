import type { FC } from 'react';
import { RATINGS } from '../../../lib/lenderPolicy';
import { useSetCreditProfile } from '../../../lib/mutations';
import type { ApiCompany } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';
import { EditableCell } from '../Editablecell';

/** Year established and rating, which lender policies are checked against. */
export const CreditProfileRows: FC<{ company: ApiCompany; canEdit: boolean }> = ({ company, canEdit }) => {
  const save = useSetCreditProfile(company.id);
  const setYear = (typed: string) => {
    const text = typed.trim();
    const year = text ? Number(text) : null;
    if (year === company.establishedYear) return;
    if (year != null && (!Number.isInteger(year) || year < 1800 || year > new Date().getFullYear())) { showToast('Enter the year as four digits, for example 2008'); return; }
    save.mutate({ establishedYear: year });
  };
  return (
    <>
      <div className="dRow"><span className="dK">Established</span><span className="dV">
        <EditableCell disabled={!canEdit} value={company.establishedYear} placeholder={canEdit ? 'add the year it started' : '—'} width={110} onCommit={setYear} />
      </span></div>
      <div className="dRow"><span className="dK">External rating</span><span className="dV">
        <select className="q" aria-label="External rating" disabled={!canEdit || save.isPending} value={company.creditRating ?? ''} onChange={(e) => save.mutate({ creditRating: e.target.value || null })}>
          <option value="">None on file</option>
          {RATINGS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </span></div>
    </>
  );
};
