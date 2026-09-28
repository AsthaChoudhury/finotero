# Finotero

Loan-syndication CRM: customers (companies and their deals), lender files (applications), leads, documents, reminders and a credit-report reader.

- `backend/` — Spring Boot 3 (Java 21) + PostgreSQL, schema managed by Flyway (`src/main/resources/db/migration`).
- `frontend/` — React + Vite + TanStack Query. All data comes from the backend API.
- `database/docker-compose.yml` — a local Postgres 16 matching the dev defaults.
- `docs/reference/` — the original single-file prototype and old schema dumps, kept for reference only. The Flyway migrations are the source of truth for the schema.
- `frontend-org/` — an older copy of the frontend with no API layer; not used by the app.

## Running locally

```sh
docker compose -f database/docker-compose.yml up -d   # Postgres on :5432
cd backend && ./mvnw spring-boot:run                  # API on :8080
cd frontend && npm ci && npm run dev                  # UI on :5173, proxies /api to :8080
```

On first start an organisation and an admin (`admin@finotero.com` / `admin` in dev) are created; the admin must choose a new password on first sign-in.

Tests: `cd backend && ./mvnw test` (integration tests need the Postgres above), `cd frontend && npm run lint && npm run build`. CI runs the same (`.github/workflows/ci.yml`).

## Production

Run the backend with `SPRING_PROFILES_ACTIVE=prod`. The prod profile has no defaults for anything secret, so startup fails if one is missing:

| Variable | What it is |
|---|---|
| `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` | Postgres connection |
| `JWT_SECRET` | Base64-encoded HMAC key, at least 32 bytes (`openssl rand -base64 48`). Anyone with it can sign in as anyone. |
| `CORS_ALLOWED_ORIGINS` | The frontend's origin(s), comma-separated |
| `ADMIN_EMAIL` | Optional, first-run admin email (default `admin@finotero.com`) |
| `ADMIN_INITIAL_PASSWORD` | Optional. If unset, a random password is generated and logged once on first start |
| `APP_BUSINESS_ZONE` | Optional, time zone for login/outcome dates (default `Asia/Kolkata`) |
| `SHOW_SQL` | Optional, `true` to log SQL (off by default; logs bound values) |
