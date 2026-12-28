import { useRef, type KeyboardEvent } from 'react';

interface Props<T extends string> {
  tabs: readonly (readonly [T, string])[];
  current: T;
  /** Shown after the label; zero is left out. */
  counts: Partial<Record<T, number>>;
  /** Height of the sticky page header the bar sits under. */
  top: number;
  onSelect: (tab: T) => void;
}

export const RecordTabs = <T extends string>({ tabs, current, counts, top, onSelect }: Props<T>) => {
  const startRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);

  const select = (tab: T) => {
    onSelect(tab);
    // Scrolled down a long tab: start the next one from its top.
    const start = startRef.current;
    if (start && start.getBoundingClientRect().top < top) start.scrollIntoView({ block: 'start' });
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const last = tabs.length - 1;
    const i = tabs.findIndex(([k]) => k === current);
    const next = { ArrowRight: i === last ? 0 : i + 1, ArrowLeft: i === 0 ? last : i - 1, Home: 0, End: last }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    barRef.current?.querySelectorAll('button')[next]?.focus();
    select(tabs[next][0]);
  };

  return (
    <>
      {/* Zero-height marker; the negative margin cancels the parent's 14px gap. */}
      <div ref={startRef} style={{ scrollMarginTop: top, marginBottom: -14 }} />
      <div ref={barRef} className="recTabs" role="tablist" aria-label="Customer sections" style={{ top }} onKeyDown={onKeyDown}>
        {tabs.map(([k, label]) => (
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
