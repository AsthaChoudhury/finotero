import type { FC } from 'react';
import type { ApiApplication } from '../../../lib/queries';
import { lenderGlance } from '../../../lib/lenderRows';

export const LendersGlance: FC<{ applications: ApiApplication[] }> = ({ applications }) => {
  const tiles = lenderGlance(applications);
  if (!tiles.length) return null;
  return (
    <div className="panel">
      <h3>Lenders at a glance</h3>
      <div className="lendGlance">
        {tiles.map((t) => (
          <div key={t.key}><span>{t.label}</span><b>{t.value}</b>{t.note && <em>{t.note}</em>}</div>
        ))}
      </div>
    </div>
  );
};
