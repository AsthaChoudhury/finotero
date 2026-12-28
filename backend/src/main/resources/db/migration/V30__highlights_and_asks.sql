-- What goes on a customer's one-pager. One record per customer, shared by everyone who can see it.
CREATE TABLE company_highlights (
    company_id UUID PRIMARY KEY
        REFERENCES companies(id),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    -- [{key, top}] in order. Null until someone chooses; until then the app shows the main figures on file.
    picks JSONB CHECK (picks IS NULL OR jsonb_typeof(picks) = 'array'),
    -- Keys that were on offer when someone last chose. Anything else is new and is added by itself.
    seen JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(seen) = 'array'),

    -- Typed in by us: {key: {text, big}}, [{id, label, text, big}], [{title, lines}], [{name, phone, email}].
    facts JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(facts) = 'object'),
    others JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(others) = 'array'),
    sections JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(sections) = 'array'),
    contacts JSONB NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(contacts) = 'array'),

    -- Goes up by one on every save, so two people cannot overwrite each other.
    version BIGINT NOT NULL DEFAULT 1,

    updated_by UUID NOT NULL
        REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- What a one-pager asks for: one for the deal, and one for a lender file where it differs.
CREATE TABLE deal_asks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),
    deal_id UUID NOT NULL
        REFERENCES deals(id),
    -- Null for the deal's own ask.
    application_id UUID
        REFERENCES applications(id),

    -- In crore.
    amount NUMERIC(14,4) CHECK (amount > 0),
    up_to BOOLEAN NOT NULL,
    product TEXT CHECK (char_length(product) <= 80),
    tenor TEXT CHECK (char_length(tenor) <= 40),
    purpose TEXT CHECK (char_length(purpose) <= 120),
    security TEXT CHECK (char_length(security) <= 160),

    updated_by UUID NOT NULL
        REFERENCES users(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX uq_deal_asks_deal ON deal_asks(deal_id) WHERE application_id IS NULL;
CREATE UNIQUE INDEX uq_deal_asks_application ON deal_asks(application_id) WHERE application_id IS NOT NULL;
