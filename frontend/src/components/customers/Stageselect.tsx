import type { FC } from 'react';
import { PARKED, STAGES, stg } from '../../types/pipeline';

interface StageSelectProps {
    status: string;
    short?: boolean;
    disabled?: boolean;
    onChange: (next: string) => void;
}

export const StageSelect: FC<StageSelectProps> = ({ status, short, disabled, onChange }) => {
    const s = stg(status);
    return (
        <span className="st">
            <i style={{ background: s.c }} />
            <select
                className="q"
                value={status}
                disabled={disabled}
                style={{ color: s.c, fontWeight: 500 }}
                onChange={(e) => onChange(e.target.value)}
            >
                <optgroup label="Pipeline">
                    {STAGES.map((x) => (
                        <option key={x.id} value={x.id}>{short ? x.short : x.name}</option>
                    ))}
                </optgroup>
                <optgroup label="Parked">
                    {PARKED.map((x) => (
                        <option key={x.id} value={x.id}>{short ? x.short : x.name}</option>
                    ))}
                </optgroup>
            </select>
        </span>
    );
};