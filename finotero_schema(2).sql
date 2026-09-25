-- =============================================================================
-- Finotero — PostgreSQL schema (v1)
-- Derived from finotero-v58-audit-fix.html. Today the app keeps three JSON
-- blobs in shared storage: 'finotero:book', 'finotero:leads',
-- 'finotero:analyses'. This schema normalises them into tables.
--
-- Mapping conventions
--   * IDs are TEXT so the app's existing short hex ids (e.g. 'cc99c32fe')
--     import unchanged; new rows default to a UUID string.
--   * The app's _ts / _by on every record  -> updated_at / updated_by
--   * The app's tombstones (S.tombs)       -> deleted_at (soft delete)
--   * Amounts are in ₹ Crore, as the app displays them.
--   * Comments marked "app:" give the original JSON field name.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()

-- Shared trigger: keep updated_at current on every UPDATE
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 1. USERS  (app: S.users)
-- -----------------------------------------------------------------------------
CREATE TABLE users (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name             TEXT        NOT NULL,
    username         TEXT        NOT NULL,
    role             TEXT        NOT NULL CHECK (role IN ('admin','agent')),
    password_hash    TEXT        NOT NULL DEFAULT '',   -- app: pinHash (hash server-side, e.g. bcrypt/argon2)
    must_set_pin     BOOLEAN     NOT NULL DEFAULT TRUE, -- app: mustSetPin
    must_change      BOOLEAN     NOT NULL DEFAULT FALSE,-- app: mustChange
    seen_assign_at   TIMESTAMPTZ,                       -- app: localStorage 'finotero:seenAssign:<id>'
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    deleted_at       TIMESTAMPTZ
);
CREATE UNIQUE INDEX users_username_uq ON users (lower(username)) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_users_upd BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. WORKSPACE SETTINGS  (app: remPushDays, remDefaultWin, defaultProduct)
--    Single-row table.
-- -----------------------------------------------------------------------------
CREATE TABLE workspace_settings (
    id               SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    rem_push_days    INTEGER NOT NULL DEFAULT 3,
    rem_default_win  TEXT    NOT NULL DEFAULT 'now' CHECK (rem_default_win IN ('now','3d','1w','all')),
    default_product  TEXT    NOT NULL DEFAULT 'TL',
    data_version     INTEGER NOT NULL DEFAULT 50,          -- app: dataVersion
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),   -- app: _setTs
    updated_by       TEXT REFERENCES users(id)
);
INSERT INTO workspace_settings (id) VALUES (1);

