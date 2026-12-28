import { useState, type FC } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { businessType } from '../../../lib/businessTypes';
import { openAsk } from '../../../lib/debt';
import { localIsoDate } from '../../../lib/date';
import type { Financials } from '../../../lib/financials';
import { useSaveAsk, useSaveHighlights } from '../../../lib/mutations';
import { pdfName } from '../../../lib/pdfPages';
import {
  MAX_CONTACTS, amountOnFile, askForm, croreText, readAmount, readAsk, type AskForm, type Chosen, type Pitch, type PitchContact,
} from '../../../lib/pitch';
import { onePager, type PitchDocs } from '../../../lib/pitchDocs';
import type { ApiApplication, ApiCompany, ApiCompanyFacility, ApiDeal, ApiProduct } from '../../../lib/queries';
import { isSettled } from '../../../types/pipeline';
import { showToast } from '../../shared/Toast';
import { PdfWindow } from './PdfWindow';

const PRODUCTS = ['Term Loan', 'WCDL', 'Cash Credit', 'Supply Chain Finance', 'Invoice Discounting', 'LAP', 'Venture Debt', 'BG / LC'];

interface Props {
  company: ApiCompany;
  entity: string;
  /** At least one. */
  deals: ApiDeal[];
  applications: ApiApplication[];
  products: ApiProduct[];
  /** Opens on this lender file instead of the first open deal. */
  fileId?: string;
  pitchQ: UseQueryResult<Pitch>;
  /** Undefined until the figures and loans have loaded. */
  pick?: Chosen;
  fin?: Financials;
  loans?: ApiCompanyFacility[];
  loadError: unknown;
  docs: PitchDocs;
  canEdit: boolean;
  canEditDeal: (deal: ApiDeal) => boolean;
  onChoose: () => void;
  onClose: () => void;
}

type ContactForm = Record<keyof PitchContact, string>;

