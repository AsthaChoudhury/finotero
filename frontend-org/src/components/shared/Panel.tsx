import type { FC, ReactNode } from 'react';

interface PanelProps {
    title?: ReactNode;   // right-aligned extras go in `headerExtra`
    headerExtra?: ReactNode;
    className?: string;  // e.g. 'newPanel'
    children: ReactNode;
}

// Matches the '<div class="panel">...<h3>...' pattern repeated throughout
// vHome/vLenders/vProd in the HTML.
export const Panel: FC<PanelProps> = ({ title, headerExtra, className, children }) => (
    <div className={`panel${className ? ' ' + className : ''}`}>
        {title && (
            <h3 style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>
                {title}
                {headerExtra && <span style={{ marginLeft: 'auto', display: 'flex', gap: 9, alignItems: 'center' }}>{headerExtra}</span>}
            </h3>
        )}
        {children}
    </div>
);