-- Each person's own starred customers, in the order they chose.
CREATE TABLE company_stars (
    user_id UUID NOT NULL
        REFERENCES users(id),

    company_id UUID NOT NULL
        REFERENCES companies(id),

    organization_id UUID NOT NULL
        REFERENCES organizations(id),

    position INT NOT NULL CHECK (position >= 0),

    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),

    PRIMARY KEY (user_id, company_id)
);

CREATE INDEX idx_company_stars_company ON company_stars(company_id);
