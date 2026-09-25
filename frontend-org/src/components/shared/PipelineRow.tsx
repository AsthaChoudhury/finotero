import type { FC, ReactNode } from 'react';
import { stg } from '../../types/pipeline';
import { IconClock } from '../icons/icon';

export interface PipelineStep {
    label: string;
    variant?: 'go' | 'no' | 'default'; // matches .step / .step.go / .step.no
    onClick?: () => void;
}

interface PipelineRowProps {
    customerName: string;
    lenderName: string;
    status: string;
    subLine?: ReactNode;      // e.g. product · sanctioned date, or next action
    steps?: PipelineStep[];   // NEXT_STEPS buttons for this application's status
    rightBadge?: ReactNode;   // e.g. "12d" age pill, or due-in-Nd text
    rightValue?: ReactNode;   // e.g. fmtA(appVal(a))
    onOpenCustomer?: () => void;
    onOpenLender?: () => void;
    onOpenFile?: () => void;
    onSnooze?: () => void;
}

// Matches the `.hrow` markup shared, near-verbatim, by vHome()'s `wrow()`
// (waiting-on-money list) and `nrow()` (needs-you-today list) — the only
// real differences between those two are what goes in subLine/rightBadge.
export const PipelineRow: FC<PipelineRowProps> = ({
    customerName, lenderName, status, subLine, steps = [],
    rightBadge, rightValue, onOpenCustomer, onOpenLender, onOpenFile, onSnooze,
}) => {
    const s = stg(status);
    return (
        <div className="hrow" style={{ alignItems: 'flex-start', padding: '11px 15px' }}>
            <span className="stpill" style={{ color: s.c, background: s.c + '1A', width: 118, justifyContent: 'center', flex: '0 0 118px' }}>
                <i style={{ width: 6, height: 6, borderRadius: '50%', background: s.c }} />
                {s.short}
            </span>
            <div style={{ flex: 1, minWidth: 0 }} onClick={onOpenFile}>
                <div className="pairLine">
                    <button className="hname" title={customerName} onClick={(e) => { e.stopPropagation(); onOpenCustomer?.(); }}>
                        {customerName}
                    </button>
                    <span className="pairX">×</span>
                    <button className="hname lend" onClick={(e) => { e.stopPropagation(); onOpenLender?.(); }}>
                        {lenderName}
                    </button>
                </div>
                {subLine && <div className="hsub">{subLine}</div>}
                <div style={{ display: 'flex', gap: 5, marginTop: 7, flexWrap: 'wrap', alignItems: 'center' }}>
                    {steps.map((st, i) => (
                        <button
                            key={i}
                            className={`step${st.variant === 'go' ? ' go' : st.variant === 'no' ? ' no' : ''}`}
                            onClick={(e) => { e.stopPropagation(); st.onClick?.(); }}
                        >
                            {st.label}
                        </button>
                    ))}
                    {onSnooze && (
                        <button
                            className="quiet" title="Not today — hide until tomorrow" aria-label="Not today — hide until tomorrow"
                            onClick={(e) => { e.stopPropagation(); onSnooze(); }}
                        >
                            <IconClock />
                        </button>
                    )}
                </div>
            </div>
            {rightBadge}
            {rightValue && <span className="mono" style={{ width: 66, textAlign: 'right', fontWeight: 500, color: 'var(--gold)' }}>{rightValue}</span>}
        </div>
    );
};