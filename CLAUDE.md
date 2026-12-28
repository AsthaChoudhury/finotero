# Finotero

CRM for a loan advisory team. Spring Boot + Postgres in `backend/`, React + Vite in `frontend/`.
Current work: rebuild the client's design. Read [docs/PLAN.md](docs/PLAN.md) first; it has status, design line ranges and build order.

## Run
- Postgres (:5432): `docker compose -f database/docker-compose.yml up -d` (Docker Desktop must be running)
- API (:8080): `cd backend && ./mvnw spring-boot:run`
- UI (:5173, proxies `/api` to :8080): `cd frontend && npm run dev`
- If :8080 is taken, set `SERVER_PORT`; the Vite proxy target must match.
- Never run `docker compose down -v` without asking. The local database holds imported customers, not just demo data.

## Test
- Frontend: `cd frontend && npm run lint && npm test && npm run build`
- Backend: `cd backend && ./mvnw test`. It uses the same local database, so ask first or point `DB_URL` at an empty one.

## Token rules
- Never read a whole file over 300 lines. Grep first, then read only the line ranges needed.
- Don't read `node_modules`, `dist`, `target`.
- Don't use subagents. Keep replies short.

## Rules
- `docs/reference/Finotero __ Scrrip (Copy)` is a spec only. Never copy its runtime code (`db`, `mcp`, `sample`).
- AI and Google calls go through the backend, never the browser.
- Schema changes are new Flyway files in `backend/src/main/resources/db/migration`.
