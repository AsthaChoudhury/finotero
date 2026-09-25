import type { FC } from 'react';

interface StatusOption { id: string; n: string; s: string; c: string; manual?: boolean }

interface StatusSelectProps {
    status: string;
    list: StatusOption[];
    compact?: boolean;
    title?: string;
    onChange: (next: string) => void;
}

// Matches statusSel() — the generic status-dropdown pattern the HTML reuses
// for both mandSel() (MANDATE_ST) and agrSel() (LAGR_ST): only the "manual"
// states are selectable, plus whichever state is currently set (the
// in-between states are reached via an action button, not the dropdown).
export const StatusSelect: FC<StatusSelectProps> = ({ status, list, compact, title, onChange }) => {
    const cur = status || list[0]?.id;
    const m = list.find((x) => x.id === cur) || list[0];
    const opts = list.filter((x) => x.manual || x.id === cur);
    return (
        <select
            className="q"
            title={title}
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