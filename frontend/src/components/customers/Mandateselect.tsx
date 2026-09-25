import type { FC } from 'react';
import { MANDATE_ST } from '../../types/pipeline';
import { StatusSelect } from '../shared/StatusSelect';

interface MandateSelectProps {
    status: string;
    compact?: boolean;
    onChange: (next: string) => void;
}

// Thin wrapper around the generic StatusSelect, kept so existing call sites
// (Customer.tsx) don't need to change. Matches mandSel() in the HTML.
export const MandateSelect: FC<MandateSelectProps> = ({ status, compact, onChange }) => (
    <StatusSelect
        status={status} list={MANDATE_ST} compact={compact} onChange={onChange}
        title="Set by hand — Drafted and the final step come from the buttons"
    />
);
