-- Points to remember about a customer, shared by everyone who can see it.
CREATE TABLE company_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    company_id UUID NOT NULL
        REFERENCES companies(id),

    body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 1500),

    -- Null when not pinned. The service keeps at most two pinned per customer.
    pinned_at TIMESTAMPTZ,

    created_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_company_notes_company ON company_notes(company_id) WHERE deleted_at IS NULL;
