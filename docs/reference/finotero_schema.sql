-- =====================================================================
-- Finotero pipeline schema (PostgreSQL 14+)
-- Derived from Finotero_Workbook_rough.xlsx, sheets "Tech dump" (248 rows)
-- and "Aug26" (137 rows).
--
-- Grain of the sheet: one row = one customer requirement sent to one lender
-- for one product. That row becomes `applications`. Everything that repeats
-- across a customer's rows (AMT, FI plan, customer remarks, mandate) moves
-- up to `deals`.
--
-- ASSUMPTION TO CONFIRM: all amounts are Rs crore (remarks say "1-2cr",
-- "5cr" against the same figures). Columns are suffixed _cr on that basis.
-- =====================================================================

-- ---------- people ---------------------------------------------------

-- "Assigned" column (Aug26 dropdown: AKP, Alok, Maahir, PG, Aman, rahul)
CREATE TABLE users (
  id          BIGSERIAL PRIMARY KEY,
  short_code  TEXT NOT NULL UNIQUE,          -- 'PG', 'AKP'
  full_name   TEXT,
  email       TEXT UNIQUE,
  role        TEXT NOT NULL DEFAULT 'rm' CHECK (role IN ('admin','rm','viewer')),
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- "Referred by": free text, often several people joined by '/',
-- sometimes person+org ("Jitesh-MStack", "Ankit verma-air8"), sometimes a fund ("Omnivore")
CREATE TABLE referrers (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  organisation  TEXT,
  user_id       BIGINT REFERENCES users(id),   -- set when the referrer is internal (e.g. 'PG', 'Maahir')
  UNIQUE (name, organisation)
);

-- ---------- customers ------------------------------------------------

-- e.g. "congruence group" -> SARF, BBm, Bestbuy appear as separate borrowers
CREATE TABLE company_groups (
  id    BIGSERIAL PRIMARY KEY,
  name  TEXT NOT NULL UNIQUE
);

-- "Name" / "Customer". Raw cells mix legal name, brand, city, phone, URL:
-- "AquaExchange Agritech Private Limited -vijaywada:9640092228"
CREATE TABLE companies (
  id            BIGSERIAL PRIMARY KEY,
  legal_name    TEXT NOT NULL,
  display_name  TEXT,                        -- brand, e.g. 'Zappfresh', 'Cornea World'
  group_id      BIGINT REFERENCES company_groups(id),
  city          TEXT,
  website       TEXT,
  sector        TEXT,
  raw_name      TEXT,                        -- original sheet cell, kept for traceability
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX companies_legal_name_idx ON companies (lower(legal_name));

-- phone numbers / emails / names currently embedded in Name and Remarks
CREATE TABLE contacts (
  id           BIGSERIAL PRIMARY KEY,
  company_id   BIGINT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name         TEXT,
  designation  TEXT,
  phone        TEXT,
  email        TEXT,
  is_primary   BOOLEAN NOT NULL DEFAULT FALSE
);

-- ---------- lenders --------------------------------------------------

CREATE TABLE lenders (
  id          BIGSERIAL PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,          -- canonical: 'Lighthouse Canton', 'ABC', 'Tap'
  lender_type TEXT,                          -- bank / NBFC / fintech / fund / platform (fill manually)
  is_active   BOOLEAN NOT NULL DEFAULT TRUE
);

-- sheet spellings vary: 'LHC', 'LightHC', 'LHC ', 'abc-treds', 'ABC-Treds', 'jio', 'Jio'
CREATE TABLE lender_aliases (
  alias      TEXT PRIMARY KEY,               -- store lower(trim(alias))
  lender_id  BIGINT NOT NULL REFERENCES lenders(id) ON DELETE CASCADE
);

-- ---------- lookups (seeded from the sheet's own dropdowns) ----------

CREATE TABLE products (
  code       TEXT PRIMARY KEY,
  label      TEXT NOT NULL,
  is_active  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE application_statuses (
  code        TEXT PRIMARY KEY,
  label       TEXT NOT NULL,
  category    TEXT NOT NULL CHECK (category IN ('open','won','lost','paused')),
  sort_order  INT  NOT NULL
);

-- ---------- deals (one customer requirement / mandate) ----------------

-- Insolare has Mandate=Yes for PID (Tap) and Mandate=No for Leasing (ORIX),
-- so mandate lives on the deal, not the company.
CREATE TABLE deals (
  id                    BIGSERIAL PRIMARY KEY,
  company_id            BIGINT NOT NULL REFERENCES companies(id),
  owner_user_id         BIGINT REFERENCES users(id),
  title                 TEXT,                       -- e.g. 'Stch.ai - 40cr total'
  requested_amount_cr   NUMERIC(14,4),              -- Tech dump "AMT"
  fi_plan_raw           TEXT,                       -- Tech dump "FI" (lender shortlist as typed)
  mandate_status        TEXT NOT NULL DEFAULT 'pending'
                          CHECK (mandate_status IN ('pending','signed','declined')),
  mandate_signed_on     DATE,
  mandate_fee_pct       NUMERIC(6,3),               -- Tech dump "Mandate Fee %" (empty today)
  status                TEXT NOT NULL DEFAULT 'active'
                          CHECK (status IN ('active','closed_won','closed_lost','on_hold')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX deals_company_idx ON deals (company_id);

CREATE TABLE deal_referrers (
  deal_id      BIGINT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  referrer_id  BIGINT NOT NULL REFERENCES referrers(id),
  PRIMARY KEY (deal_id, referrer_id)
);

-- ---------- applications (one row of the sheet) ----------------------

CREATE TABLE applications (
  id                    BIGSERIAL PRIMARY KEY,
  deal_id               BIGINT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  lender_id             BIGINT REFERENCES lenders(id),        -- NULL = sheet's 'Unassigned' / '-'
  product_code          TEXT REFERENCES products(code),
  status_code           TEXT NOT NULL REFERENCES application_statuses(code),
  assigned_user_id      BIGINT REFERENCES users(id),          -- Aug26 "Assigned" (varies within a customer)
  is_renewal            BOOLEAN NOT NULL DEFAULT FALSE,       -- 'Tap-renewal', product 'Renewal-SCF'
  logged_amount_cr      NUMERIC(14,4),                        -- Tech dump "Logged Amt" / Aug26 "Amount"
  sanctioned_amount_cr  NUMERIC(14,4),                        -- "Sanctioned Amt"
  commission_pct        NUMERIC(6,3),                         -- remarks: "commission here is 2%"
  login_date            DATE,
  decision_date         DATE,                                 -- "Sanction/Rejected Date"
  renewal_date          DATE,   -- stored, not derived: 54 Tech dump rows have it without a decision date
  renewal_status        TEXT,                                 -- empty in both sheets today
  next_action           TEXT,
  next_followup_date    DATE,                                 -- "Next Action Date" / "Next Follow-up date"
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (sanctioned_amount_cr IS NULL OR sanctioned_amount_cr >= 0),
  CHECK (logged_amount_cr     IS NULL OR logged_amount_cr     >= 0)
);
CREATE INDEX applications_deal_idx     ON applications (deal_id);
CREATE INDEX applications_lender_idx   ON applications (lender_id);
CREATE INDEX applications_status_idx   ON applications (status_code);
CREATE INDEX applications_followup_idx ON applications (next_followup_date)
  WHERE next_followup_date IS NOT NULL;

-- "Disbursed Amt" becomes rows, because statuses include
-- 'Partial Disbursement' and 'Disb Enhance' (more than one tranche).
CREATE TABLE disbursements (
  id              BIGSERIAL PRIMARY KEY,
  application_id  BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  amount_cr       NUMERIC(14,4) NOT NULL CHECK (amount_cr > 0),
  disbursed_on    DATE,
  note            TEXT,
  created_by      BIGINT REFERENCES users(id),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX disbursements_app_idx ON disbursements (application_id);

-- replaces overwriting the Status cell; gives you stage ageing
CREATE TABLE application_status_history (
  id              BIGSERIAL PRIMARY KEY,
  application_id  BIGINT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  from_status     TEXT REFERENCES application_statuses(code),
  to_status       TEXT NOT NULL REFERENCES application_statuses(code),
  changed_by      BIGINT REFERENCES users(id),
  changed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  note            TEXT
);
CREATE INDEX ash_app_idx ON application_status_history (application_id, changed_at);

-- "Remarks" and "Remarks-Lender" are running logs: "2/7: data shared 15/7: query ..."
-- Split each "d/m:" entry into its own row.
--   application_id NULL  -> deal-level note   (from "Remarks")
--   application_id set   -> lender-level note (from "Remarks-Lender", or Aug26 "Remarks")
CREATE TABLE notes (
  id              BIGSERIAL PRIMARY KEY,
  deal_id         BIGINT NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  application_id  BIGINT REFERENCES applications(id) ON DELETE CASCADE,
  author_user_id  BIGINT REFERENCES users(id),
  note_date       DATE,                                   -- parsed from the "d/m:" prefix
  body            TEXT NOT NULL,
  source          TEXT NOT NULL DEFAULT 'app' CHECK (source IN ('app','import')),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notes_deal_idx ON notes (deal_id, note_date);
CREATE INDEX notes_app_idx  ON notes (application_id, note_date);

-- ---------- flat view that reproduces the "Tech dump" layout -----------

CREATE VIEW v_pipeline AS
SELECT
  a.id                                   AS application_id,
  c.legal_name                           AS name,
  d.fi_plan_raw                          AS fi,
  d.requested_amount_cr                  AS amt,
  a.login_date,
  a.product_code                         AS product,
  COALESCE(l.name, 'Unassigned')         AS lender,
  s.label                                AS status,
  s.category                             AS status_category,
  a.decision_date                        AS sanction_rejected_date,
  a.renewal_date,
  a.renewal_status,
  u.short_code                           AS assigned,
  a.logged_amount_cr                     AS logged_amt,
  a.sanctioned_amount_cr                 AS sanctioned_amt,
  COALESCE((SELECT SUM(x.amount_cr) FROM disbursements x
            WHERE x.application_id = a.id), 0) AS disbursed_amt,
  a.next_action,
  a.next_followup_date                   AS next_action_date,
  d.mandate_status,
  d.mandate_fee_pct
FROM applications a
JOIN deals d                     ON d.id = a.deal_id
JOIN companies c                 ON c.id = d.company_id
JOIN application_statuses s      ON s.code = a.status_code
LEFT JOIN lenders l              ON l.id = a.lender_id
LEFT JOIN users u                ON u.id = a.assigned_user_id;

-- ---------- seed: products (Aug26 dropdown, superset of Tech dump) ----

INSERT INTO products (code, label) VALUES
 ('VFS','VFS'),('PID','PID'),('NF','NF'),('PID/SID','PID/SID'),('SID','SID'),
 ('NBFC Lending','NBFC Lending'),('Leasing','Leasing'),('HNI','HNI'),('WCDL','WCDL'),
 ('B.L','B.L'),('LAP','LAP'),('Export Financing','Export Financing'),('CF','CF'),
 ('Equity','Equity'),('LCBD','LCBD'),('B2S2','B2S2'),('enhancement','enhancement'),
 ('Acquistion','Acquisition'),('BG','BG'),('Trade','Trade'),('TL','TL'),
 ('Promoter Funding','Promoter Funding'),('Treds','TReDS'),('Project funding','Project funding'),
 ('ipo','IPO'),('Renewal-SCF','Renewal-SCF'),('Corporate Card','Corporate Card'),
 ('Import Financing','Import Financing'),('Venture debt','Venture debt'),('I/E','I/E'),('LAS','LAS');

-- ---------- seed: statuses (Aug26 dropdown; covers every Tech dump value) ----
-- category and sort_order are a PROPOSAL - confirm with the team.
INSERT INTO application_statuses (code, label, category, sort_order) VALUES
 ('yet_to_send',              'Yet to send',               'open',    10),
 ('mandate_sign',             'Mandate Sign',              'open',    20),
 ('docs_pending',             'Docs Pending',              'open',    30),
 ('meeting_pending',          'Meeting Pending',           'open',    40),
 ('lender_feedback_awaited',  'Lender Feedback awaited',   'open',    50),
 ('queries_revert_pending',   'Queries Revert Pending',    'open',    60),
 ('pd_call',                  'PD Call',                   'open',    70),
 ('credit_committee',         'Credit Committee',          'open',    80),
 ('ts_acceptance_pending',    'TS Acceptance Pending',     'open',    90),
 ('sanction_awaited',         'Sanction awaited',          'open',   100),
 ('legal_vet',                'Legal vet',                 'open',   110),
 ('disbursement_pending',     'Disbursement Pending',      'open',   120),
 ('partial_disbursement',     'Partial Disbursement',      'won',    130),
 ('disbursed',                'Disbursed',                 'won',    140),
 ('disb_enhance',             'Disb Enhance',              'won',    150),
 ('hold',                     'Hold',                      'paused', 200),
 ('no_connect',               'No connect/Response Lead',  'paused', 210),
 ('rejected',                 'Rejected',                  'lost',   300),
 ('customer_rejected',        'Customer rejected',         'lost',   310);

-- ---------- seed: users (Aug26 "Assigned" dropdown) --------------------
INSERT INTO users (short_code) VALUES ('AKP'),('Alok'),('Maahir'),('PG'),('Aman'),('rahul');
