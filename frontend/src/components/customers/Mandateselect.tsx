import type { FC } from 'react';
import { MANDATE_ST } from '../../types/pipeline';
import { StatusSelect } from '../shared/StatusSelect';

interface MandateSelectProps {
    status: string;
    compact?: boolean;
    disabled?: boolean;
    onChange: (next: string) => void;
}

export const MandateSelect: FC<MandateSelectProps> = ({ status, compact, disabled, onChange }) => (
    <StatusSelect
        status={status} list={MANDATE_ST} compact={compact} disabled={disabled} onChange={onChange}
        title="Set by hand — Drafted and the final step come from the buttons"
    />
);
