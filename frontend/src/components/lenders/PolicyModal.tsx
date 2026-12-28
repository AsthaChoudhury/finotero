import { useEffect, useState, type FC, type FormEvent } from 'react';
import { FAMILIES, type Family } from '../../lib/businessTypes';
import { localIsoDate } from '../../lib/date';
import { NUMBER_RULES, POLICY_KINDS, policyForm, RATINGS, readPolicy, TEXT_MAX, TEXT_RULES, type LenderPolicy, type PolicyForm, type PolicyKind } from '../../lib/lenderPolicy';
import { useSaveLenderPolicy } from '../../lib/mutations';
import type { ApiLender, ApiProduct } from '../../lib/queries';
import { ENTITY_TYPE_LABELS, type EntityType } from '../../types/company';
import { showToast } from '../shared/Toast';

interface Props {
  lender: ApiLender;
  /** The policy to change; left out when adding one. */
  policy?: LenderPolicy;
  products: ApiProduct[];
  onClose: () => void;
}

const HINT: Record<string, string> = { cr: '₹ Cr', x: 'times', pct: '%', days: 'days', years: 'years', months: 'months' };
const ENTITIES = Object.entries(ENTITY_TYPE_LABELS) as [EntityType, string][];
const LENDABLE = FAMILIES.filter(([f]) => f !== 'other');

export const PolicyModal: FC<Props> = ({ lender, policy, products, onClose }) => {
  const [today] = useState(() => localIsoDate());
  const [form, setForm] = useState(() => policyForm(policy, today));
  const save = useSaveLenderPolicy();
  const set = (changes: Partial<PolicyForm>) => setForm((f) => ({ ...f, ...changes }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !save.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, save.isPending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const read = readPolicy(form, lender.id, today);
    if ('problem' in read) { showToast(read.problem); return; }
    save.mutate({ policy, input: read.input }, { onSuccess: onClose });
  };

  const ticks = <T extends string>(label: string, options: readonly (readonly [T, string])[], value: T[], onChange: (next: T[]) => void) => (
    <div className="wide" role="group" aria-label={label}>
      <span className="lbl">{label}</span>
      <div className="tickRow">
        {options.map(([key, name]) => (
          <button key={key} type="button" className="tick" aria-pressed={value.includes(key)} onClick={() => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key])}>{name}</button>
        ))}
      </div>
    </div>
  );
  const numbers = (group: 'Ask' | 'Business' | 'Figures') => NUMBER_RULES.filter(([, g]) => g === group).map(([key, , label, unit, min, max]) => (
    <label key={key}>
      <span className="lbl">{label} ({HINT[unit]})</span>
      <input type="number" step="any" min={min} max={max} inputMode="decimal" value={form.numbers[key]} onChange={(e) => set({ numbers: { ...form.numbers, [key]: e.target.value } })} />
    </label>
  ));
  const title = policy ? 'Edit policy' : 'Add a policy';

  return (
    <>
      <div className="overlay" onClick={save.isPending ? undefined : onClose} />
      <form className="modal finModal" role="dialog" aria-modal="true" aria-label={`${title} for ${lender.name}`} noValidate onSubmit={submit}>
        <div style={{ padding: '15px 18px 11px' }}>
          <div className="lbl">{title}</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{lender.name}</div>
        </div>
        <div className="finScroll">
          <fieldset className="finSection">
            <legend>The policy</legend>
            <div className="debtForm">
              <label><span className="lbl">Name *</span><input autoFocus maxLength={80} value={form.name} placeholder="e.g. Working capital, mid-market" onChange={(e) => set({ name: e.target.value })} /></label>
              <label>
                <span className="lbl">Kind of loan *</span>
                <select className="q" value={form.kind} onChange={(e) => set({ kind: e.target.value as PolicyKind | '' })}>
                  <option value="">Choose…</option>
                  {POLICY_KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </select>
              </label>
              <label><span className="lbl">Policy date *</span><input type="date" max={today} value={form.policyDate} onChange={(e) => set({ policyDate: e.target.value })} /></label>
              <label><span className="lbl">Where it came from</span><input maxLength={200} value={form.source} placeholder="e.g. Call with the RM" onChange={(e) => set({ source: e.target.value })} /></label>
              {products.length > 0 && ticks('Products it covers (none ticked means any)', products.map((p) => [p.id, p.name] as const), form.productIds, (productIds) => set({ productIds }))}
            </div>
          </fieldset>
          <fieldset className="finSection">
            <legend>Size and tenor</legend>
            <div className="debtForm">{numbers('Ask')}</div>
          </fieldset>
          <fieldset className="finSection">
            <legend>Who it lends to</legend>
            <div className="debtForm">
              {numbers('Business')}
              <label>
                <span className="lbl">External rating, at least</span>
                <select className="q" value={form.minRating} onChange={(e) => set({ minRating: e.target.value })}>
                  <option value="">No rule</option>
                  {RATINGS.map((r) => <option key={r}>{r}</option>)}
                </select>
              </label>
              {form.minRating && <div className="wide"><button type="button" className="tick" aria-pressed={form.unratedOk} onClick={() => set({ unratedOk: !form.unratedOk })}>Unrated customers are accepted too</button></div>}
              {ticks('Constitutions accepted (none ticked means any)', ENTITIES, form.entityTypes, (entityTypes) => set({ entityTypes }))}
              {ticks<Family>('Lends only to', LENDABLE, form.familiesOnly, (familiesOnly) => set({ familiesOnly }))}
              {ticks<Family>('Does not lend to', LENDABLE, form.familiesOut, (familiesOut) => set({ familiesOut }))}
            </div>
          </fieldset>
          <fieldset className="finSection">
            <legend>Figures it checks</legend>
            <p className="finHint">Leave a box empty when the lender has no such rule.</p>
            <div className="debtForm">{numbers('Figures')}</div>
          </fieldset>
          <fieldset className="finSection">
            <legend>To confirm by hand</legend>
            <p className="finHint">These are shown next to the match. They are not checked against the customer.</p>
            <div className="debtForm">
              {TEXT_RULES.map(([key, label]) => (
                <label key={key}><span className="lbl">{label}</span><input maxLength={TEXT_MAX} value={form.texts[key]} onChange={(e) => set({ texts: { ...form.texts, [key]: e.target.value } })} /></label>
              ))}
              <label className="wide"><span className="lbl">Notes</span><textarea rows={2} maxLength={1000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} style={{ width: '100%', marginTop: 4, resize: 'vertical' }} /></label>
            </div>
          </fieldset>
        </div>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn pri" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </>
  );
};
