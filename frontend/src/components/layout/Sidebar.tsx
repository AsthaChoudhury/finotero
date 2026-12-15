import { Fragment, useEffect, useRef, useState, type FC, type ReactElement } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

const I = {
    home: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 9.5 12 3l9 6.5V21H3z" /><path d="M9 21v-7h6v7" /></svg>,
    cols: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x={3} y={3} width={5} height={18} rx={1} /><rect x={10} y={3} width={5} height={12} rx={1} /><rect x={17} y={3} width={5} height={8} rx={1} /></svg>,
    rows: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x={3} y={4} width={18} height={5} rx={1} /><rect x={3} y={15} width={18} height={5} rx={1} /></svg>,
    bank: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 21h18M4 18h16M6 18V9m4 9V9m4 9V9m4 9V9M2 9l10-6 10 6z" /></svg>,
    file: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6" /></svg>,
    clock: <svg aria-hidden="true" width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx={12} cy={12} r={9} /><path d="M12 7v5l3 2" /></svg>,
    box: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M3 8.5 12 4l9 4.5v7L12 20l-9-4.5z" /><path d="M3 8.5 12 13l9-4.5M12 13v7" /></svg>,
    ren: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M21 12a9 9 0 1 1-2.6-6.4" /><path d="M21 3v6h-6" /></svg>,
    gear: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><circle cx={12} cy={12} r={3.2} /><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.9 19.4a1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0-1.1-2.7H2a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 3.7 7.9a1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 2.7-1.1V2a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.7 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H22a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1.3z" /></svg>,
    side: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><rect x={3} y={4} width={18} height={16} rx={2} /><path d="M9 4v16" /></svg>,
    dl: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M12 3v12m0 0 4-4m-4 4-4-4M4 19h16" /></svg>,
    out: <svg aria-hidden="true" width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H4" /></svg>,
    dots: <svg aria-hidden="true" width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6}><circle cx={5} cy={12} r={1.4} /><circle cx={12} cy={12} r={1.4} /><circle cx={19} cy={12} r={1.4} /></svg>,
    x: <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}><path d="M6 6l12 12M18 6L6 18" /></svg>,
};

interface NavItemConfig {
    to: string;
    label: string;
    icon: ReactElement;
    group?: 'Library' | 'Admin';
    primary?: boolean;
    adminOnly?: boolean;
    alsoActivePrefixes?: string[];
}

const NAV_ITEMS: NavItemConfig[] = [
    { to: '/home', label: 'Overview', icon: I.home, primary: true },
    { to: '/customers', label: 'Customers', icon: I.rows, primary: true },
    { to: '/deals', label: 'Deals', icon: I.cols, primary: true, alsoActivePrefixes: ['/file/'] },
    { to: '/reminders', label: 'Reminders', icon: I.clock, primary: true },
    { to: '/analytics', label: 'Analytics', icon: I.cols, primary: true },
    { to: '/lenders', label: 'Lenders', icon: I.bank, group: 'Library' },
    { to: '/documents', label: 'Documents', icon: I.file },
    { to: '/leads', label: 'Leads', icon: I.rows },
    { to: '/products', label: 'Products', icon: I.box },
    { to: '/renewals', label: 'Renewals', icon: I.ren },
    { to: '/team', label: 'Team', icon: I.rows, group: 'Admin', adminOnly: true },
    { to: '/settings', label: 'Settings', icon: I.gear },
];

const isItemActive = (pathname: string, item: NavItemConfig): boolean =>
    pathname === item.to ||
    pathname.startsWith(`${item.to}/`) ||
    (item.alsoActivePrefixes?.some((prefix) => pathname.startsWith(prefix)) ?? false);

interface SidebarProps {
    isAdmin?: boolean;
    userName?: string;
    dueCount?: number;
    onExport?: () => void;
    onLogout?: () => void;
    collapsed?: boolean;
    onToggle?: () => void;
}

