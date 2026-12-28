import { useState, type FC, type ReactNode } from 'react';
import { axisTicks, type Slice } from '../../../lib/charts';

const Card: FC<{ title: string; note?: string; children: ReactNode }> = ({ title, note, children }) => (
  <figure className="chart"><figcaption>{title}</figcaption>{children}{note && <p>{note}</p>}</figure>
);

export interface Series { name: string; color: string; values: (number | null)[] }

const [W, H, LEFT, RIGHT, TOP, BOTTOM] = [420, 200, 48, 6, 10, 24];
const GAP = 2;

/** A bar with a rounded end, square where it meets zero. */
const barPath = (x: number, w: number, zero: number, end: number) => {
  const r = Math.min(4, w / 2, Math.abs(end - zero));
  const s = end < zero ? 1 : -1;
  return `M${x} ${zero}V${end + s * r}Q${x} ${end} ${x + r} ${end}H${x + w - r}Q${x + w} ${end} ${x + w} ${end + s * r}V${zero}Z`;
};

/** Grouped bars per year. Null when no series has a figure. */
export const YearBars: FC<{ title: string; note?: string; labels: string[]; series: Series[]; axis: (v: number) => string; format: (v: number) => string }> = ({
  title, note, labels, series, axis, format,
}) => {
  const [at, setAt] = useState<number | null>(null);
  const shown = series.filter((s) => s.values.some((v) => v != null));
  if (!shown.length) return null;
  const ticks = axisTicks(shown.flatMap((s) => s.values.flatMap((v) => v ?? [])));
  const [low, high] = [ticks[0], ticks[ticks.length - 1]];
  const y = (v: number) => TOP + ((high - v) / (high - low)) * (H - TOP - BOTTOM);
  const band = (W - LEFT - RIGHT) / labels.length;
  const width = Math.min(24, (band - 10) / shown.length - GAP);
  const text = (i: number) => shown.map((s) => `${s.name} ${s.values[i] == null ? 'not on file' : format(s.values[i])}`).join(', ');
  return (
    <Card title={title} note={note}>
      <div className="chartPlot" onMouseLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label={title}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={W - RIGHT} y1={y(t)} y2={y(t)} className={t === 0 ? 'zero' : undefined} />
              <text x={LEFT - 6} y={y(t) + 4} textAnchor="end">{axis(t)}</text>
            </g>
          ))}
          {labels.map((label, i) => {
            const left = LEFT + i * band;
            const start = left + (band - shown.length * (width + GAP) + GAP) / 2;
            return (
              <g key={label}>
                {shown.map((s, j) => (s.values[i] ? <path key={s.name} d={barPath(start + j * (width + GAP), width, y(0), y(s.values[i]))} style={{ fill: s.color }} /> : null))}
                <text x={left + band / 2} y={H - 7} textAnchor="middle">{label}</text>
                <rect
                  className="hit" x={left} y={TOP} width={band} height={H - TOP - BOTTOM} tabIndex={0} role="img" aria-label={`${label}: ${text(i)}`}
                  onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
                />
              </g>
            );
          })}
        </svg>
        {at != null && (
          <div className="chartTip" aria-hidden="true" style={{ left: `${Math.min(76, Math.max(24, ((LEFT + (at + 0.5) * band) / W) * 100))}%` }}>
            <b>{labels[at]}</b>
            {shown.map((s) => <div key={s.name}><i style={{ background: s.color }} />{s.name}<em>{s.values[at] == null ? '—' : format(s.values[at])}</em></div>)}
          </div>
        )}
      </div>
      {shown.length > 1 && <div className="chartKey">{shown.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>}
    </Card>
  );
};

/** One bar per row with its figure at the end. */
export const RowBars: FC<{ title: string; note?: string; rows: { label: string; value: number }[]; format: (v: number) => string }> = ({ title, note, rows, format }) => {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((r) => r.value));
  return (
    <Card title={title} note={note}>
      <div className="chartRows">
        {rows.map((r) => (
          <div key={r.label}><span>{r.label}</span><div><i style={{ width: `${max ? (r.value / max) * 100 : 0}%` }} /></div><b>{format(r.value)}</b></div>
        ))}
      </div>
    </Card>
  );
};

const R = 46;
const AROUND = 2 * Math.PI * R;

export const Donut: FC<{ title: string; slices: Slice[]; center: string; sub: string }> = ({ title, slices, center, sub }) => {
  const shown = slices.filter((s) => s.value > 0);
  const total = shown.reduce((n, s) => n + s.value, 0);
  if (!total) return null;
  const gap = shown.length > 1 ? 2 : 0;
  return (
    <Card title={title}>
      <div className="chartDonut">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          {shown.map((s, i) => {
            const length = (s.value / total) * AROUND;
            const start = (shown.slice(0, i).reduce((n, p) => n + p.value, 0) / total) * AROUND;
            return (
              <circle
                key={s.label} r={R} cx={60} cy={60} fill="none" stroke={s.color} strokeWidth={16} transform="rotate(-90 60 60)"
                strokeDasharray={`${Math.max(1, length - gap)} ${AROUND}`} strokeDashoffset={-start}
              ><title>{`${s.label}: ${s.value}`}</title></circle>
            );
          })}
          <text x={60} y={62} textAnchor="middle" className="big">{center}</text>
          <text x={60} y={76} textAnchor="middle">{sub}</text>
        </svg>
        <div>{shown.map((s) => <span key={s.label}><i style={{ background: s.color }} />{s.label} <b>{s.value}</b></span>)}</div>
      </div>
    </Card>
  );
};
