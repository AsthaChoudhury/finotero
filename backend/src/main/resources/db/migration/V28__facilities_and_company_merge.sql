-- Loans a customer already has, typed in from sanction letters and loan statements. Amounts are in crore.
CREATE TABLE company_facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    company_id UUID NOT NULL
        REFERENCES companies(id),

    -- As written on the loan papers. It need not be a lender the team works with.
    lender TEXT NOT NULL CHECK (char_length(lender) BETWEEN 1 AND 120),
    facility_type TEXT CHECK (char_length(facility_type) <= 80),

    -- Four decimals, so an EMI of a few thousand rupees is not rounded away.
    sanctioned NUMERIC(14, 4) CHECK (sanctioned >= 0),
    outstanding NUMERIC(14, 4) CHECK (outstanding >= 0),
    emi NUMERIC(14, 4) CHECK (emi >= 0),

    -- Percent a year.
    rate NUMERIC(5, 2) CHECK (rate BETWEEN 0 AND 100),

    tenor_months INT CHECK (tenor_months BETWEEN 1 AND 600),
    maturity_date DATE,
    security TEXT CHECK (char_length(security) <= 300),

    created_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_company_facilities_company ON company_facilities(company_id) WHERE deleted_at IS NULL;

-- Set on a customer that was merged into another one. Such a customer is also deleted.
ALTER TABLE companies ADD COLUMN merged_into_id UUID REFERENCES companies(id);
