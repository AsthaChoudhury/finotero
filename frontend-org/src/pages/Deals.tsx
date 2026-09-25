import { useMemo, useState, type FC } from 'react';
import { STAGES, fmtA, isSettled } from '../types/pipeline';
import { IconSpark, IconRefresh, IconPlus } from '../components/icons/icon';
import type { Application } from '../types/customer';
import { CommonActions } from '../components/shared/CommonActions';

// TODO: replace with real shared data — Customers/Deals need one data
// source (`GET /api/applications` with the customer embedded or joined)
// once the backend exists. Empty for now, no fabricated deals.
interface DealApp extends Application {
    customerName: string;
}

const ageOf = (a: DealApp): number => {
    const ref = a.stageAt || a.loginDate;
    if (!ref) return 0;
    return Math.floor((Date.now() - new Date(ref).getTime()) / 86400000);
};

// Post-lender stages only — pre-lender stages (meeting/mandate/docs) have
// no money conversation yet, and are covered on Customers instead.
const cols = STAGES.slice(3);

const MIN_VAL_TABS: [number, string][] = [[0, 'All'], [1, '≥ 1 Cr'], [5, '≥ 5 Cr'], [25, '≥ 25 Cr']];

export const Deals: FC = () => {
    const [apps] = useState<DealApp[]>([]);
    const [minVal, setMinVal] = useState(0);
    const [dragId, setDragId] = useState<string | null>(null);

    const val = (a: DealApp) => Number(a.sanctionedAmt || a.loggedAmt) || 0;

    const columns = useMemo(() => cols.map((s) => {
        let list = apps.filter((a) => a.status === s.id && val(a) >= minVal);
        // "Disbursed" only shows this-FY disbursements, matching the HTML —
        // once disbursements carry real dates this needs the same inFY() check.
        list = list.sort((a, b) => val(b) - val(a));
        const tot = list.reduce((sum, a) => sum + val(a), 0);
        return { stage: s, list, tot };
    }), [apps, minVal]);

    const handleDrop = (_stageId: string) => {
        // TODO: PATCH the application's status once the backend exists.
        // if (dragId) applyStatusChange(dragId, stageId);
        setDragId(null);
    };

    return (
        <>
            <div className="top">
                <div>
                    <h1>Deals</h1>
                    <div className="subT">Every file with a lender, by stage</div>
                </div>
                <div style={{ display: 'flex', gap: 9, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className="tabs">
                        {MIN_VAL_TABS.map(([v, label]) => (
                            <button key={v} className={`tab${minVal === v ? ' on' : ''}`} onClick={() => setMinVal(v)}>{label}</button>
                        ))}
                    </div>
                    <CommonActions />
                </div>
            </div>

            <div className="body">
                <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 9 }}>Drag any card to another column to move its stage</div>
                <div style={{ display: 'flex', gap: 12, overflowX: 'auto', paddingBottom: 12 }}>
                    {columns.map(({ stage: s, list, tot }) => (
                        <div
                            key={s.id} className="dcol"
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleDrop(s.id)}
                        >
                            <div className="dcolH">
                                <i style={{ width: 7, height: 7, borderRadius: '50%', background: s.c }} />
                                <span style={{ fontSize: 12, fontWeight: 600 }}>{s.short}</span>
                                <span className="mono" style={{ fontSize: 11, color: 'var(--dim)', marginLeft: 'auto' }}>
                                    {tot ? fmtA(tot) : list.length}
                                </span>
                            </div>
                            <div className="dcolB">
                                {list.map((a) => {
                                    const hi = val(a) >= 1;
                                    const age = ageOf(a);
                                    return (
                                        <div
                                            key={a.id} className={`deal${hi ? ' hi' : ''}`} draggable
                                            onDragStart={() => setDragId(a.id)}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, alignItems: 'baseline' }}>
                                                <button className="heroLink" title={a.customerName} style={{ fontSize: 12, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {a.customerName}
                                                </button>
                                                <span className="mono" style={{ fontSize: 12, fontWeight: 500, color: hi ? 'var(--gold)' : s.c }}>{fmtA(val(a))}</span>
                                            </div>
                                            <div style={{ marginTop: 4 }}>
                                                <button className="heroLink" style={{ fontSize: 12, color: 'var(--mut)', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block' }}>
                                                    {a.lender}
                                                </button>
                                            </div>
                                            <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 2 }}>
                                                {a.product}
                                                {!isSettled(a.status) && age > 7 && <> · <span style={{ color: 'var(--red)' }}>{age}d</span></>}
                                            </div>
                                        </div>
                                    );
                                })}
                                {!list.length && <div style={{ fontSize: 11, color: '#C9CFD8', textAlign: 'center', padding: '12px 4px' }}>—</div>}
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </>
    );
};

export default Deals;