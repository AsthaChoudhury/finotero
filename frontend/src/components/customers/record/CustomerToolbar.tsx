import { useState,type FC } from 'react';
import { Link } from 'react-router-dom';
import { isSettled } from '../../../types/pipeline';
import { dealBlock,type DealAction } from '../../../lib/customerHeader';
import { mandateEmail } from '../../../lib/messages';
import { openMeeting } from '../../../lib/meetingBus';
import { useChangeApplicationStatus } from '../../../lib/mutations';
import type { ApiApplication,ApiCompany,ApiDeal,ApiLender,ApiProduct } from '../../../lib/queries';
import { IconClock,IconDrive,IconFile,IconMail,IconPencil,IconPlus,IconSend,IconSpark,IconTrash,IconWhatsapp } from '../../icons/icon';
import { ComposeModal } from '../../shared/ComposeModal';
import { LenderComposer } from '../../shared/Composers';
import { LogFileModal } from '../LogFileModal';
import { MandateModal } from '../MandateModal';
import { DealPicker } from './DealPicker';

const TITLES: Record<DealAction, string> = {
  add: 'Add lenders', file: 'Send file to lender', status: 'Status update to lender',
  mandate: 'Create mandate', park: 'Park all on hold', drive: 'Drive folder',
};

interface Props {
  company: ApiCompany;
  deals: ApiDeal[];
  dealApps: Record<string, ApiApplication[]>;
  lenders: ApiLender[];
  products: ApiProduct[];
  isAdmin: boolean;
  currentUserId: string | undefined;
  deleting: boolean;
  /** Undefined until the notes have loaded. */
  noteCount: number | undefined;
  onNotes: () => void;
  onOnePager: () => void;
  onInternalNote: () => void;
  onMessage: (channel: 'whatsapp' | 'email') => void;
  onNewDeal: () => void;
  onDelete: () => void;
}

