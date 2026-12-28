import type { FC } from 'react';

interface Props {
  name: string;
  on: boolean;
  big?: boolean;
  /** True until the user's stars have loaded. */
  disabled?: boolean;
  onToggle: () => void;
}

export const StarButton: FC<Props> = ({ name, on, big, disabled, onToggle }) => (
  <button
    type="button"
    className={`fxStar${on ? ' on' : ''}${big ? ' big' : ''}`}
    aria-pressed={on}
    aria-label={`Star ${name}`}
    title={on ? 'Starred. Click to unstar' : 'Star this customer'}
    disabled={disabled}
    onClick={(e) => { e.stopPropagation(); onToggle(); }}
  >
    {on ? '★' : '☆'}
  </button>
);
