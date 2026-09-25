import type { FC } from 'react';
import { MANDATE_ST } from '../../types/pipeline';

interface MandateSelectProps {
    status: string;
    compact?: boolean;
    onChange: (next: string) => void;
}

// Matches statusSel() as used by mandSel() — only the "manual" mandate
// states are selectable (Drafted is reached via an action, not the dropdown,
// per the HTML's comment), plus whichever state is currently set.
export const MandateSelect: FC<MandateSelectProps> = ({ status, compact, onChange }) => {
    const cur = status || 'pending';
    const m = MANDATE_ST.find((x) => x.id === cur) || MANDATE_ST[0];
    const opts = MANDATE_ST.filter((x) => x.manual || x.id === cur);
    return (
        <select
            className="q"
            title="Set by hand — Drafted and the final step come from the buttons"
            value={cur}
            style={{
                color: m.c,
                fontSize: compact ? '10.5px' : '12.5px',
                fontWeight: 500,
                padding: compact ? '1px 2px' : '3px 4px',
            }}
            onChange={(e) => onChange(e.target.value)}
        >
            {opts.map((x) => (
                <option key={x.id} value={x.id}>{compact ? x.s : x.n}</option>
            ))}
        </select>
    );
};