-- -----------------------------------------------------------------------------
-- 3. LENDERS + empanelment agreement  (app: S.lenders, keyed by name)
-- -----------------------------------------------------------------------------
CREATE TABLE lenders (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name             TEXT        NOT NULL,
    spoc             TEXT        NOT NULL DEFAULT '',
    email            TEXT        NOT NULL DEFAULT '',
    payout_pct       NUMERIC(6,3),                         -- app: payoutPct
    agr_status       TEXT        NOT NULL DEFAULT 'pending'
                     CHECK (agr_status IN ('pending','drafted','sent','signed','live')),
    agr_text         TEXT        NOT NULL DEFAULT '',
    agr_date         DATE,
    agr_validity_m   INTEGER,                              -- months
    agr_approved_at  TIMESTAMPTZ,
    agr_sent_at      TIMESTAMPTZ,
    agr_live_at      TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    deleted_at       TIMESTAMPTZ
);
CREATE UNIQUE INDEX lenders_name_uq ON lenders (lower(name)) WHERE deleted_at IS NULL;
CREATE TRIGGER trg_lenders_upd BEFORE UPDATE ON lenders FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. CUSTOMERS + mandate  (app: S.customers, migC)
--    Ownership lives here: every file/doc/reminder under a customer belongs
--    to customers.assigned_to.
-- -----------------------------------------------------------------------------
CREATE TABLE customers (
    id                   TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name                 TEXT        NOT NULL,
    entity_type          TEXT        NOT NULL DEFAULT ''
                         CHECK (entity_type IN ('','Sole Proprietorship','Private Limited Company','Partnership Firm/LLP')),
    existing_lender      TEXT        NOT NULL DEFAULT '',  -- app: fi (free text; lender on file, used for renewals)
    amount_cr            NUMERIC(14,2),                    -- app: amt
    product              TEXT        NOT NULL DEFAULT '',
    referred_by          TEXT        NOT NULL DEFAULT '',  -- app: referredBy
    email                TEXT        NOT NULL DEFAULT '',
    phone                TEXT        NOT NULL DEFAULT '',
    renewal_date         DATE,
    renewal_status       TEXT        NOT NULL DEFAULT ''
                         CHECK (renewal_status IN ('','Due','Under discussion','Applied','Renewed','Dropped')),
    remarks              TEXT        NOT NULL DEFAULT '',  -- app appends dated activity lines here
    drive_link           TEXT        NOT NULL DEFAULT '',
    -- status-update cadence
    cadence              TEXT        NOT NULL DEFAULT 'weekly'
                         CHECK (cadence IN ('3day','weekly','fortnight','monthly','off')),
    last_status_at       DATE,
    -- assignment
    assigned_to          TEXT REFERENCES users(id),        -- app: assignedTo ('' = unassigned / admin inbox)
    assigned_at          TIMESTAMPTZ,                      -- app: assignTs
    assigned_by          TEXT REFERENCES users(id),        -- app: assignBy
    -- mandate
    mandate_status       TEXT        NOT NULL DEFAULT 'pending'
                         CHECK (mandate_status IN ('pending','drafted','sent','signed','fwd')),
    mandate_fee_pct      NUMERIC(6,3),
    mandate_date         DATE,
    mandate_validity_m   INTEGER,
    mandate_trigger      TEXT        NOT NULL DEFAULT 'disbursement'
                         CHECK (mandate_trigger IN ('disbursement','sanction')),
    mandate_exclusive    TEXT        NOT NULL DEFAULT 'Non-exclusive'
                         CHECK (mandate_exclusive IN ('Non-exclusive','Exclusive')),
    mandate_min_fee      NUMERIC(14,2),
    mandate_text         TEXT        NOT NULL DEFAULT '',
    mandate_approved_at  TIMESTAMPTZ,
    mandate_sent_at      TIMESTAMPTZ,
    mandate_fwd_at       TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),  -- app: createdAt
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by           TEXT REFERENCES users(id),
    deleted_at           TIMESTAMPTZ
);
CREATE INDEX customers_assigned_idx ON customers (assigned_to) WHERE deleted_at IS NULL;
CREATE INDEX customers_renewal_idx  ON customers (renewal_date) WHERE deleted_at IS NULL;
CREATE INDEX customers_name_idx     ON customers (lower(name));
CREATE TRIGGER trg_customers_upd BEFORE UPDATE ON customers FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. APPLICATIONS — one lender file per customer × lender  (app: S.apps, migA)
-- -----------------------------------------------------------------------------
CREATE TABLE applications (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    customer_id      TEXT        NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    lender_id        TEXT        REFERENCES lenders(id),   -- app: lender (name); NULL = 'Unassigned'
    product          TEXT        NOT NULL DEFAULT '',
    status           TEXT        NOT NULL DEFAULT 'meeting'
                     CHECK (status IN ('meeting','mandate','docs','login','feedback','queries','pd',
                                       'legal','sanction','ts','disbpend','disbursed',
                                       'hold','rejected','custrej')),
    stage_at         DATE,                                 -- date entered current stage
    login_date       DATE,
    logged_amt_cr    NUMERIC(14,2),                        -- app: loggedAmt
    sanctioned_amt_cr NUMERIC(14,2),                       -- app: sanctionedAmt
    outcome_date     DATE,
    remarks_lender   TEXT        NOT NULL DEFAULT '',
    next_action      TEXT        NOT NULL DEFAULT '',
    next_date        DATE,
    snooze_until     DATE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    deleted_at       TIMESTAMPTZ
);
CREATE INDEX applications_customer_idx ON applications (customer_id) WHERE deleted_at IS NULL;
CREATE INDEX applications_lender_idx   ON applications (lender_id)   WHERE deleted_at IS NULL;
CREATE INDEX applications_status_idx   ON applications (status)      WHERE deleted_at IS NULL;
CREATE INDEX applications_next_idx     ON applications (next_date)   WHERE deleted_at IS NULL;
CREATE TRIGGER trg_applications_upd BEFORE UPDATE ON applications FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5a. Stage history  (app: apps[].hist = [{from,to,at,by}])
CREATE TABLE application_stage_history (
    id               BIGSERIAL PRIMARY KEY,
    application_id   TEXT        NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
    from_status      TEXT,
    to_status        TEXT        NOT NULL,
    changed_on       DATE        NOT NULL DEFAULT CURRENT_DATE,   -- app: at
    changed_by       TEXT REFERENCES users(id),                   -- app: by
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX stage_hist_app_idx ON application_stage_history (application_id, changed_on);

-- -----------------------------------------------------------------------------
-- 6. DOCUMENT CHECKLIST TEMPLATE  (app: DOC_SETS / S.docSets)
--    entity type -> category -> ordered list of document names. Admin-editable.
-- -----------------------------------------------------------------------------
CREATE TABLE doc_checklist_items (
    id               BIGSERIAL PRIMARY KEY,
    entity_type      TEXT        NOT NULL
                     CHECK (entity_type IN ('Sole Proprietorship','Private Limited Company','Partnership Firm/LLP')),
    category         TEXT        NOT NULL,   -- e.g. 'Company KYC', 'Additional Docs'
    doc_name         TEXT        NOT NULL,
    sort_order       INTEGER     NOT NULL DEFAULT 0,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    UNIQUE (entity_type, doc_name)
);
CREATE TRIGGER trg_docitems_upd BEFORE UPDATE ON doc_checklist_items FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. CUSTOMER DOCUMENT STATUS  (app: S.docs[customerId][docName] = {st,src,link,at})
-- -----------------------------------------------------------------------------
CREATE TABLE customer_documents (
    customer_id      TEXT        NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
    doc_name         TEXT        NOT NULL,
    status           TEXT        NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','received','sent','query')),
    source           TEXT        NOT NULL DEFAULT '',   -- app: src, e.g. 'Drive · auto-read'
    link             TEXT        NOT NULL DEFAULT '',
    received_at      TEXT        NOT NULL DEFAULT '',   -- app: at (stored as free text in the app)
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    PRIMARY KEY (customer_id, doc_name)
);
CREATE TRIGGER trg_custdocs_upd BEFORE UPDATE ON customer_documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. LENDER EMPANELMENT DOCUMENTS  (app: S.ldocs[lenderName][docName])
--    Default list in app: LENDER_DOCS (DSA agreement, payout grid, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE lender_documents (
    lender_id        TEXT        NOT NULL REFERENCES lenders(id) ON DELETE CASCADE,
    doc_name         TEXT        NOT NULL,
    status           TEXT        NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','received','sent','query')),
    source           TEXT        NOT NULL DEFAULT '',
    link             TEXT        NOT NULL DEFAULT '',
    received_at      TEXT        NOT NULL DEFAULT '',
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    PRIMARY KEY (lender_id, doc_name)
);
CREATE TRIGGER trg_lenddocs_upd BEFORE UPDATE ON lender_documents FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 9. MEETINGS / CALLS / VISITS / REMINDERS  (app: S.meetings)
--    app: who = {type:'cust'|'lender', id}; 'link' is derived, not stored.
-- -----------------------------------------------------------------------------
CREATE TABLE meetings (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    meet_date        DATE        NOT NULL,              -- app: date
    meet_time        TIME,                              -- app: time
    kind             TEXT        NOT NULL DEFAULT 'meeting'
                     CHECK (kind IN ('meeting','call','visit','task')),   -- app: type
    title            TEXT        NOT NULL DEFAULT '',
    note             TEXT        NOT NULL DEFAULT '',
    customer_id      TEXT REFERENCES customers(id) ON DELETE CASCADE,
    lender_id        TEXT REFERENCES lenders(id)   ON DELETE CASCADE,
    created_by       TEXT REFERENCES users(id),         -- app: by
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    deleted_at       TIMESTAMPTZ,
    CHECK (customer_id IS NULL OR lender_id IS NULL)
);
CREATE INDEX meetings_date_idx     ON meetings (meet_date) WHERE deleted_at IS NULL;
CREATE INDEX meetings_customer_idx ON meetings (customer_id);
CREATE INDEX meetings_lender_idx   ON meetings (lender_id);
CREATE TRIGGER trg_meetings_upd BEFORE UPDATE ON meetings FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. LEADS  (app: 'finotero:leads' -> leads[], migLead)
-- -----------------------------------------------------------------------------
CREATE TABLE leads (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name             TEXT        NOT NULL DEFAULT '',
    phone            TEXT        NOT NULL DEFAULT '',
    phone2           TEXT        NOT NULL DEFAULT '',
    email            TEXT        NOT NULL DEFAULT '',
    company          TEXT        NOT NULL DEFAULT '',
    title            TEXT        NOT NULL DEFAULT '',   -- job title
    city             TEXT        NOT NULL DEFAULT '',
    industry         TEXT        NOT NULL DEFAULT '',
    country          TEXT        NOT NULL DEFAULT '',
    website          TEXT        NOT NULL DEFAULT '',
    linkedin         TEXT        NOT NULL DEFAULT '',
    ref              TEXT        NOT NULL DEFAULT '',   -- reference URL (e.g. zaubacorp)
    source           TEXT        NOT NULL DEFAULT '',   -- e.g. 'Imported list'
    seen_on          TEXT        NOT NULL DEFAULT '',   -- app: seenOn
    product          TEXT        NOT NULL DEFAULT '',
    stage            TEXT        NOT NULL DEFAULT 'new'
                     CHECK (stage IN ('new','contacted','interested','qualified','junk','converted')),
    assigned_to      TEXT REFERENCES users(id),
    note             TEXT        NOT NULL DEFAULT '',
    next_at          DATE,                              -- follow-up date
    customer_id      TEXT REFERENCES customers(id) ON DELETE SET NULL,  -- set on conversion
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_by       TEXT REFERENCES users(id),
    deleted_at       TIMESTAMPTZ
);
CREATE INDEX leads_assigned_idx ON leads (assigned_to, stage) WHERE deleted_at IS NULL;
CREATE INDEX leads_next_idx     ON leads (next_at)            WHERE deleted_at IS NULL;
CREATE INDEX leads_phone_idx    ON leads (phone);
CREATE TRIGGER trg_leads_upd BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10a. Lead change requests — agent edits need admin approval  (app: reqs[])
CREATE TABLE lead_change_requests (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    lead_id          TEXT        NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
    requested_by     TEXT        NOT NULL REFERENCES users(id),   -- app: by
    requested_at     TIMESTAMPTZ NOT NULL DEFAULT now(),          -- app: at
    changes          JSONB       NOT NULL,   -- {"field": {"from": "...", "to": "..."}}
    reason           TEXT        NOT NULL DEFAULT '',
    status           TEXT        NOT NULL DEFAULT 'pending'
                     CHECK (status IN ('pending','approved','rejected','superseded')),
    decided_by       TEXT REFERENCES users(id),
    decided_at       TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX lead_req_pending_idx ON lead_change_requests (status, requested_at);
CREATE INDEX lead_req_lead_idx    ON lead_change_requests (lead_id);
CREATE TRIGGER trg_leadreq_upd BEFORE UPDATE ON lead_change_requests FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. CREDIT ANALYSES  (app: 'finotero:analyses' -> items[])
--     Parsed financials and computed ratios are nested objects in the app,
--     so they are kept as JSONB.
-- -----------------------------------------------------------------------------
CREATE TABLE credit_analyses (
    id               TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
    name             TEXT        NOT NULL,
    customer_id      TEXT REFERENCES customers(id) ON DELETE SET NULL,
    parsed_data      JSONB       NOT NULL,   -- app: d   (revenue, ebitda, netWorth, ca, cl, ...)
    computed         JSONB,                  -- app: c   (MPBF, current ratio, etc.)
    insights         JSONB,                  -- app: ins ([{sev:'bad'|'warn'|..., ...}])
    full_report      JSONB,                  -- app: full
    bad_count        INTEGER     NOT NULL DEFAULT 0,   -- app: counts.bad
    warn_count       INTEGER     NOT NULL DEFAULT 0,   -- app: counts.warn
    created_by       TEXT REFERENCES users(id),         -- app: by
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),-- app: at
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    deleted_at       TIMESTAMPTZ
);
CREATE INDEX analyses_customer_idx ON credit_analyses (customer_id);
CREATE INDEX analyses_creator_idx  ON credit_analyses (created_by);
CREATE TRIGGER trg_analyses_upd BEFORE UPDATE ON credit_analyses FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- -----------------------------------------------------------------------------
-- 12. DATA SOURCE CONNECTIONS  (app: S.sources / S.drive / S.gmail)
--     In the app these are per-browser, not part of the shared book, so they
--     are keyed per user here. Store OAuth tokens encrypted, never plain.
-- -----------------------------------------------------------------------------
CREATE TABLE user_integrations (
    user_id          TEXT        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    source           TEXT        NOT NULL CHECK (source IN ('drive','wa','mail')),
    connected        BOOLEAN     NOT NULL DEFAULT FALSE,
    last_synced_at   TIMESTAMPTZ,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, source)
);
CREATE TRIGGER trg_integr_upd BEFORE UPDATE ON user_integrations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
