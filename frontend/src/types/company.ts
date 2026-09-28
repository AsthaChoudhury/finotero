// Matches the backend's `companies` table (V5__introduce_companies_and_deals.sql)
// exactly, field for field — this is the stable identity that doesn't repeat
// per deal: name, legal entity type, contact info. Everything that varies
// per requirement (amount, product, mandate, assignment) lives on Deal
// instead — see types/deal.ts.
//
// entity_type values are the backend's real enum strings verbatim (not the
// old snake_case the frontend used before) — this was exactly the kind of
// silent-mismatch bug that broke the document checklist once already
// (entityType vs ENTITY_TYPE_LABELS keys not matching); keeping the
// frontend's type identical to the wire format avoids reintroducing that.
export type EntityType = 'SOLE_PROPRIETORSHIP' | 'PRIVATE_LIMITED_COMPANY' | 'PARTNERSHIP_FIRM_LLP';

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
    SOLE_PROPRIETORSHIP: 'Sole Proprietorship',
    PRIVATE_LIMITED_COMPANY: 'Private Limited Company',
    PARTNERSHIP_FIRM_LLP: 'Partnership Firm/LLP',
};

export interface Company {
    id: string;
    name: string;
    entityType: EntityType;
    contactPhone: string;
    contactEmail: string;
    createdAt: string;
    updatedAt: string;
}
// Matches documents.ts DEFAULT_ENTITY_TYPE — used when a customer is created
// from just a name; editable afterwards on the customer page.
export const DEFAULT_ENTITY_TYPE: EntityType = 'PRIVATE_LIMITED_COMPANY';
