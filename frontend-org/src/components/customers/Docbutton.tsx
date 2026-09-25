import type { FC } from 'react';

interface DocButtonProps {
    need: number;
    inHand: number;
    queryCount: number;
    hasOutstanding: boolean; // pending + query > 0
    onClick: () => void;
}

// Matches docBtn() — a small progress bar + "received/needed" count that
// opens the full document checklist for a customer or lender.
export const DocButton: FC<DocButtonProps> = ({ need, inHand, queryCount, hasOutstanding, onClick }) => {
    const pct = need ? Math.round((inHand / need) * 100) : 0;
    return (
        <button className="docBtn" onClick={onClick} title="Open the full record">
            <span className="docBar">
                <i style={{ width: `${pct}%`, background: hasOutstanding ? 'var(--teal)' : 'var(--gold)' }} />
            </span>
            <span className="mono" style={{ color: hasOutstanding ? 'var(--amber)' : 'var(--gold)' }}>
                {inHand}/{need}
            </span>
            {queryCount > 0 && <span className="mono" style={{ color: 'var(--red)' }}>{queryCount}q</span>}
        </button>
    );
};