export const Sidebar: FC<SidebarProps> = ({
    isAdmin = true,
    userName,
    dueCount,
    onExport,
    onLogout,
    collapsed,
    onToggle,
}) => {
    const { pathname } = useLocation();
    const [moreOpenPath, setMoreOpenPath] = useState<string | null>(null);
    const moreOpen = moreOpenPath === pathname;
    const moreBtnRef = useRef<HTMLButtonElement>(null);
    const sheetRef = useRef<HTMLDivElement>(null);
    const firstMoreRef = useRef<HTMLAnchorElement>(null);
    const restoreTimerRef = useRef<number | null>(null);

    const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);
    const moreItems = visibleItems.filter((item) => !item.primary);
    const secondaryActive = moreItems.some((item) => isItemActive(pathname, item));

    const dismissWithRestore = () => {
        setMoreOpenPath(null);
        if (restoreTimerRef.current !== null) window.clearTimeout(restoreTimerRef.current);
        restoreTimerRef.current = window.setTimeout(() => {
            restoreTimerRef.current = null;
            moreBtnRef.current?.focus();
        }, 0);
    };

    useEffect(() => () => {
        if (restoreTimerRef.current !== null) window.clearTimeout(restoreTimerRef.current);
    }, []);

    useEffect(() => {
        if (!moreOpen) return;
        const focusTimer = window.setTimeout(() => {
            (firstMoreRef.current ?? sheetRef.current?.querySelector<HTMLElement>('button, a[href]'))?.focus();
        }, 0);
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.preventDefault();
                dismissWithRestore();
                return;
            }
            if (e.key === 'Tab' && sheetRef.current) {
                const focusables = Array.from(
                    sheetRef.current.querySelectorAll<HTMLElement>(
                        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
                    ),
                ).filter((el) => {
                    const style = getComputedStyle(el);
                    return style.display !== 'none' && style.visibility !== 'hidden';
                });
                if (!focusables.length) {
                    e.preventDefault();
                    return;
                }
                const first = focusables[0];
                const last = focusables[focusables.length - 1];
                const active = document.activeElement;
                if (!(active instanceof HTMLElement) || !sheetRef.current.contains(active)) {
                    e.preventDefault();
                    (e.shiftKey ? last : first).focus();
                } else if (e.shiftKey && active === first) {
                    e.preventDefault();
                    last.focus();
                } else if (!e.shiftKey && active === last) {
                    e.preventDefault();
                    first.focus();
                }
            }
        };
        window.addEventListener('keydown', onKey);
        return () => {
            window.clearTimeout(focusTimer);
            window.removeEventListener('keydown', onKey);
        };
    }, [moreOpen]);

    const renderNavLink = (item: NavItemConfig) => {
        const badge = item.to === '/reminders' && dueCount && dueCount > 0 ? dueCount : null;
        return (
            <NavLink
                key={item.to}
                to={item.to}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={({ isActive }) => {
                    const active = isActive || (item.alsoActivePrefixes?.some((p) => pathname.startsWith(p)) ?? false);
                    return `rb ${item.primary ? 'rb-primary' : 'rb-secondary'}${active ? ' on' : ''}`;
                }}
            >
                {item.icon}
                <span className="tx">{item.label}</span>
                {badge !== null && <span className="nb due36 mono">{badge}</span>}
            </NavLink>
        );
    };

    return (
        <>
            <nav className={`rail${collapsed ? ' mini' : ''}`} aria-label="Main navigation">
                <div className="railHead">
                    <NavLink to="/home" className="brand" title="Finotero" aria-label="Finotero">
                        <span className="tx">Finotero</span>
                    </NavLink>
                    {onToggle && (
                        <button
                            type="button"
                            className="railTog"
                            onClick={onToggle}
                            title={`${collapsed ? 'Show' : 'Hide'} sidebar (Ctrl/⌘ B)`}
                            aria-label={collapsed ? 'Show sidebar' : 'Hide sidebar'}
                            aria-expanded={!collapsed}
                        >
                            {I.side}
                        </button>
                    )}
                </div>

                {visibleItems.map((item) => (
                    <Fragment key={item.to}>
                        {item.group && <div className="nav-group-label">{item.group}</div>}
                        {renderNavLink(item)}
                    </Fragment>
                ))}

                <button
                    ref={moreBtnRef}
                    type="button"
                    className={`rb fxMoreBtn${secondaryActive ? ' on' : ''}`}
                    aria-haspopup="dialog"
                    aria-expanded={moreOpen}
                    aria-controls="fxMoreSheet"
                    onClick={() => setMoreOpenPath(pathname)}
                >
                    {I.dots}
                    <span className="tx">More</span>
                </button>

                <div className="railFoot">
                    {userName && !collapsed && (
                        <div className="railUser">
                            {userName} · {isAdmin ? 'Admin' : 'Agent'}
                        </div>
                    )}
                    <button
                        type="button"
                        className="rb"
                        onClick={onExport}
                        title={collapsed ? 'Export Excel' : undefined}
                        aria-label={collapsed ? 'Export Excel' : undefined}
                    >
                        {I.dl}
                        <span className="tx">Export Excel</span>
                    </button>
                    <button
                        type="button"
                        className="rb"
                        onClick={onLogout}
                        title={collapsed ? 'Log out' : undefined}
                        aria-label={collapsed ? 'Log out' : undefined}
                    >
                        {I.out}
                        <span className="tx">Log out</span>
                    </button>
                </div>
            </nav>

            {moreOpen && (
                <div id="fxMore">
                    <div className="overlay fxMoreScrim" onClick={dismissWithRestore} />
                    <div
                        ref={sheetRef}
                        id="fxMoreSheet"
                        className="fxMoreSheet"
                        role="dialog"
                        aria-modal="true"
                        aria-label="More pages"
                    >
                        <div className="fxMoreHead">
                            <b>More</b>
                            <button
                                type="button"
                                className="lnk fxMoreX"
                                aria-label="Close"
                                title="Close"
                                onClick={dismissWithRestore}
                            >
                                {I.x}
                            </button>
                        </div>
                        <div className="fxMoreList">
                            {moreItems.map((item, idx) => (
                                <NavLink
                                    key={item.to}
                                    ref={idx === 0 ? firstMoreRef : undefined}
                                    to={item.to}
                                    onClick={() => setMoreOpenPath(null)}
                                    className={({ isActive }) => `rb fxMoreItem${isActive ? ' on' : ''}`}
                                >
                                    {item.icon}
                                    <span className="tx">{item.label}</span>
                                </NavLink>
                            ))}
                        </div>
                        <div className="fxMoreFoot">
                            {userName && (
                                <div className="railUser">
                                    {userName} · {isAdmin ? 'Admin' : 'Agent'}
                                </div>
                            )}
                            <button
                                type="button"
                                className="rb"
                                onClick={() => {
                                    setMoreOpenPath(null);
                                    onExport?.();
                                }}
                            >
                                {I.dl}
                                <span className="tx">Export Excel</span>
                            </button>
                            <button
                                type="button"
                                className="rb"
                                onClick={() => {
                                    setMoreOpenPath(null);
                                    onLogout?.();
                                }}
                            >
                                {I.out}
                                <span className="tx">Log out</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
};

export default Sidebar;