import { useState, type FC } from 'react';
import { DECLINE_REASONS, reasonLabel } from '../../lib/lenderPolicy';
import { strOrNull, useSetDecline } from '../../lib/mutations';
import type { ApiApplication } from '../../lib/queries';

/** Why a lender said no, ticked on a rejected file. Lender match reads these for other customers. */
export const DeclineReasons: FC<{ app: ApiApplication; canEdit: boolean }> = ({ app, canEdit }) => {
  const save = useSetDecline(app.id);
  /** What is on screen until the last save settles, so a quick second tick builds on the first. */
  const [draft, setDraft] = useState<{ reasons: string[]; note: string | null } | null>(null);
  const { reasons: picked, note } = draft ?? { reasons: app.declineReasons, note: app.declineNote };
  const send = (next: { reasons: string[]; note: string | null }) => {
    setDraft(next);
    save.mutate(next, { onSettled: () => setDraft(null) });
  };
  if (!canEdit) {
    if (!picked.length) return null;
    return <p className="declSaid">Declined on: {picked.map(reasonLabel).join(', ')}{note ? `. ${note}` : ''}</p>;
  }
  const toggle = (key: string) => {
    const reasons = picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key];
    send({ reasons, note: reasons.length ? note : null });
  };
  return (
    <div className="decl" role="group" aria-label={`Why ${app.lenderName ?? 'the lender'} declined`}>
      <span className="lbl">Why they declined (tick all that apply)</span>
      <div className="tickRow">
        {DECLINE_REASONS.map(([key, label]) => (
          <button key={key} type="button" className="tick" aria-pressed={picked.includes(key)} onClick={() => toggle(key)}>{label}</button>
        ))}
      </div>
      {picked.length > 0 && (
        <input
          key={note ?? ''} defaultValue={note ?? ''} maxLength={300} aria-label="More about why they declined" placeholder="Anything more, in a few words"
          onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onBlur={(e) => { const v = strOrNull(e.target.value.trim()); if (v !== note) send({ reasons: picked, note: v }); }}
        />
      )}
    </div>
  );
};
