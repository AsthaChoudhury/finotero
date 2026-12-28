import { useEffect, useState, type FC, type FormEvent } from 'react';
import { FAMILIES } from '../../lib/businessTypes';
import { INVESTOR_KINDS, investorForm, readInvestor, type Investor, type InvestorForm, type InvestorKind } from '../../lib/investors';
import { useSaveInvestor } from '../../lib/mutations';
import { showToast } from '../shared/Toast';

/** Leave `investor` out to add one. */
export const InvestorModal: FC<{ investor?: Investor; onClose: () => void }> = ({ investor, onClose }) => {
  const [form, setForm] = useState(() => investorForm(investor));
  const save = useSaveInvestor();
  const set = (changes: Partial<InvestorForm>) => setForm((f) => ({ ...f, ...changes }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !save.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, save.isPending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const read = readInvestor(form);
    if ('problem' in read) { showToast(read.problem); return; }
    save.mutate({ investor, input: read.input }, { onSuccess: onClose });
  };
  const number = { type: 'number', min: 0, step: 'any', inputMode: 'decimal' } as const;
  const title = investor ? 'Edit investor' : 'Add an investor';

  return (
    <>
      <div className="overlay" onClick={save.isPending ? undefined : onClose} />
      <form className="modal" role="dialog" aria-modal="true" aria-label={title} noValidate onSubmit={submit} style={{ maxHeight: 'calc(100vh - 80px)', overflowY: 'auto' }}>
        <div style={{ padding: '15px 18px 11px', fontSize: 15, fontWeight: 600 }}>{title}</div>
        <div className="debtForm">
          <label><span className="lbl">Name *</span><input autoFocus maxLength={80} value={form.name} onChange={(e) => set({ name: e.target.value })} /></label>
          <label>
            <span className="lbl">Kind *</span>
            <select className="q" value={form.kind} onChange={(e) => set({ kind: e.target.value as InvestorKind | '' })}>
              <option value="">Choose…</option>
              {INVESTOR_KINDS.map(([k, label]) => <option key={k} value={k}>{label}</option>)}
            </select>
          </label>
          <label><span className="lbl">Smallest ticket (₹ Cr)</span><input {...number} value={form.ticketMin} onChange={(e) => set({ ticketMin: e.target.value })} /></label>
          <label><span className="lbl">Largest ticket (₹ Cr)</span><input {...number} value={form.ticketMax} onChange={(e) => set({ ticketMax: e.target.value })} /></label>
          <div className="wide" role="group" aria-label="Industries">
            <span className="lbl">Industries (none ticked means not stated)</span>
            <div className="tickRow">
              {FAMILIES.map(([key, name]) => (
                <button
                  key={key} type="button" className="tick" aria-pressed={form.industries.includes(key)}
                  onClick={() => set({ industries: form.industries.includes(key) ? form.industries.filter((k) => k !== key) : [...form.industries, key] })}
                >{name}</button>
              ))}
            </div>
          </div>
          <label className="wide"><span className="lbl">Stages</span><input maxLength={120} value={form.stages} placeholder="e.g. growth, pre-IPO" onChange={(e) => set({ stages: e.target.value })} /></label>
          <label className="wide"><span className="lbl">Notes</span><input maxLength={300} value={form.notes} onChange={(e) => set({ notes: e.target.value })} /></label>
        </div>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn pri" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </>
  );
};
