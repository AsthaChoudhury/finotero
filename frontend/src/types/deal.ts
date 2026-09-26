// Matches the backend's `deals` and `applications` tables
// (V5__introduce_companies_and_deals.sql, V9__deal_mandate_fields.sql,
// V11__deal_renewal_and_cadence_fields.sql) field for field. A Company can have several concurrent Deals (e.g.
// Insolare: PID mandated through Tap, Leasing not mandated through ORIX);
// each Deal can have several Applications, one per lender submission —
// see types/company.ts for the identity half of the split.
//
// mandateStatus/mandateTrigger/mandateExclusive are the backend's real
// wire values verbatim (pending/drafted/sent/signed, disbursement/
// sanction, Non-exclusive/Exclusive) — same reasoning as Company's
// entityType: keep the frontend type identical to the wire format, don't
// reintroduce a silent-mismatch translation layer.

export interface Deal {
    id: string;
    companyId: string;

    existingLenderId: string | null;
    amountRequested: number | null;
    productId: string | null;
    referrer: string;
    renewalDate: string | null;
    remarks: string;

    driveFolderId: string | null;
    driveFolderUrl: string | null;

    assignedTo: string | null;
    assignedAt: string | null;
    assignedBy: string | null;

    // one of REN_ST (types/pipeline.ts)
    renewalStatus: string | null;
    // one of CADENCE ids (types/pipeline.ts) — status-update follow-up frequency
    cadence: string;
    lastStatusAt: string | null; // last time a status update was sent

    // one of MANDATE_ST ids (types/pipeline.ts) — 'pending' | 'drafted' | 'sent' | 'signed'
    mandateStatus: string;
    mandateDate: string | null;
    mandateFeePct: number | null;
    mandateValidityMonths: number | null;
    mandateMinFee: number | null;
    // one of MAND_TRIG (types/pipeline.ts) — 'disbursement' | 'sanction'
    mandateTrigger: string | null;
    // one of MAND_EXCL (types/pipeline.ts) — 'Non-exclusive' | 'Exclusive'
    mandateExclusive: string | null;
    mandateText: string;
    mandateApprovedAt: string | null;
    mandateSentAt: string | null;
    mandateFwdAt: string | null;

    createdAt: string;
    updatedAt: string;
}

export interface Application {
    id: string;
    dealId: string;

    lenderId: string | null;
    productId: string | null;
    status: string; // one of STAGES/PARKED ids — see lib/pipeline.ts

    stageAt: string | null; // when the status last changed — drives ageOf()
    loginDate: string | null;
    loggedAmount: number | null;
    sanctionedAmount: number | null;
    outcomeDate: string | null;

    lenderRemarks: string;
    nextAction: string;
    nextActionDate: string | null;
    snoozeUntil: string | null;

    createdAt: string;
    updatedAt: string;
}

// No `disbursements` table exists on the backend yet — flagged and agreed
// as a small additive migration, same shape as V9's mandate fields, not
// yet built. This type (and mockDisbursements in data/mockData.ts) is
// UI-only until then; nothing here persists.
export interface Disbursement {
    id: string;
    applicationId: string;
    date: string;
    amount: number;
    reference: string;
}

// One company with its deals, each carrying its own applications — the
// shape the Customers list and CustomerDetail actually render against.
export interface CompanyDeals {
    companyId: string;
    deals: (Deal & { applications: Application[] })[];
}
