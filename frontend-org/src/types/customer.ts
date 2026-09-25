// Mirrors the customers/applications tables in the schema (finotero_schema.sql).
// Matches the field names used by vCust() in the HTML prototype (customer.js),
// adapted to camelCase for the frontend.

export type EntityType =
    | 'sole_proprietorship'
    | 'private_limited_company'
    | 'partnership_firm_llp';

export interface Disbursement {
    id: string;
    applicationId: string;
    date: string; // ISO date
    amount: number;
    utr: string;
}

export interface Application {
    id: string;
    customerId: string;
    lender: string; // OBSERVED: HTML references lender by name; UI still shows the
    // name here, backend resolves it to lender_id
    product: string;
    status: string; // one of STAGES/PARKED ids — see lib/pipeline.ts
    loginDate: string | null;
    loggedAmt: number | null;
    sanctionedAmt: number | null;
    outcomeDate: string | null;
    stageAt: string | null; // when the status last changed — drives ageOf()
    remarksLender: string;
    disbursements: Disbursement[];
}

export interface Customer {
    id: string;
    name: string;
    entityType: EntityType;
    fi: string; // existing lender/financial institution — OBSERVED but unlabeled in the HTML
    amt: number | null;
    product: string;
    referredBy: string;
    mandateStatus: string; // one of MANDATE_ST ids
    mandateFeePct: number | null;
    renewalDate: string | null;
    renewalStatus: string;
    remarks: string;
    assignedTo: string | null; // user id, null = pool/unassigned
    assignedToName?: string; // denormalized for display convenience
    createdAt?: string; // ISO date — fallback for ageOf() when an app has no stageAt/loginDate
}

export interface CustomerRow {
    customer: Customer;
    applications: Application[];
}