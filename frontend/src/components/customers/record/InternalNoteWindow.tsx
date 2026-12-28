import type { FC } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import { businessType } from '../../../lib/businessTypes';
import { formerLine } from '../../../lib/companyNames';
import { localIsoDate } from '../../../lib/date';
import type { Financials } from '../../../lib/financials';
import { dealRemarks } from '../../../lib/notes';
import { pdfName } from '../../../lib/pdfPages';
import type { Chosen, Pitch } from '../../../lib/pitch';
import { internalNote, type PitchDocs } from '../../../lib/pitchDocs';
import {
  useCompanyNotes, useCompanyProspects, type ApiApplication, type ApiCompany, type ApiCompanyFacility, type ApiDeal, type ApiUser,
} from '../../../lib/queries';
import { PdfWindow } from './PdfWindow';

interface Props {
  company: ApiCompany;
  entity: string;
  deals: ApiDeal[];
  applications: ApiApplication[];
  /** Only admins have the list. */
  users?: ApiUser[];
  pitchQ: UseQueryResult<Pitch>;
  pick?: Chosen;
  fin?: Financials;
  loans?: ApiCompanyFacility[];
  loadError: unknown;
  docs: PitchDocs;
  dealLabel: (a: { dealId: string }) => string | undefined;
  onClose: () => void;
}

/** Everything on the customer in one PDF, for Finotero only. */
export const InternalNoteWindow: FC<Props> = ({ company, entity, deals, applications, users, pitchQ, pick, fin, loans, loadError, docs, dealLabel, onClose }) => {
  const { currentUser } = useAuth();
  const notesQ = useCompanyNotes(company.id);
  const prospectsQ = useCompanyProspects(company.id);
  const today = localIsoDate();
  const type = businessType(company.businessType);
  const owners = [...new Set(deals.flatMap((d) => {
    if (!d.assignedToId) return 'Unassigned';
    return d.assignedToId === currentUser?.id ? currentUser.fullName : users?.find((u) => u.id === d.assignedToId)?.name ?? [];
  }))].join(', ');

  const doc = pitchQ.data && pick && loans && notesQ.data && prospectsQ.data && internalNote({
    company: company.name, entity, businessType: type.id && type.name, former: formerLine(company), author: currentUser?.fullName ?? '', owner: owners,
    highlights: pitchQ.data.highlights, chosen: pick, fin, loans, docs, today, deals, applications, dealLabel,
    notes: notesQ.data, prospects: prospectsQ.data, remarks: dealRemarks(deals, (d) => dealLabel({ dealId: d.id })),
  });

  return (
    <PdfWindow
      title={`Internal note · ${company.name}`} doc={doc} error={pitchQ.error ?? loadError ?? notesQ.error ?? prospectsQ.error}
      fileName={pdfName(company.name, 'internal note', today)} onClose={onClose}
    >
      <h4>For Finotero only</h4>
      <p>Lender files, notes, figures, loans and documents in one PDF. It names lenders and holds our notes, so do not send it to a lender or the customer.</p>
    </PdfWindow>
  );
};
