-- Who to reach out to and who we want to work with. Until now these lived in
-- one browser's localStorage, so they were neither shared nor backed up.
CREATE TABLE lender_plans (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    lender_id UUID NOT NULL
        REFERENCES lenders(id),

    -- later: reach out later; target: want to work with
    kind TEXT NOT NULL CHECK (kind IN ('later', 'target')),

    due_on DATE,
    note TEXT CHECK (char_length(note) <= 200),

    lender_type TEXT CHECK (lender_type IN ('bank', 'nbfc', 'fintech', 'fund', 'other')),
    outreach_status TEXT CHECK (outreach_status IN ('reached', 'talks', 'empanelled')),

    done_on DATE,

    created_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    deleted_at TIMESTAMPTZ
);

-- One open plan of each kind per lender. Finished ones stay as history.
CREATE UNIQUE INDEX uq_lender_plans_open
ON lender_plans(organization_id, lender_id, kind)
WHERE deleted_at IS NULL AND done_on IS NULL;

CREATE INDEX idx_lender_plans_org ON lender_plans(organization_id) WHERE deleted_at IS NULL;
