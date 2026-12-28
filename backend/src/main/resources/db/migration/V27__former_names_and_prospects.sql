-- Names a customer used before, oldest first, so old documents, sheets and searches still find it.
ALTER TABLE companies ADD COLUMN former_names TEXT[] NOT NULL DEFAULT '{}';

-- Possible lenders, investors and buyers for a customer, not approached yet.
CREATE TABLE company_prospects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    company_id UUID NOT NULL
        REFERENCES companies(id),

    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),

    -- Null until someone says what they are.
    kind TEXT CHECK (kind IN ('lender', 'investor', 'buyer', 'partner')),

    note TEXT CHECK (char_length(note) <= 200),

    created_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_company_prospects_name
ON company_prospects(company_id, lower(name))
WHERE deleted_at IS NULL;
