import { useEffect, useState, type FC, type FormEvent } from 'react';
import { useSaveHighlights } from '../../../lib/mutations';
import { MAX_SECTIONS, readSections, type PitchSection } from '../../../lib/pitch';
import type { ApiCompany } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';

interface Props { company: ApiCompany; saved: PitchSection[]; canEdit: boolean; onClose: () => void }

/** Headings with a few lines each, shown on both PDFs. */
export const SectionsModal: FC<Props> = ({ company, saved, canEdit, onClose }) => {
  const [rows, setRows] = useState(() => (saved.length ? saved : [{ title: '', lines: '' }]).map((s, id) => ({ ...s, id })));
  const save = useSaveHighlights(company.id);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !save.isPending) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose, save.isPending]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (save.isPending) return;
    const read = readSections(rows);
    if ('problem' in read) { showToast(read.problem); return; }
    save.mutate((h) => ({ ...h, sections: read.sections }), { onSuccess: onClose });
  };
  const set = (id: number, change: Partial<PitchSection>) => setRows(rows.map((r) => (r.id === id ? { ...r, ...change } : r)));

  return (
    <>
      <div className="overlay" onClick={save.isPending ? undefined : onClose} />
      <form className="modal finModal" role="dialog" aria-modal="true" aria-label={`Your own sections for ${company.name}`} noValidate onSubmit={submit}>
        <div style={{ padding: '15px 18px 11px' }}>
          <div className="lbl">Your own sections</div>
          <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{company.name}</div>
        </div>
        <div className="finScroll">
          <p className="finHint">A heading and a few lines each, such as “Order concentration” or “Why now”. They show on the one-pager for lenders and on the internal note.</p>
          {rows.map((r) => (
            <div key={r.id} className="pitchSection">
              <input aria-label="Heading" maxLength={80} placeholder="Heading" value={r.title} disabled={!canEdit} onChange={(e) => set(r.id, { title: e.target.value })} />
              <textarea aria-label="Lines" rows={3} maxLength={1500} placeholder="One point per line" value={r.lines} disabled={!canEdit} onChange={(e) => set(r.id, { lines: e.target.value })} />
              {canEdit && <button type="button" className="lnk" onClick={() => setRows(rows.filter((o) => o.id !== r.id))}>Remove</button>}
            </div>
          ))}
          {canEdit && rows.length < MAX_SECTIONS && (
            <button type="button" className="btn gh" style={{ margin: '0 18px 14px' }} onClick={() => setRows([...rows, { title: '', lines: '', id: Math.max(-1, ...rows.map((r) => r.id)) + 1 }])}>+ Add a section</button>
          )}
        </div>
        <div style={{ padding: '12px 18px', borderTop: '1px solid var(--line)', display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={onClose}>{canEdit ? 'Cancel' : 'Close'}</button>
          {canEdit && <button type="submit" className="btn pri" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>}
        </div>
      </form>
    </>
  );
};
