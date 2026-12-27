import { useRef, type FC, type KeyboardEvent } from 'react';
import { RECORD_TABS, type RecordTab } from '../../../lib/recordTabs';

interface Props {
  current: RecordTab;
  /** Shown after the label; zero is left out. */
  counts: Partial<Record<RecordTab, number>>;
  /** Height of the sticky page header the bar sits under. */
  top: number;
  onSelect: (tab: RecordTab) => void;
}

export const RecordTabs: FC<Props> = ({ current, counts, top, onSelect }) => {
  const startRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const select = (tab: RecordTab) => {
    onSelect(tab);
    // Scrolled down a long tab: start the next one from its top.
    const start = startRef.current;
    if (start && start.getBoundingClientRect().top < top) start.scrollIntoView({ block: 'start' });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = RECORD_TABS.length - 1;
    const i = RECORD_TABS.findIndex(([k]) => k === current);
    const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    barRef.current?.querySelectorAll('button')[next]?.focus();
    select(RECORD_TABS[next][0]);
  };

  return (
    <>
      {/* Zero-height marker; the negative margin cancels the parent's 14px gap. */}
      <div ref={startRef} style={{ scrollMarginTop: top, marginBottom: -14 }} />
      <div ref={barRef} className="recTabs" role="tablist" aria-label="Customer sections" style={{ top }} onKeyDown={onKeyDown}>
        {RECORD_TABS.map(([k, label]) => (
          <button
            key={k} type="button" role="tab" id={`rec-tab-${k}`} aria-controls="rec-tabpanel" aria-selected={k === current}
            tabIndex={k === current ? 0 : -1} className={k === current ? 'on' : undefined} onClick={() => select(k)}
          >
            {label}{counts[k] ? <i>{counts[k]}</i> : null}
          </button>
        ))}
      </div>
    </>
  );
};
