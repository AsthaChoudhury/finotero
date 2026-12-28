import { useEffect, useState, type FC, type FormEvent } from 'react';
import { suggestKeep } from '../../lib/dataQuality';
import { useMergeCompanies } from '../../lib/mutations';
import type { ApiApplication, ApiCompany, ApiDeal } from '../../lib/queries';
import { showToast } from '../shared/Toast';

interface Props {
  /** Two or more customers that look like one. They are merged two at a time. */
  companies: ApiCompany[];
  deals: ApiDeal[];
  files: ApiApplication[];
  onClose: () => void;
}

export const MergeModal: FC<Props> = ({ companies, deals, files, onClose }) => {
  const merge = useMergeCompanies();
  const [keepId, setKeepId] = useState(() => suggestKeep(companies, deals).id);
  const [pickedId, setPickedId] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !merge.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, merge.isPending]);

  const others = companies.filter((c) => c.id !== keepId);
  const keep = companies.find((c) => c.id === keepId)!;
  const gone = others.length === 1 ? others[0] : others.find((c) => c.id === pickedId);
  const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? '' : 's'}`;
  const size = (c: ApiCompany) => {
    const own = new Set(deals.filter((d) => d.companyId === c.id).map((d) => d.id));
    return `${count(own.size, 'deal')}, ${count(files.filter((f) => own.has(f.dealId)).length, 'lender file')}`;
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!gone || merge.isPending) return;
    merge.mutate({ targetId: keep.id, sourceId: gone.id }, {
      onSuccess: () => { showToast(`${gone.name} is now part of ${keep.name}`); onClose(); },
    });
  };

  return (
    <>
      <div className="overlay" onClick={merge.isPending ? undefined : onClose} />
      <form className="modal" role="dialog" aria-modal="true" aria-label="Merge customers" onSubmit={submit} style={{ maxHeight: 'calc(100vh - 80px)', overflowY: 'auto' }}>
        <div style={{ padding: '15px 18px 11px', fontSize: 15, fontWeight: 600 }}>Merge customers</div>
        <div className="mergeBody">
          <fieldset disabled={merge.isPending}>
            <legend>Keep</legend>
            {companies.map((c) => (
              <label key={c.id}>
                <input type="radio" name="merge-keep" autoFocus={c.id === keepId} checked={c.id === keepId} onChange={() => { setKeepId(c.id); setPickedId(null); }} />
                {c.name}<small>{size(c)}</small>
              </label>
            ))}
          </fieldset>
          {others.length > 1 && (
            <fieldset disabled={merge.isPending}>
              <legend>Merge into it</legend>
              {others.map((c) => (
                <label key={c.id}>
                  <input type="radio" name="merge-gone" checked={c.id === pickedId} onChange={() => setPickedId(c.id)} />
                  {c.name}<small>{size(c)}</small>
                </label>
              ))}
            </fieldset>
          )}
          {gone && (
            <>
              <p>
                Everything on <b>{gone.name}</b> moves to <b>{keep.name}</b>: deals, lender files, documents, notes, loans and messages.
                {' '}{gone.name === keep.name ? 'The other record' : `${gone.name} stays as a former name, and its own record`} is removed.
              </p>
              <p>Where both have the same document, the more complete one is kept. A loan typed on both will show twice, so check the debt schedule afterwards.</p>
              <p style={{ color: 'var(--red)' }}>This can't be undone from the app.</p>
            </>
          )}
        </div>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={merge.isPending} onClick={onClose}>Cancel</button>
          <button type="submit" className="btn pri" disabled={!gone || merge.isPending}>{merge.isPending ? 'Merging…' : 'Merge'}</button>
        </div>
      </form>
    </>
  );
};
