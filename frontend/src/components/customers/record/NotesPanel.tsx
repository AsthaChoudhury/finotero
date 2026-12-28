import { useCallback,useEffect,useRef,useState,type FC } from 'react';
import { errorMessage } from '../../../lib/api';
import { useAddCompanyNote,useDeleteCompanyNote,usePinCompanyNote } from '../../../lib/mutations';
import { MAX_PINNED,NOTE_MAX,type DealRemark } from '../../../lib/notes';
import { useCompanyNotes,type ApiCompanyNote } from '../../../lib/queries';
import { fmtD } from '../../../types/pipeline';
import { IconX } from '../../icons/icon';

interface Props {
  companyId: string;
  companyName: string;
  canEdit: boolean;
  remarks: DealRemark[];
  onClose: () => void;
}

/** Side panel with the customer's shared notes. Pinned ones also show under the name. */
export const NotesPanel: FC<Props> = ({ companyId, companyName, canEdit, remarks, onClose }) => {
  const notesQ = useCompanyNotes(companyId);
  const add = useAddCompanyNote(companyId);
  const pin = usePinCompanyNote(companyId);
  const remove = useDeleteCompanyNote(companyId);
  const [text, setText] = useState('');
  const [pinNew, setPinNew] = useState(false);
  const [opener] = useState(() => document.activeElement);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const notes = notesQ.data ?? [];
  const pinsFull = notes.filter((n) => n.pinned).length >= MAX_PINNED;
  const busy = pin.isPending || remove.isPending;
  const unsaved = !!text.trim();

  useEffect(() => {
    (textRef.current ?? closeRef.current)?.focus();
    return () => { if (opener instanceof HTMLElement) opener.focus(); };
  }, [opener]);

  const close = useCallback(() => {
    if (!unsaved || window.confirm('Close without saving this note?')) onClose();
  }, [unsaved, onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // A dialog opened over the panel closes first.
      if (e.key === 'Escape' && !document.querySelector('.modal')) close();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [close]);

  const save = () => add.mutate({ text: text.trim(), pinned: pinNew }, {
    onSuccess: () => { setText(''); setPinNew(false); textRef.current?.focus(); },
  });
  const onDelete = (n: ApiCompanyNote) => {
    if (window.confirm("Delete this note for everyone? This can't be undone from the app.")) remove.mutate(n.id);
  };

  return (
    <aside className="notes" aria-label={`Notes on ${companyName}`}>
      <div className="notesTop">
        <div>
          <b>Notes · {companyName}</b>
          <span>Shared with everyone who can see this customer. Pinned ones show under the name.</span>
        </div>
        <button ref={closeRef} type="button" className="btn gh" aria-label="Close notes" onClick={close}><IconX /></button>
      </div>

      {canEdit && (
        <form className="notesAdd" onSubmit={(e) => { e.preventDefault(); if (unsaved && !add.isPending) save(); }}>
          <textarea
            ref={textRef} className="q" rows={3} maxLength={NOTE_MAX} value={text} readOnly={add.isPending}
            aria-label="New note" placeholder={`An important point to remember about ${companyName}…`}
            onChange={(e) => setText(e.target.value)}
          />
          <div>
            <label><input type="checkbox" checked={pinNew} onChange={(e) => setPinNew(e.target.checked)} /> Pin under the name</label>
            <button type="submit" className="btn pri" disabled={!unsaved || add.isPending}>{add.isPending ? 'Adding…' : 'Add note'}</button>
          </div>
          {pinNew && pinsFull && <small>Two notes are already pinned. This replaces the one pinned longest ago.</small>}
        </form>
      )}

      <div className="notesList">
        {notesQ.isPending && <div className="empty">Loading notes…</div>}
        {notesQ.isError && !notesQ.data && (
          <div className="empty" style={{ color: 'var(--red)' }}>
            Couldn't load notes: {errorMessage(notesQ.error)}{' '}
            <button type="button" className="btn gh" onClick={() => notesQ.refetch()}>Retry</button>
          </div>
        )}
        {notesQ.data && !notes.length && <div className="empty">No notes yet.</div>}
        {notes.map((n) => (
          <article key={n.id} className={`note${n.pinned ? ' pinned' : ''}`}>
            <p>{n.text}</p>
            <footer>
              <span>{n.pinned && 'Pinned · '}{fmtD(n.createdAt)} · {n.authorName}</span>
              {canEdit && (
                <button type="button" className="lnk" disabled={busy} onClick={() => pin.mutate({ id: n.id, on: !n.pinned })}>
                  {n.pinned ? 'Unpin' : 'Pin'}
                </button>
              )}
              {n.canDelete && <button type="button" className="lnk" disabled={busy} onClick={() => onDelete(n)}>Delete</button>}
            </footer>
          </article>
        ))}
      </div>

      {remarks.length > 0 && (
        <details className="notesRemarks">
          <summary>Deal remarks</summary>
          {remarks.map((r) => <div key={r.id}>{r.label && <b>{r.label}</b>}<p>{r.text}</p></div>)}
        </details>
      )}
    </aside>
  );
};
