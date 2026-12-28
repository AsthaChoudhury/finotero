-- Investors the team works with, typed in by an admin. Each customer's ask and industry are checked against them.
CREATE TABLE investors (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    name TEXT NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
    kind TEXT NOT NULL CHECK (kind IN ('EQUITY', 'DEBT_FUND', 'FAMILY_OFFICE', 'VENTURE_DEBT', 'STRATEGIC', 'OTHER')),

    -- Crore. Empty when the investor has not said.
    ticket_min NUMERIC(14, 4) CHECK (ticket_min >= 0),
    ticket_max NUMERIC(14, 4) CHECK (ticket_max > 0),
    -- Groups of business types, the same ones lender policies use. Empty when the investor has not said.
    industries TEXT[] NOT NULL DEFAULT '{}',
    stages TEXT CHECK (char_length(stages) <= 120),
    notes TEXT CHECK (char_length(notes) <= 300),

    -- Goes up by one on every save, so two people cannot overwrite each other.
    version BIGINT NOT NULL DEFAULT 1,

    created_by UUID NOT NULL
        REFERENCES users(id),
    updated_by UUID NOT NULL
        REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at TIMESTAMPTZ,

    CHECK (ticket_min <= ticket_max)
);

CREATE UNIQUE INDEX uq_investors_name ON investors(organization_id, lower(name)) WHERE deleted_at IS NULL;