/** The customer page's one toolbar. Deal actions run on the only deal, or ask which one. */
export const CustomerToolbar: FC<Props> = ({
  company, deals, dealApps, lenders, products, isAdmin, currentUserId, deleting, noteCount, onNotes, onOnePager, onInternalNote, onMessage, onNewDeal, onDelete,
}) => {
  const [picking, setPicking] = useState<DealAction | null>(null);
  const [active, setActive] = useState<{ action: DealAction; dealId: string } | null>(null);
  const [mandateLetter, setMandateLetter] = useState<{ dealId: string; letter: string } | null>(null);
  const changeStatus = useChangeApplicationStatus();

  const appsOf = (d: ApiDeal) => dealApps[d.id] ?? [];
  const productName = (d: ApiDeal) => products.find((p) => p.id === d.productId)?.name ?? '';
  const blockOf = (action: DealAction, d: ApiDeal) =>
    dealBlock(action, d, appsOf(d), isAdmin || (!!currentUserId && d.assignedToId === currentUserId));
  const canRun = (action: DealAction) => deals.some((d) => !blockOf(action, d));

  const run = (action: DealAction, d: ApiDeal) => {
    setPicking(null);
    if (action === 'drive') { window.open(d.driveFolderUrl!, '_blank', 'noopener,noreferrer'); return; }
    if (action === 'park') {
      const live = appsOf(d).filter((a) => !isSettled(a.status));
      const what = `${live.length} live file${live.length === 1 ? '' : 's'}`;
      if (window.confirm(`Park ${what} on ${productName(d) || 'this deal'} on hold?`)) {
        live.forEach((a) => changeStatus.mutate({ app: a, to: 'hold', reason: 'Parked all on hold' }));
      }
      return;
    }
    setActive({ action, dealId: d.id });
  };
  const start = (action: DealAction) => { if (deals.length === 1) run(action, deals[0]); else setPicking(action); };
  const gate = (action: DealAction) => {
    const off = !canRun(action);
    const why = !deals.length ? 'Add a deal first' : deals.length === 1 ? blockOf(action, deals[0]) : 'No deal you can do this on';
    return { type: 'button' as const, disabled: off, title: off ? why ?? undefined : undefined, onClick: () => start(action) };
  };

  const activeDeal = deals.find((d) => d.id === active?.dealId);
  const close = () => setActive(null);

  return (
    <>
      <div className="recTools" role="group" aria-label="Customer actions">
        <button className="btn pri" {...gate('add')}><IconPlus />Add lenders</button>
        {canRun('mandate') && <button className="btn" {...gate('mandate')}><IconSpark />Create mandate</button>}
        <button type="button" className="btn" style={{ color: 'var(--wa)' }} onClick={() => onMessage('whatsapp')}><IconWhatsapp />WhatsApp</button>
        <button type="button" className="btn" onClick={() => onMessage('email')}><IconMail />Email</button>
        <button type="button" className="btn" onClick={() => openMeeting({ companyId: company.id })}><IconClock />Schedule</button>
        <button type="button" className="btn" onClick={onNotes}><IconPencil />Notes{noteCount ? ` · ${noteCount}` : ''}</button>
        <button type="button" className="btn" disabled={!deals.length} title={deals.length ? 'For lenders' : 'Add a deal first'} onClick={onOnePager}><IconFile />One-pager</button>
        <button type="button" className="btn" title="Everything on this customer in one PDF, for Finotero only" onClick={onInternalNote}><IconFile />Internal note</button>
        <Link className="btn" to={`/analytics/${company.id}`}>Analytics</Link>
        <button type="button" className="btn" onClick={onNewDeal}><IconPlus />New deal</button>
        <button className="btn" {...gate('file')}><IconSend />Send file to lender</button>
        <button className="btn" {...gate('status')}><IconClock />Status update to lender</button>
        {canRun('drive') && <button className="btn" {...gate('drive')}><IconDrive />Drive folder ↗</button>}
        <span className="recEnd">
          <button className="btn gh" {...gate('park')}>Park all on hold</button>
          {isAdmin && (
            <button type="button" className="btn gh" style={{ color: 'var(--red)' }} disabled={deleting} onClick={onDelete}>
              <IconTrash />Delete customer
            </button>
          )}
        </span>
      </div>

      {picking && (
        <DealPicker
          title={TITLES[picking]} onPick={(d) => run(picking, d)} onClose={() => setPicking(null)}
          choices={deals.map((d) => ({
            deal: d, label: productName(d) || 'Deal', block: blockOf(picking, d),
            live: appsOf(d).filter((a) => !isSettled(a.status)).length,
          }))}
        />
      )}
      {activeDeal && active?.action === 'add' && (
        <LogFileModal
          deal={activeDeal} companyName={company.name} applications={appsOf(activeDeal)}
          lenders={lenders} products={products} isAdmin={isAdmin} onClose={close}
        />
      )}
      {activeDeal && (active?.action === 'file' || active?.action === 'status') && (
        <LenderComposer dealId={activeDeal.id} kind={active.action === 'file' ? 'file_to_lender' : 'lender_status'} onClose={close} />
      )}
      {activeDeal && active?.action === 'mandate' && (
        <MandateModal
          deal={activeDeal} company={{ name: company.name }} productName={productName(activeDeal)} mode="draft" canEdit
          onEmail={(letter) => { close(); setMandateLetter({ dealId: activeDeal.id, letter }); }} onClose={close}
        />
      )}
      {mandateLetter && (
        <ComposeModal
          title="Email the mandate" who={company.name} channels={['email']} initialKind="mandate"
          draft={() => mandateEmail({ company: { name: company.name }, letter: mandateLetter.letter })}
          to={{ email: company.contactEmail }} context={{ companyId: company.id, dealId: mandateLetter.dealId }}
          onClose={() => setMandateLetter(null)}
        />
      )}
    </>
  );
};