/** The lender one-pager: the ask is typed beside a live preview, and saved per deal or per lender. */
export const OnePagerWindow: FC<Props> = ({
  company, entity, deals, applications, products, fileId, pitchQ, pick, fin, loans, loadError, docs, canEdit, canEditDeal, onChoose, onClose,
}) => {
  const { currentUser } = useAuth();
  const [target, setTarget] = useState(() => fileId ?? (deals.find((d) => openAsk([d], applications) != null) ?? deals[0]).id);
  // Null until something is typed, so a save elsewhere still shows.
  const [typedAsk, setTypedAsk] = useState<AskForm | null>(null);
  const [typedContacts, setTypedContacts] = useState<ContactForm[] | null>(null);
  const saveAsk = useSaveAsk(company.id);
  const saveHighlights = useSaveHighlights(company.id);

  const file = applications.find((a) => a.id === target);
  const deal = deals.find((d) => d.id === (file?.dealId ?? target)) ?? deals[0];
  const pitch = pitchQ.data;
  const mayEdit = !!pitch && canEdit && canEditDeal(deal);
  const form = typedAsk ?? askForm(pitch?.asks ?? [], deal, file, products);
  const own = pitch?.highlights.contacts ?? [];
  const contacts: ContactForm[] = typedContacts ?? (own.length
    ? own.map((c) => ({ name: c.name, phone: c.phone ?? '', email: c.email ?? '' }))
    : [{ name: currentUser?.fullName ?? '', phone: '', email: currentUser?.email ?? '' }]);
  const unsaved = !!typedAsk || !!typedContacts;
  const saving = saveAsk.isPending || saveHighlights.isPending;

  const read = readAsk(form, deal.id, file?.id ?? null);
  const amount = readAmount(form.amount);
  const known = amountOnFile(form, deal, file);
  const people = contacts.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), phone: c.phone.trim() || null, email: c.email.trim() || null }));

  const today = localIsoDate();
  const type = businessType(company.businessType);
  // While the amount can't be read the page goes without one.
  const noAmount = readAsk({ ...form, amount: '' }, deal.id, null);
  const ask = 'ask' in read ? read.ask : 'ask' in noAmount ? noAmount.ask : undefined;
  const doc = pitch && pick && loans && ask && onePager({
    company: company.name, entity, businessType: type.id && type.name, highlights: pitch.highlights, chosen: pick,
    fin, loans, docs, today, ask, contacts: people, hasDrive: !!deal.driveFolderUrl,
  });

  const save = async (): Promise<boolean> => {
    if ('problem' in read) { showToast(read.problem); return false; }
    if (typedContacts?.some((c) => !c.name.trim() && (c.phone.trim() || c.email.trim()))) { showToast('Every contact needs a name'); return false; }
    try {
      if (typedAsk) { await saveAsk.mutateAsync(read.ask); setTypedAsk(null); }
      if (typedContacts) { await saveHighlights.mutateAsync((h) => ({ ...h, contacts: people })); setTypedContacts(null); }
      return true;
    } catch {
      return false; // The mutation has already said why.
    }
  };
  const discardOk = () => !unsaved || window.confirm('Leave without saving your changes?');

  const productOf = (d: ApiDeal) => products.find((p) => p.id === d.productId)?.name ?? 'Deal';
  const field = (key: Exclude<keyof AskForm, 'upTo'>, label: string, placeholder: string, maxLength: number) => (
    <label>
      <span>{label}</span>
      <input value={form[key]} placeholder={placeholder} maxLength={maxLength} disabled={!mayEdit || saving} inputMode={key === 'amount' ? 'decimal' : undefined} onChange={(e) => setTypedAsk({ ...form, [key]: e.target.value })} />
    </label>
  );
  const setContact = (i: number, change: Partial<ContactForm>) => setTypedContacts(contacts.map((c, n) => (n === i ? { ...c, ...change } : c)));
  const addProduct = (p: string) => {
    const now = form.product.trim();
    if (now.split(/\s*\/\s*/).includes(p) || now === p) return;
    const product = now ? `${now} / ${p}` : p;
    if (product.length <= 80) setTypedAsk({ ...form, product });
  };

  return (
    <PdfWindow
      title={`One-pager · ${company.name}${file?.lenderName ? ` for ${file.lenderName}` : ''}`} doc={doc} error={pitchQ.error ?? loadError}
      fileName={pdfName(company.name, file?.lenderName, 'one-pager', today)} unsaved={unsaved} onClose={onClose}
      blocked={amount === undefined ? 'The amount must be a number in crore, such as 7.5' : amount === null ? 'Enter the facility amount to download' : undefined}
      beforeSave={mayEdit && unsaved ? save : undefined}
    >
      <label>
        <span>For</span>
        <select value={file ? file.id : deal.id} disabled={saving} onChange={(e) => { if (discardOk()) { setTarget(e.target.value); setTypedAsk(null); setTypedContacts(null); } }}>
          {deals.map((d) => (
            <optgroup key={d.id} label={`${productOf(d)}${d.amountRequested ? ` · ₹${croreText(d.amountRequested)} Cr` : ''}`}>
              <option value={d.id}>Any lender</option>
              {applications.filter((a) => a.dealId === d.id && (!isSettled(a.status) || a.id === target)).map((a) => <option key={a.id} value={a.id}>{a.lenderName ?? 'No lender set'}</option>)}
            </optgroup>
          ))}
        </select>
      </label>
      <h4>The ask</h4>
      <p>{file ? 'Saved for this lender only.' : 'Saved for this deal, and used for every lender without its own.'} It does not change the deal.</p>
      {field('amount', 'Facility amount (₹ Cr)', 'e.g. 8 or 7.5', 24)}
      {known != null && <p className="pdfHint">The {file?.loggedAmount ? 'lender file' : 'deal'} says ₹{croreText(known)} Cr.</p>}
      <label className="pdfCheck"><input type="checkbox" checked={form.upTo} disabled={!mayEdit || saving} onChange={(e) => setTypedAsk({ ...form, upTo: e.target.checked })} /> Say “Up to”</label>
      {field('product', 'Product', 'e.g. WCDL / Term Loan', 80)}
      {mayEdit && <div className="pdfQuick">{PRODUCTS.map((p) => <button key={p} type="button" disabled={saving} onClick={() => addProduct(p)}>{p}</button>)}</div>}
      {field('tenor', 'Tenor', 'e.g. 36 months', 40)}
      {field('purpose', 'Purpose', 'e.g. Working capital', 120)}
      {field('security', 'Security offered', 'optional', 160)}
      <h4>Contacts at the bottom</h4>
      <p>Shared by all of this customer's one-pagers.</p>
      {contacts.map((c, i) => (
        <div key={i} className="pdfContact">
          <input aria-label={`Contact ${i + 1} name`} placeholder="Name" maxLength={80} value={c.name} disabled={!mayEdit || saving} onChange={(e) => setContact(i, { name: e.target.value })} />
          <input aria-label={`Contact ${i + 1} phone`} placeholder="Phone" maxLength={30} value={c.phone} disabled={!mayEdit || saving} onChange={(e) => setContact(i, { phone: e.target.value })} />
          <input aria-label={`Contact ${i + 1} email`} placeholder="Email" maxLength={120} value={c.email} disabled={!mayEdit || saving} onChange={(e) => setContact(i, { email: e.target.value })} />
          {mayEdit && contacts.length > 1 && <button type="button" className="lnk" disabled={saving} onClick={() => setTypedContacts(contacts.filter((_, n) => n !== i))}>Remove</button>}
        </div>
      ))}
      {mayEdit && contacts.length < MAX_CONTACTS && <button type="button" className="lnk" disabled={saving} onClick={() => setTypedContacts([...contacts, { name: '', phone: '', email: '' }])}>+ Add a contact</button>}
      {mayEdit && <button type="button" className="btn pri" disabled={!unsaved || saving} onClick={save}>{saving ? 'Saving…' : unsaved ? 'Save' : 'Saved'}</button>}
      <h4>Highlights</h4>
      <p>{pick?.mine ? 'Chosen by the team.' : 'Not chosen yet, so the main figures are used.'}{!!pick?.fresh && ` ${pick.fresh} new since then, already added.`}</p>
      <button type="button" className="btn gh" onClick={() => { if (discardOk()) onChoose(); }}>{canEdit ? 'Choose highlights' : 'See highlights'}</button>
    </PdfWindow>
  );
};
