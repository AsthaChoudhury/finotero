import { useState, type FC } from 'react';
import { formerNameProblem } from '../../../lib/companyNames';
import { normName } from '../../../lib/customerMatch';
import { useSetFormerNames, useUpdateCompany } from '../../../lib/mutations';
import { useCompanies, type ApiCompany } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';
import { IconX } from '../../icons/icon';

/** Name and former names in Details. Renaming keeps the old name on the server. */
export const CompanyNames: FC<{ company: ApiCompany; canEdit: boolean }> = ({ company, canEdit }) => {
  const companiesQ = useCompanies();
  const rename = useUpdateCompany();
  const setFormer = useSetFormerNames(company.id);
  const [draft, setDraft] = useState<string | null>(null);
  const [adding, setAdding] = useState('');

  const next = (draft ?? '').trim();
  const twin = draft !== null && normName(next).length >= 3
    ? companiesQ.data?.find((c) => c.id !== company.id && normName(c.name) === normName(next)) : undefined;

  const save = () => {
    if (!next) return;
    if (next === company.name) { setDraft(null); return; }
    rename.mutate({ company, changes: { name: next } }, { onSuccess: () => setDraft(null) });
  };
  const add = () => {
    const problem = formerNameProblem(company, adding);
    if (problem) { showToast(problem); return; }
    setFormer.mutate([...company.formerNames, adding.trim()], { onSuccess: () => setAdding('') });
  };

  return (
    <>
      <div className="dRow">
        <span className="dK">Name</span>
        <span className="dV">
          {draft === null ? (
            <span className="nameLine">
              <span>{company.name}</span>
              {canEdit && <button type="button" className="lnk" onClick={() => setDraft(company.name)}>Rename</button>}
            </span>
          ) : (
            <form className="nameLine" onSubmit={(e) => { e.preventDefault(); if (!rename.isPending) save(); }}>
              <input
                autoFocus className="qin" value={draft} maxLength={255} readOnly={rename.isPending} aria-label="Customer name"
                onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && !rename.isPending) setDraft(null); }}
              />
              <button type="submit" className="btn pri" disabled={!next || rename.isPending}>{rename.isPending ? 'Saving…' : 'Save'}</button>
              <button type="button" className="btn gh" disabled={rename.isPending} onClick={() => setDraft(null)}>Cancel</button>
              <small>{twin ? `Another customer is already called ${twin.name}.` : 'The old name is kept under Former names.'}</small>
            </form>
          )}
        </span>
      </div>
      {(canEdit || company.formerNames.length > 0) && (
        <div className="dRow">
          <span className="dK">Former names</span>
          <span className="dV">
            <span className="nameLine">
              {company.formerNames.map((n) => (
                <span key={n} className="nameChip">
                  {n}
                  {canEdit && (
                    <button
                      type="button" aria-label={`Remove former name ${n}`} disabled={setFormer.isPending}
                      onClick={() => setFormer.mutate(company.formerNames.filter((x) => x !== n))}
                    ><IconX /></button>
                  )}
                </span>
              ))}
              {canEdit && (
                <form className="nameLine" onSubmit={(e) => { e.preventDefault(); if (!setFormer.isPending) add(); }}>
                  <input
                    className="qin" value={adding} maxLength={255} readOnly={setFormer.isPending} aria-label="Add a former name"
                    placeholder="add a former name" onChange={(e) => setAdding(e.target.value)}
                  />
                  {adding.trim() && <button type="submit" className="btn gh" disabled={setFormer.isPending}>Add</button>}
                </form>
              )}
            </span>
          </span>
        </div>
      )}
    </>
  );
};
