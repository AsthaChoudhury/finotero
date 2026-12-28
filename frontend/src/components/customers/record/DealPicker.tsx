import { useEffect,type FC } from 'react';
import { fmtA } from '../../../types/pipeline';
import type { ApiDeal } from '../../../lib/queries';

export interface DealChoice { deal: ApiDeal; label: string; live: number; block: string | null }

/** Asks which deal a toolbar action is for, when the customer has several. */
export const DealPicker: FC<{
  title: string; choices: DealChoice[]; onPick: (deal: ApiDeal) => void; onClose: () => void;
}> = ({ title, choices, onPick, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  const first = choices.find((c) => !c.block)?.deal.id;
  return (
    <>
      <div className="overlay" onClick={onClose} />
      <div className="modal" role="dialog" aria-modal="true" aria-label={`${title}: choose a deal`} style={{ maxWidth: 440, padding: 18 }}>
        <div className="lbl">{title}</div>
        <div style={{ fontSize: 15, fontWeight: 600, margin: '2px 0 12px' }}>Which deal?</div>
        <div className="recPick">
          {choices.map(({ deal, label, live, block }) => (
            <button key={deal.id} type="button" disabled={!!block} autoFocus={deal.id === first} onClick={() => onPick(deal)}>
              <b>{label}</b>
              <span className="mono">{deal.amountRequested ? `₹${fmtA(deal.amountRequested)} Cr` : 'no amount'}</span>
              <span className="recPickNote">{block ?? `${live} live file${live === 1 ? '' : 's'}`}</span>
            </button>
          ))}
        </div>
        <button type="button" className="btn" style={{ marginTop: 12 }} onClick={onClose}>Cancel</button>
      </div>
    </>
  );
};
