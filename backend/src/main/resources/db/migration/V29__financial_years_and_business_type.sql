-- Yearly figures typed in from a customer's accounts. One record per financial year.
CREATE TABLE financial_years (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    company_id UUID NOT NULL
        REFERENCES companies(id),

    -- The year it ends in: 2026 is FY26, April 2025 to March 2026.
    year INT NOT NULL CHECK (year BETWEEN 2000 AND 2100),

    basis TEXT NOT NULL CHECK (basis IN
        ('AUDITED', 'FILED', 'TAX_AUDIT', 'ITR', 'PROVISIONAL', 'CREDIT_REPORT', 'PROJECTED')),

    -- The document the figures came from.
    source TEXT CHECK (char_length(source) <= 200),

    -- Figure name to number. Amounts are in crore. A figure that is not on file is left out, never zero.
    figures JSONB NOT NULL CHECK (jsonb_typeof(figures) = 'object'),

    created_by UUID NOT NULL
        REFERENCES users(id),
    updated_by UUID NOT NULL
        REFERENCES users(id),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    deleted_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX uq_financial_years_company_year ON financial_years(company_id, year) WHERE deleted_at IS NULL;

-- Kind of business. It decides which figures matter for the customer. Empty until someone chooses.
ALTER TABLE companies ADD COLUMN business_type TEXT;
