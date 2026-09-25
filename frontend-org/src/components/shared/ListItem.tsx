import type { FC, ReactNode } from 'react';

interface ListItemProps {
    leading?: ReactNode;  // e.g. a colored dot, or a date
    title: ReactNode;
    sub?: ReactNode;
    trailing?: ReactNode; // e.g. amount, days-until badge
    onClick?: () => void;
}

// Matches the `.li` rows used by the "Closest to closing", "Renewals",
// and "Your schedule" panels in vHome().
export const ListItem: FC<ListItemProps> = ({ leading, title, sub, trailing, onClick }) => (
    <div className="li" onClick={onClick}>
        {leading}
        <div style={{ flex: 1, minWidth: 0 }}>
            <div className="hname">{title}</div>
            {sub && <div className="hsub">{sub}</div>}
        </div>
        {trailing}
    </div>
);
