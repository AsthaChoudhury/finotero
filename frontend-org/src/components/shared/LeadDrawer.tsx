import { useState, type FC } from 'react';
import type { Lead, LeadChangeRequest } from '../../types/lead';
import { LEAD_STAGES } from '../../types/lead';

const LEAD_LABEL: Record<string, string> = {
    name: 'Name', phone: 'Phone', phone2: 'Alt phone', email: 'Email',
    company: 'Company', title: 'Job title', city: 'City', industry: 'Industry',
    website: 'Website', stage: 'Stage', note: 'Comment', nextAt: 'Follow up',
};

interface LeadDrawerProps {
    lead: Lead;
    isAdmin: boolean;
    canWork: boolean; // isAdmin || assigned to the current user
    pending: LeadChangeRequest[]; // pending requests for THIS lead
    history: LeadChangeRequest[]; // recent non-superseded requests for this lead
    onClose: () => void;
    onSave: (changes: Partial<Lead>, reason?: string) => void; // applies directly if admin, else queues a request
    onApprovePending: () => void;
    onRejectPending: () => void;
    onConvert: () => void;
}

// Matches leadPanel() — a modal sheet, not a full page. Every change an
// agent makes is proposed (queued as a LeadChangeRequest), not applied,
// unless the current user is an admin.
export const LeadDrawer: FC<LeadDrawerProps> = ({
    lead, isAdmin, canWork, pending, history, onClose, onSave, onApprovePending, onRejectPending, onConvert,
}) => {
    const [draft, setDraft] = useState<Partial<Lead>>({ ...lead });
    const [reason, setReason] = useState('');

    const pendOn = (k: string) => pending.find((r) => r.changes[k]);
    const set = (k: keyof Lead, v: string) => setDraft((prev) => ({ ...prev, [k]: v }));

    const field = (k: keyof Lead, type?: string) => {
        const pr = pendOn(k as string);
        return (
            <label style={{ fontSize: 11, color: 'var(--mut)', display: 'block', marginBottom: 9 }}>
                {LEAD_LABEL[k as string] || k}
                {pr && <span style={{ color: 'var(--amb)' }}> · {String(pr.changes[k as string].to).slice(0, 40)} awaiting approval</span>}
                <input
                    value={(draft[k] as string) || ''} type={type} disabled={!canWork}
                    onChange={(e) => set(k, e.target.value)}
                    style={{ width: '100%', marginTop: 3, fontSize: 12 }}
                />
            </label>
        );
    };

    const ro = (label: string, v?: string, href?: boolean) => !v ? null : (
        <div style={{ fontSize: 12, marginBottom: 5 }}>
            <span style={{ color: 'var(--dim)' }}>{label}</span>{' '}
            {href ? <a href={v} target="_blank" rel="noopener noreferrer" className="lnk">{v.slice(0, 54)}</a> : v}
        </div>
    );

    return (
        <div className="overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560 }}>
                <div style={{ padding: '18px 20px 6px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <div style={{ flex: 1 }}>
                        <h3 style={{ fontSize: 17 }}>{lead.name || 'Lead'}</h3>
                        <div style={{ fontSize: 11, color: 'var(--dim)' }}>
                            {[lead.title, lead.company].filter(Boolean).join(' · ')}
                            {lead.assignedTo ? ` · ${lead.assignedTo}` : ' · unassigned'}
                        </div>
                    </div>
                    <button className="btn gh" onClick={onClose}>Close</button>
                </div>

                <div style={{ padding: '0 20px 20px' }}>
                    {pending.length > 0 && (
                        <div style={{ border: '1px solid var(--amb)', borderRadius: 8, padding: '9px 11px', marginBottom: 12, fontSize: 12, color: 'var(--mut)' }}>
                            {pending.length} change{pending.length === 1 ? '' : 's'} awaiting approval on this lead
                            {isAdmin && <> — <button className="lnk" onClick={onApprovePending}>approve them</button> or <button className="lnk" onClick={onRejectPending}>reject</button></>}
                        </div>
                    )}
                    <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 10 }}>
                        {isAdmin ? 'You are an admin — your edits apply immediately.'
                            : canWork ? 'Every change here, including the comment, goes to an admin to approve.'
                                : 'This lead is not assigned to you.'}
                    </div>

                    {field('name')}{field('phone')}{field('phone2')}{field('email', 'email')}
                    {field('company')}{field('title')}{field('city')}

                    <label style={{ fontSize: 11, color: 'var(--mut)', display: 'block', marginBottom: 9 }}>
                        {LEAD_LABEL.stage}
                        {pendOn('stage') && <span style={{ color: 'var(--amb)' }}> · change awaiting approval</span>}
                        <select disabled={!canWork} value={draft.stage} onChange={(e) => set('stage', e.target.value)} style={{ width: '100%', marginTop: 3, fontSize: 12 }}>
                            {LEAD_STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                        </select>
                    </label>

                    <label style={{ fontSize: 11, color: 'var(--mut)', display: 'block', marginBottom: 9 }}>
                        {LEAD_LABEL.nextAt}
                        <input type="date" disabled={!canWork} value={draft.nextAt || ''} onChange={(e) => set('nextAt', e.target.value)} style={{ width: '100%', marginTop: 3, fontSize: 12 }} />
                    </label>

                    <label style={{ fontSize: 11, color: 'var(--mut)', display: 'block', marginBottom: 9 }}>
                        {LEAD_LABEL.note}
                        {pendOn('note') && <span style={{ color: 'var(--amb)' }}> · change awaiting approval</span>}
                        <textarea disabled={!canWork} value={draft.note || ''} onChange={(e) => set('note', e.target.value)} style={{ width: '100%', height: 70, marginTop: 3, fontSize: 12 }} />
                    </label>

                    {canWork && !isAdmin && (
                        <label style={{ fontSize: 11, color: 'var(--mut)', display: 'block', marginBottom: 9 }}>
                            Why (optional)
                            <input placeholder="e.g. number confirmed on call" value={reason} onChange={(e) => setReason(e.target.value)} style={{ width: '100%', marginTop: 3, fontSize: 12 }} />
                        </label>
                    )}

                    {canWork && (
                        <button className="btn pri" onClick={() => onSave(draft, reason)}>{isAdmin ? 'Save changes' : 'Send for approval'}</button>
                    )}

                    <div style={{ borderTop: '1px solid var(--line)', marginTop: 14, paddingTop: 12 }}>
                        {ro('Industry', lead.industry)}
                        {ro('Location', lead.city || lead.country)}
                        {ro('Source', lead.source)}
                        {ro('Website', lead.website, true)}
                        {ro('LinkedIn', lead.linkedin, true)}
                    </div>

                    {history.length > 0 && (
                        <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 12 }}>
                            <div style={{ fontSize: 11, color: 'var(--dim)', marginBottom: 6 }}>Change history</div>
                            {history.map((r) => (
                                <div key={r.id} style={{ fontSize: 11, color: 'var(--mut)', marginBottom: 4 }}>
                                    {r.by} · {Object.keys(r.changes).map((k) => LEAD_LABEL[k] || k).join(', ')} ·{' '}
                                    {r.status === 'pending' ? <span style={{ color: 'var(--amb)' }}>pending</span>
                                        : r.status === 'approved' ? <span style={{ color: 'var(--grn)' }}>approved</span>
                                            : <span style={{ color: 'var(--red)' }}>rejected</span>}
                                </div>
                            ))}
                        </div>
                    )}

                    {canWork && !lead.customerId && (
                        <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 12 }}>
                            <button className="btn" onClick={onConvert}>Convert to customer</button>
                            <div style={{ fontSize: 11, color: 'var(--dim)', marginTop: 6 }}>The lead stays here and links to the new customer.</div>
                        </div>
                    )}
                    {lead.customerId && (
                        <div style={{ borderTop: '1px solid var(--line)', marginTop: 12, paddingTop: 12, fontSize: 12 }}>
                            Converted — <button className="lnk">open the customer</button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};