import type { FC } from 'react';
import type { Chosen, PitchSection } from '../../../lib/pitch';

interface Props { pick: Chosen; sections: PitchSection[]; canEdit: boolean; onOpen: () => void }

/** Overview: what the one-pager will say, at a glance. */
export const HighlightsPanel: FC<Props> = ({ pick, sections, canEdit, onOpen }) => (
  <div className="panel">
    <h3 style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
      <span>Highlights for lenders<span className="lendSub">{pick.mine ? 'chosen by the team' : 'not chosen yet; the main figures on file'}</span></span>
      <button type="button" className="btn gh" style={{ marginLeft: 'auto', fontSize: 11 }} onClick={onOpen}>{canEdit ? 'Choose in Financials' : 'See in Financials'}</button>
    </h3>
    {pick.tiles.length > 0 && (
      <div className="lendGlance">
        {pick.tiles.map((t) => <div key={t.key}><span>{t.label}</span><b>{t.big}{t.unit && ` ${t.unit}`}</b><em>{t.sub}</em></div>)}
      </div>
    )}
    {pick.points.length > 0 && <ul className="pitchPoints">{pick.points.map((p) => <li key={p.key}>{p.line}</li>)}</ul>}
    {!pick.tiles.length && !pick.points.length && (
      <div className="empty">{pick.mine ? 'Nothing is selected.' : 'No figures on file yet.'}{canEdit && ' Add a financial year, or type in what you know, under Financials.'}</div>
    )}
    {sections.length > 0 && (
      <div className="pitchSections">
        {sections.map((s, i) => <div key={i}><b>{s.title}</b><p>{s.lines}</p></div>)}
      </div>
    )}
  </div>
);
