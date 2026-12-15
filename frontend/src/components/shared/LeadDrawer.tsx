import { useEffect, useState, type FC } from 'react';
import { LEAD_STAGES, lstg } from '../../types/lead';
import { leadDate, useLeadChangeRequests, type ApiLead, type ApiLeadChangeRequest } from '../../lib/queries';

export interface LeadDraft {
  name: string; phone: string; email: string; companyName: string; source: string;
  stage: string; nextDate: string; note: string;
}

export const draftFromLead = (l: ApiLead): LeadDraft => ({
  name: l.name ?? '', phone: l.phone ?? '', email: l.email ?? '', companyName: l.companyName ?? '',
  source: l.source ?? '', stage: l.stage, nextDate: leadDate(l.nextAt), note: l.note ?? '',
});

const LEAD_LABEL: Record<string, string> = {
  name: 'Name', phone: 'Phone', email: 'Email', companyName: 'Company', source: 'Source',
  stage: 'Stage', note: 'Comment', nextAt: 'Follow up', nextDate: 'Follow up',
};

export const AGENT_FIELDS: (keyof LeadDraft)[] = ['stage', 'nextDate', 'note'];

const showChange = (k: string, v: string | null) =>
  !v ? '—' : k === 'stage' ? lstg(v)[1] : k === 'nextAt' ? leadDate(v) : v.slice(0, 60);

interface LeadDrawerProps {
  lead: ApiLead;
  isAdmin: boolean;
  canWork: boolean;
  userName: (id: string | null) => string;
  saving: boolean;
  onClose: () => void;
  onSave: (draft: LeadDraft, reason: string) => void;
  onDecide: (req: ApiLeadChangeRequest, approve: boolean) => void;
  onConvert?: () => void;
  onDelete?: () => void;
  converting: boolean;
  onOpenCustomer?: () => void;
}

