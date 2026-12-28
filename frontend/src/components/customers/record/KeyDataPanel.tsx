import { useState, type FC, type FormEvent } from 'react';
import { useSaveHighlights } from '../../../lib/mutations';
import {
  FACTS, FACT_MAX, GROUPS, MAX_OTHERS, MAX_TOP, allItems, clearFact, isFactKey, saveFact, toggleItem, toggleTop,
  type Chosen, type FactForm, type Highlights, type PitchItem,
} from '../../../lib/pitch';
import type { ApiCompany } from '../../../lib/queries';
import { showToast } from '../../shared/Toast';
import { SectionsModal } from './SectionsModal';

interface Props {
  company: ApiCompany;
  /** What the figures on file support. */
  figures: PitchItem[];
  highlights: Highlights;
  pick: Chosen;
  canEdit: boolean;
  /** Left out when there is no deal to ask for. */
  onOnePager?: () => void;
}

const newId = () => `o${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

/** Cards for everything that can go on the one-pager. Tap one to select it; the star puts it on top. */
export const KeyDataPanel: FC<Props> = ({ company, figures, highlights, pick, canEdit, onOnePager }) => {
  const [editing, setEditing] = useState<{ key: string; form: FactForm } | null>(null);
  const [sections, setSections] = useState(false);
  const save = useSaveHighlights(company.id);
  const items = allItems(figures, highlights);
  const top = new Set(pick.tiles.map((x) => x.key));
  const on = new Set([...pick.tiles, ...pick.points].map((x) => x.key));

  const star = (key: string) => save.mutate((h) => {
    const next = toggleTop(allItems(figures, h), h, key);
    if (!next) showToast(`${MAX_TOP} are already on top. Take the star off one first.`);
    return next;
  });
  const edit = (key: string) => {
    const f = isFactKey(key) ? highlights.facts[key] : highlights.others.find((o) => o.id === key);
    setEditing({ key, form: { label: highlights.others.find((o) => o.id === key)?.label ?? '', text: f?.text ?? '', big: f?.big ?? '' } });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!editing || save.isPending) return;
    if (!editing.form.text.trim()) { showToast('Type what to say first'); return; }
    save.mutate((h) => saveFact(allItems(figures, h), h, editing.key, editing.form), { onSuccess: () => setEditing(null) });
  };
  const clear = (key: string) => save.mutate((h) => clearFact(allItems(figures, h), h, key), { onSuccess: () => setEditing(null) });

  const form = () => {
    const { key, form: f } = editing!;
    const known = FACTS.find(([k]) => k === key);
    const set = (change: Partial<FactForm>) => setEditing({ key, form: { ...f, ...change } });
    return (
      <form key={key} className="pitchCard edit" onSubmit={submit} onKeyDown={(e) => { if (e.key === 'Escape') setEditing(null); }}>
        {known ? <span>{known[1]}</span> : (
          <input aria-label="Label" maxLength={FACT_MAX.label} placeholder="Label, e.g. Channel partners" value={f.label} onChange={(e) => set({ label: e.target.value })} />
        )}
        <input autoFocus aria-label="What to say" maxLength={FACT_MAX.text} placeholder={known?.[2] ?? 'What to say'} value={f.text} onChange={(e) => set({ text: e.target.value })} />
        <input aria-label="Short figure for the top" maxLength={FACT_MAX.big} placeholder={`Short figure for the top, e.g. ${known?.[3] || '₹12 Cr'} (optional)`} value={f.big} onChange={(e) => set({ big: e.target.value })} />
        <footer>
          <button type="submit" className="btn pri" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</button>
          <button type="button" className="btn gh" disabled={save.isPending} onClick={() => setEditing(null)}>Cancel</button>
          {items.some((x) => x.key === key) && <button type="button" className="lnk" disabled={save.isPending} onClick={() => clear(key)}>Remove</button>}
        </footer>
      </form>
    );
  };

  const card = (x: PitchItem) => {
    if (editing?.key === x.key) return form();
    const picked = on.has(x.key);
    const starred = top.has(x.key);
    return (
      <div key={x.key} className={`pitchCard${starred ? ' star' : picked ? ' on' : ''}`}>
        <button type="button" className="pitchPick" aria-pressed={picked} disabled={!canEdit} title={x.line} onClick={() => save.mutate((h) => toggleItem(allItems(figures, h), h, x.key))}>
          <span>{x.label}{picked && <i aria-hidden="true">✓</i>}</span>
          {x.big && <b>{x.big}{x.unit && <small> {x.unit}</small>}</b>}
          <em>{x.sub}</em>
        </button>
        <footer>
          <small>{x.source || 'typed in by us'}</small>
          {canEdit && !x.source && <button type="button" className="lnk" aria-label={`Edit ${x.label}`} onClick={() => edit(x.key)}>Edit</button>}
          {canEdit && x.big && (
            <button
              type="button" className={`pitchStar${starred ? ' on' : ''}`} aria-pressed={starred} aria-label={`${x.label} on top of the one-pager`}
              title={starred ? 'On top of the one-pager. Tap to make it a key highlight' : `Put this on top of the one-pager (up to ${MAX_TOP})`} onClick={() => star(x.key)}
            >
              ★
            </button>
          )}
        </footer>
      </div>
    );
  };
  const add = (key: string, label: string, hint: string) => (
    <button key={key} type="button" className="pitchCard add" onClick={() => edit(key)}><span>{label}</span><b>+ Add</b><em>{hint}</em></button>
  );
  const addingOther = editing && !isFactKey(editing.key) && !highlights.others.some((o) => o.id === editing.key);

  return (
    <div className="panel">
      <h3 style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 9 }}>
        <span>Key data for lenders<span className="lendSub">{canEdit ? `tap a card to select it · ★ puts it on top of the one-pager (up to ${MAX_TOP})` : 'chosen by the team'}</span></span>
        <span style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
          <button type="button" className="btn gh" style={{ fontSize: 11 }} disabled={!canEdit && !highlights.sections.length} onClick={() => setSections(true)}>
            Your own sections{highlights.sections.length > 0 && ` · ${highlights.sections.length}`}
          </button>
          {onOnePager && <button type="button" className="btn gh" style={{ fontSize: 11 }} onClick={onOnePager}>One-pager</button>}
        </span>
      </h3>
      <div className="pitchNow">
        <b>On the one-pager:</b>
        {pick.tiles.map((x) => <span key={x.key} className="star">★ {x.label}</span>)}
        {pick.points.map((x) => <span key={x.key}>{x.label}</span>)}
        {!on.size && 'nothing selected'}
        {!pick.mine && on.size > 0 && <em>Nobody has chosen yet, so the main figures are used.</em>}
        {pick.fresh > 0 && <em>{pick.fresh} new since the last choice, already added.</em>}
      </div>
      {GROUPS.map(([group, label]) => {
        const own = items.filter((x) => x.group === group);
        if (!own.length && (group !== 'know' || !canEdit)) return null;
        return (
          <section key={group} className="pitchGroup">
            <h4>{label}</h4>
            <div>
              {group !== 'know' ? own.map(card) : (
                <>
                  {FACTS.map(([key, name, hint]) => {
                    const x = own.find((i) => i.key === key);
                    if (x) return card(x);
                    return canEdit && (editing?.key === key ? form() : add(key, name, hint));
                  })}
                  {own.filter((x) => !isFactKey(x.key)).map(card)}
                  {canEdit && (addingOther ? form() : highlights.others.length < MAX_OTHERS && (
                    <button type="button" className="pitchCard add" onClick={() => edit(newId())}><span>Anything else</span><b>+ Add</b><em>e.g. channel partners, awards, certifications</em></button>
                  ))}
                </>
              )}
            </div>
          </section>
        );
      })}
      {sections && <SectionsModal company={company} saved={highlights.sections} canEdit={canEdit} onClose={() => setSections(false)} />}
    </div>
  );
};
