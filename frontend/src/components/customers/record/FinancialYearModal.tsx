import { useEffect, useState, type FC, type FormEvent } from 'react';
import { typeRows, traitRows, typeAsks, type BusinessType } from '../../../lib/businessTypes';
import { localIsoDate } from '../../../lib/date';
import {
  BASES, FIGURES, SECTIONS, UNITS, changeUnit, fyLabel, nextYear, readYear, yearChoices, yearForm, type Figure, type FinancialBasis, type Unit,
} from '../../../lib/financials';
import { useSaveFinancialYear } from '../../../lib/mutations';
import type { ApiCompany, ApiFinancialYear } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';

interface Props {
  company: ApiCompany;
  type: BusinessType;
  /** The year to change; left out when adding one. */
  saved?: ApiFinancialYear;
  years: ApiFinancialYear[];
  onClose: () => void;
}

export const FinancialYearModal: FC<Props> = ({ company, type, saved, years, onClose }) => {
  const today = localIsoDate();
  const taken = years.filter((y) => y.id !== saved?.id).map((y) => y.year);
  const [form, setForm] = useState(() => yearForm(saved, nextYear(today, taken)));
  const save = useSaveFinancialYear(company.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !save.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, save.isPending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const read = readYear(form, taken);
    if ('problem' in read) { showToast(read.problem); return; }
    save.mutate({ id: saved?.id, input: read.input }, { onSuccess: onClose });
  };

  // Business figures that matter for this type, or that are already on file, come first.
  const relevant = new Set<string>([
    ...typeRows(type), ...traitRows(type), ...typeAsks(type, company.entityType, false).map(([k]) => k), ...Object.keys(saved?.figures ?? {}),
  ]);
  const input = ({ key, label }: Figure) => (
    <label key={key}>
      <span className="lbl">{label}</span>
      <input
        inputMode="decimal" autoComplete="off" value={form.figures[key] ?? ''}
        onChange={(e) => setForm({ ...form, figures: { ...form.figures, [key]: e.target.value } })}
      />
    </label>
  );
  const choices = [...new Set([...yearChoices(today), Number(form.year)])].sort((a, b) => b - a);
  const title = saved ? `Edit ${fyLabel(saved.year)}` : 'Add a year';

  return (
    <>
      <div className="overlay" onClick={save.isPending ? undefined : onClose} />
      <form className="modal finModal" role="dialog" aria-modal="true" aria-label={`${title} for ${company.name}`} noValidate onSubmit={submit}>
        <div style={{ padding: '15px 18px 11px' }}>
          <div className="lbl">{title}</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{company.name}</div>
        </div>
        <div className="finScroll">
          <div className="debtForm">
            <label>
              <span className="lbl">Financial year *</span>
              <select autoFocus value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })}>
                {choices.map((y) => <option key={y} value={y} disabled={taken.includes(y)}>{fyLabel(y)} (to March {y}){taken.includes(y) ? ', on file' : ''}</option>)}
              </select>
            </label>
            <label>
              <span className="lbl">Based on *</span>
              <select value={form.basis} onChange={(e) => setForm({ ...form, basis: e.target.value as FinancialBasis | '' })}>
                <option value="">Choose…</option>
                {Object.entries(BASES).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
            <label>
              <span className="lbl">Document</span>
              <input value={form.source} maxLength={200} placeholder="e.g. Signed balance sheet FY26" onChange={(e) => setForm({ ...form, source: e.target.value })} />
            </label>
            <label>
              <span className="lbl">Amounts typed in</span>
              <select value={form.unit} onChange={(e) => setForm(changeUnit(form, e.target.value as Unit, saved?.figures))}>
                {UNITS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
          </div>
          <p className="finHint">Leave a figure empty when it is not in the document. Type 0 only when it says nil. A loss can be typed as -5 or (5).</p>
          {SECTIONS.map(([section, label]) => {
            const all = FIGURES.filter((f) => f.section === section);
            const first = section === 'business' ? all.filter((f) => relevant.has(f.key)) : all;
            const rest = all.filter((f) => !first.includes(f));
            return (
              <fieldset key={section} className="finSection">
                <legend>{label}</legend>
                {first.length > 0 && <div className="debtForm">{first.map(input)}</div>}
                {rest.length > 0 && (
                  <details>
                    <summary>{first.length ? 'Other business figures' : 'Show business figures'}</summary>
                    <div className="debtForm">{rest.map(input)}</div>
                  </details>
                )}
              </fieldset>
            );
          })}
        </div>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn pri" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </>
  );
};