export const LeadDrawer: FC<LeadDrawerProps> = ({
  lead, isAdmin, canWork, userName, saving, onClose, onSave, onDecide, onConvert, onDelete, converting, onOpenCustomer,
}) => {
  const [draft, setDraft] = useState<LeadDraft>(() => draftFromLead(lead));
  const [reason, setReason] = useState('');
  const historyQ = useLeadChangeRequests(lead.id);
  const history = (historyQ.data ?? []).slice(0, 8);
  const pending = (historyQ.data ?? []).filter((r) => r.status === 'pending');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !converting) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, saving, converting]);

  const pendOn = (k: string) => pending.find((r) => r.changes[k === 'nextDate' ? 'nextAt' : k]);
  const set = (k: keyof LeadDraft, v: string) => setDraft((prev) => ({ ...prev, [k]: v }));
  const editable = (k: keyof LeadDraft) => isAdmin || (canWork && AGENT_FIELDS.includes(k));

  const field = (k: keyof LeadDraft, type?: string) => {
    const pr = pendOn(k);
    return (
      <label className="ldsFieldLbl">
        <span>
          {LEAD_LABEL[k] || k}
          {pr && <span className="ldsPendTag"> · {showChange(k, pr.changes[k]?.to ?? null)} awaiting approval</span>}
        </span>
        <input
          value={draft[k]}
          type={type}
          disabled={!editable(k)}
          onChange={(e) => set(k, e.target.value)}
          className="ldsFieldInput"
        />
      </label>
    );
  };

  return (
    <>
      <div className="overlay" onClick={saving || converting ? undefined : onClose} />
      <div
        className="modal ldsDrawer"
        role="dialog"
        aria-modal="true"
        aria-label={lead.name || 'Lead details'}
      >
        <div className="ldsDrawerHead">
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3>{lead.name || 'Lead'}</h3>
            <div className="ldsDrawerSub">
              {lead.companyName || ''}
              {lead.assignedToId ? `${lead.companyName ? ' · ' : ''}${userName(lead.assignedToId)}` : `${lead.companyName ? ' · ' : ''}unassigned`}
            </div>
          </div>
          <button type="button" className="btn gh" disabled={saving || converting} onClick={onClose}>Close</button>
        </div>

        <div className="ldsDrawerBody">
          {pending.length > 0 && (
            <div className="ldsDrawerAlert">
              {pending.length} change{pending.length === 1 ? '' : 's'} awaiting approval on this lead
              {isAdmin && (
                <>
                  {' '}—{' '}
                  <button type="button" className="lnk" onClick={() => pending.forEach((r) => onDecide(r, true))}>approve them</button>
                  {' '}or{' '}
                  <button type="button" className="lnk" onClick={() => pending.forEach((r) => onDecide(r, false))}>reject</button>
                </>
              )}
            </div>
          )}
          <div className="ldsDrawerNote">
            {isAdmin
              ? 'You are an admin — your edits apply immediately.'
              : canWork
                ? 'You can propose a new stage, follow-up date or comment; an admin approves it.'
                : 'This lead is not assigned to you.'}
          </div>

          {field('name')}
          {field('phone')}
          {field('email', 'email')}
          {field('companyName')}
          {field('source')}

          <label className="ldsFieldLbl">
            <span>
              {LEAD_LABEL.stage}
              {pendOn('stage') && <span className="ldsPendTag"> · {showChange('stage', pendOn('stage')!.changes.stage.to)} awaiting approval</span>}
            </span>
            <select
              disabled={!editable('stage')}
              value={draft.stage}
              onChange={(e) => set('stage', e.target.value)}
              className="ldsFieldInput"
            >
              {LEAD_STAGES.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>

          <label className="ldsFieldLbl">
            <span>
              {LEAD_LABEL.nextAt}
              {pendOn('nextDate') && <span className="ldsPendTag"> · {showChange('nextAt', pendOn('nextDate')!.changes.nextAt.to)} awaiting approval</span>}
            </span>
            <input
              type="date"
              disabled={!editable('nextDate')}
              value={draft.nextDate}
              onChange={(e) => set('nextDate', e.target.value)}
              className="ldsFieldInput"
            />
          </label>

          <label className="ldsFieldLbl">
            <span>
              {LEAD_LABEL.note}
              {pendOn('note') && <span className="ldsPendTag"> · change awaiting approval</span>}
            </span>
            <textarea
              disabled={!editable('note')}
              value={draft.note}
              onChange={(e) => set('note', e.target.value)}
              className="ldsFieldArea"
            />
          </label>

          {canWork && !isAdmin && (
            <label className="ldsFieldLbl">
              <span>Why (optional)</span>
              <input
                placeholder="e.g. number confirmed on call"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="ldsFieldInput"
              />
            </label>
          )}

          {canWork && (
            <button type="button" className="btn pri" disabled={saving} onClick={() => onSave(draft, reason)}>
              {saving ? 'Saving…' : isAdmin ? 'Save changes' : 'Send for approval'}
            </button>
          )}

          {history.length > 0 && (
            <div className="ldsDrawerSec">
              <div className="ldsDrawerSecTitle">Change history</div>
              {history.map((r) => (
                <div key={r.id} className="ldsHistRow">
                  {userName(r.requestedById)} · {Object.keys(r.changes).map((k) => LEAD_LABEL[k] || k).join(', ')} ·{' '}
                  {r.status === 'pending' ? <span style={{ color: 'var(--amb)' }}>pending</span>
                    : r.status === 'approved' ? <span style={{ color: 'var(--grn)' }}>approved</span>
                    : <span style={{ color: 'var(--red)' }}>rejected</span>}
                </div>
              ))}
            </div>
          )}

          {!lead.convertedDealId && onConvert && (
            <div className="ldsDrawerSec">
              <button type="button" className="btn" disabled={converting} onClick={onConvert}>
                {converting ? 'Converting…' : 'Convert to customer'}
              </button>
              <div className="ldsDrawerHint">The lead stays here and links to the new customer.</div>
            </div>
          )}
          {lead.convertedDealId && (
            <div className="ldsDrawerSec ldsConvertedRow">
              Converted{onOpenCustomer ? <> — <button type="button" className="lnk" onClick={onOpenCustomer}>open the customer</button></> : ''}
            </div>
          )}
          {onDelete && (
            <div className="ldsDrawerDelWrap">
              <button type="button" className="lnk ldsDrawerDel" onClick={onDelete}>Delete this lead</button>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
