# HERMES DATA PARITY — AUDIT (Phase 1)

Architecture: Next.js (App Router, TS) + Tailwind + Three.js office scene.
Server adapters:
- `lib/hermes-api.ts` — `HermesApiClient`, Bearer-auth, points at the **API Server** (official). Mostly correct.
- `lib/api-remote.ts` — Bearer-auth, points at the **Dashboard API** (`/api/...`). Used by main dashboard/office/board.
- `lib/api.ts` — legacy **Hermes CLI** (`hermes profile list` text-parse). Used only by `app/api/folders`. Dead in prod.
- `lib/hermes-client.ts` — legacy OAuth dashboard client. Not used by any active route.

Authoritative contract = repo `openapi.json` (232 paths, dashboard API) + official API-Server docs
(Runs/Chat/Responses/capabilities under the OpenAI-compatible `/v1` + `/api` API server).
NOTE: the API server's `/v1/*` endpoints are **NOT** in openapi.json (separate OpenAI-compat surface).

## Root causes found
1. **Skills path wrong.** `client.listSkills` → `GET /v1/skills`. Dashboard API = `GET /api/skills`. 404/empty.
2. **Toolsets path wrong.** `client.listToolsets` → `GET /v1/toolsets`. Dashboard = `GET /api/tools/toolsets`. 404/empty.
3. **Jobs PATCH vs PUT.** `client.patchJob` → `PATCH /api/cron/jobs/{id}`. Spec = `PUT`. 405.
4. **Jobs trigger path wrong.** `client.triggerJob` → `POST /api/cron/jobs/{id}/trigger`. Spec = `/api/cron/jobs/{id}/run`.
5. **Session create POST unsupported.** `/api/sessions` spec = GET only. Sessions "New Session" POST may 404.
6. **Session fork unsupported.** `client.forkSession` → `POST /api/sessions/{id}/fork`. Not in spec.
7. **Runs list has no upstream source.** `GET /api/hermes/runs?limit=50` has no backend route (route.ts is POST-only)
   and no upstream `/v1/runs` list. Runs list page always "No runs found". Mark unsupported.
8. **Run status vocabulary mismatch.** UI STATUS_STYLE uses `queued/running/completed/failed/stopped/waiting_approval`.
   API RunStatus = `started/running/completed/failed/cancelled/interrupted/waiting_for_approval/stopping`.
   Live runs render with unknown status styling.
9. **Office "activity timeline" is simulated** (app/office/page.tsx fabricates "Started task/Went offline" with fake timestamps). Phase 7.
10. **Dashboards read possibly-undocumented endpoints.** `/api/profiles`, `/api/status` (gateway_platforms) may 404.
    `/api/model/options` IS the rich model/provider catalog but dashboards never use it; `/api/hermes/models` uses `/v1/models` (alias only).

## Endpoint verification table (route → upstream)
| Mission Control route | Upstream | Status |
|---|---|---|
| /api/hermes/health | /health + /health/detailed | OK |
| /api/hermes/discover | health+caps+models+skills+toolsets | OK but uses bad skills/toolsets paths |
| /api/hermes/capabilities | /v1/capabilities | OK |
| /api/hermes/models | /v1/models | alias only; prefer /api/model/options |
| /api/hermes/skills | /v1/skills | **WRONG → /api/skills** |
| /api/hermes/toolsets | /v1/toolsets | **WRONG → /api/tools/toolsets** |
| /api/hermes/jobs | /api/cron/jobs | OK |
| /api/hermes/jobs/[id] PATCH | PATCH | **WRONG → PUT** |
| /api/hermes/jobs/[id]/run | /api/cron/jobs/{id}/trigger | **WRONG → /run** |
| /api/hermes/jobs/[id]/{pause,resume} | POST pause/resume | OK |
| /api/hermes/sessions | GET /api/sessions | OK (list) |
| /api/hermes/sessions POST | POST /api/sessions | **unsupported (GET only)** |
| /api/hermes/sessions/[id] | GET/PATCH/DELETE | OK |
| /api/hermes/sessions/[id]/fork | POST /{id}/fork | **unsupported** |
| /api/hermes/sessions/[id]/messages | GET /{id}/messages | OK |
| /api/hermes/sessions/[id]/chat | POST /{id}/chat | OK |
| /api/hermes/runs POST | POST /v1/runs | OK |
| /api/hermes/runs GET | GET /v1/runs | **no upstream → unsupported** |
| /api/hermes/runs/[id] | GET/DELETE(=/stop) /v1/runs/{id} | OK |
| /api/hermes/runs/[id]/events | GET /v1/runs/{id}/events SSE | OK |
| /api/hermes/runs/[id]/approval | POST /v1/runs/{id}/approval | OK |

Deploy `https://iyxfrf42-hermes.adacode.ai` requires Bearer auth (302→login unauth), so live probes need the token.
