-- What a lender lends on, typed in by an admin. A lender can have one for each of its products.
CREATE TABLE lender_policies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),
    lender_id UUID NOT NULL
        REFERENCES lenders(id),

    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    -- Decides how the most it could lend is worked out.
    kind TEXT NOT NULL CHECK (kind IN ('WORKING_CAPITAL', 'TERM', 'OTHER')),
    -- Ids of our products it covers. Empty when the policy does not say.
    product_ids JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(product_ids) = 'array'),

    -- Rule name to value. Amounts are in crore. A rule the policy does not give is left out, never zero.
    criteria JSONB NOT NULL CHECK (jsonb_typeof(criteria) = 'object'),

    policy_date DATE NOT NULL,
    -- Where the rules came from: a product note, an email, a call.
    source TEXT CHECK (char_length(source) <= 200),
    notes TEXT CHECK (char_length(notes) <= 1000),

    -- Goes up by one on every save, so two people cannot overwrite each other.
    version BIGINT NOT NULL DEFAULT 1,

    created_by UUID NOT NULL
        REFERENCES users(id),
    updated_by UUID NOT NULL
        REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_lender_policies_name ON lender_policies(lender_id, lower(name)) WHERE deleted_at IS NULL;
CREATE INDEX idx_lender_policies_org ON lender_policies(organization_id) WHERE deleted_at IS NULL;

-- The policy as it was before each change or removal.
CREATE TABLE lender_policy_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    policy_id UUID NOT NULL
        REFERENCES lender_policies(id),
    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    version BIGINT NOT NULL,
    before JSONB NOT NULL CHECK (jsonb_typeof(before) = 'object'),

    -- Who made the change that replaced it.
    changed_by UUID NOT NULL
        REFERENCES users(id),
    changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    UNIQUE (policy_id, version)
);

-- Why the lender said no, from a fixed list. Only on rejected files.
ALTER TABLE applications
    ADD COLUMN decline_reasons TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN decline_note TEXT CHECK (char_length(decline_note) <= 300);

-- Lenders ask for both. Empty until someone types them.
ALTER TABLE companies
    ADD COLUMN established_year INT CHECK (established_year BETWEEN 1800 AND 2100),
    ADD COLUMN credit_rating TEXT CHECK (credit_rating IN ('AAA', 'AA+', 'AA', 'AA-', 'A+', 'A', 'A-',
        'BBB+', 'BBB', 'BBB-', 'BB+', 'BB', 'BB-', 'B+', 'B', 'B-', 'C', 'D'));
