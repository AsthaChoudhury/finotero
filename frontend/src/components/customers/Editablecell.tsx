import { useState, type FC } from 'react';
import { fmtA, fmtD } from '../../types/pipeline';

interface EditableCellProps {
    value: string | number | null;
    type?: 'text' | 'num' | 'date';
    placeholder?: string;
    muted?: boolean;
    width?: number;
    disabled?: boolean;
    onCommit: (next: string) => void;
}

export const EditableCell: FC<EditableCellProps> = ({
    value, type = 'text', placeholder = '—', muted, width, disabled, onCommit,
}) => {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState(String(value ?? ''));

    const has = !(value === '' || value == null);
    const display =
        type === 'date' ? (has ? fmtD(value as string) : placeholder)
            : type === 'num' ? fmtA(value as number)
                : has ? String(value) : placeholder;

    const empty = !has && placeholder === '';

    if (editing && !disabled) {
        return (
            <input
                autoFocus
                className="qin"
                type={type === 'num' ? 'number' : type === 'date' ? 'date' : 'text'}
                value={draft}
                style={width ? { width } : undefined}
                onChange={(e) => setDraft(e.target.value)}
                onBlur={() => { setEditing(false); onCommit(draft); }}
                onKeyDown={(e) => {
                    if (e.key === 'Enter') { setEditing(false); onCommit(draft); }
                    if (e.key === 'Escape') setEditing(false);
                }}
            />
        );
    }

    return (
        <span
            className={`cell${type === 'num' ? ' mono' : ''}${empty ? ' emptycell' : ''}`}
            tabIndex={disabled ? undefined : 0}
            onClick={() => {
                if (disabled) return;
                setDraft(String(value ?? ''));
                setEditing(true);
            }}
            onKeyDown={(e) => {
                if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    setDraft(String(value ?? ''));
                    setEditing(true);
                }
            }}
            style={{ color: !has ? 'var(--dim)' : muted ? 'var(--mut)' : 'inherit', cursor: disabled ? 'default' : undefined }}
        >
            {display}
        </span>
    );
};