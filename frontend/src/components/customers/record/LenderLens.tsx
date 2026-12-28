import type { FC } from 'react';
import { lenderLens, type Financials } from '../../../lib/financials';

/** The few figures a lender checks first. Hidden until there is a year on file. */
export const LenderLens: FC<{ fin: Financials; emi: number | null; onOpen: () => void }> = ({ fin, emi, onOpen }) => {
  const tiles = lenderLens(fin, emi);
  if (!tiles.length) return null;
  return (
    <div className="panel">
      <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        What a lender will look at
        <button type="button" className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={onOpen}>All financials</button>
      </h3>
      <div className="lendGlance">
        {tiles.map((t) => (
          <div key={t.key} className={t.warn ? 'finWarn' : undefined}>
            <span>{t.label}{t.warn && <i>Look</i>}</span><b>{t.value}</b><em>{t.note}</em>
          </div>
        ))}
      </div>
    </div>
  );
};
