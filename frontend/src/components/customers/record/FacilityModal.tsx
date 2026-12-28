import { useEffect, useState, type FC, type FormEvent, type InputHTMLAttributes } from 'react';
import { facilityForm, readFacility, type FacilityForm } from '../../../lib/debt';
import { useSaveFacility } from '../../../lib/mutations';
import type { ApiCompanyFacility, ApiLender } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';

const TYPES = ['Term loan', 'Working capital term loan', 'Cash credit', 'Overdraft', 'Loan against property', 'Equipment loan', 'Bank guarantee', 'Letter of credit', 'Unsecured loan'];

interface Props {
  companyId: string;
  companyName: string;
  /** The loan to change; left out when adding one. */
  facility?: ApiCompanyFacility;
  lenders: ApiLender[];
  onClose: () => void;
}

export const FacilityModal: FC<Props> = ({ companyId, companyName, facility, lenders, onClose }) => {
  const [form, setForm] = useState(() => facilityForm(facility));
  const save = useSaveFacility(companyId);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !save.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, save.isPending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const read = readFacility(form);
    if ('problem' in read) { showToast(read.problem); return; }
    save.mutate({ id: facility?.id, input: read.input }, { onSuccess: onClose });
  };

  const field = (key: keyof FacilityForm, label: string, props: InputHTMLAttributes<HTMLInputElement> = {}, className?: string) => (
    <label className={className}>
      <span className="lbl">{label}</span>
      <input value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...props} />
    </label>
  );
  const number = { type: 'number', min: 0, step: 'any', inputMode: 'decimal' } as const;
  const title = facility ? 'Edit loan' : 'Add a loan';

  return (
    <>
      <div className="overlay" onClick={save.isPending ? undefined : onClose} />
      <form className="modal" role="dialog" aria-modal="true" aria-label={`${title} for ${companyName}`} noValidate onSubmit={submit} style={{ maxHeight: 'calc(100vh - 80px)', overflowY: 'auto' }}>
        <div style={{ padding: '15px 18px 11px' }}>
          <div className="lbl">{title}</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{companyName}</div>
        </div>
        <div className="debtForm">
          {field('lender', 'Lender *', { list: 'facility-lenders', maxLength: 120, autoFocus: true })}
          {field('type', 'Facility', { list: 'facility-types', maxLength: 80, placeholder: 'e.g. Term loan' })}
          {field('sanctioned', 'Sanctioned (₹ Cr)', number)}
          {field('outstanding', 'Outstanding (₹ Cr)', number)}
          {field('emi', 'EMI a month (₹ Cr)', { ...number, placeholder: '1 lakh = 0.01' })}
          {field('rate', 'Rate (% a year)', { ...number, max: 100 })}
          {field('tenorMonths', 'Tenor (months)', { ...number, min: 1, step: 1, inputMode: 'numeric' })}
          {field('maturityDate', 'Ends on', { type: 'date' })}
          {field('security', 'Security', { maxLength: 300 }, 'wide')}
        </div>
        <datalist id="facility-lenders">{lenders.map((l) => <option key={l.id} value={l.name} />)}</datalist>
        <datalist id="facility-types">{TYPES.map((t) => <option key={t} value={t} />)}</datalist>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn pri" disabled={save.isPending || !form.lender.trim()}>{save.isPending ? 'Saving…' : 'Save'}</button>
        </div>
      </form>
    </>
  );
};
