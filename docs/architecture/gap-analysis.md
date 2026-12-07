# Mission Control Gap Analysis

## Gaps vs Target
- No Postgres/Prisma/Drizzle schema, migrations, normalized models
- GitHub integration missing: no OAuth/app, webhook or sync, no task/issue mapping
- Hermes: partial integration; not all endpoints/capability matrix surfaced; fallback handling missing
- 3D Office: not DB-driven, asset/animation coverage partial, no strict activity-to-state mapping, no 2D fallback
- Security: no RBAC, audit log, approval, SOC infra in app
- WebSocket/events: not implemented, only spec
- Testing: minimal, does not cover org/delegation/execution/security/3D fully
- Deployment: no Docker/compose, no env/config scripts, no backup/restore doc
- No real multi-user sessions or auth/permission boundaries
- No documentation for backup, security, upgrades/troubleshooting

## Risks
- Data loss/inconsistency without DB schema
- Missing org/delegation can block workflow
- Weak security/approval vulnerable in live deployment
- 3D not reflecting true system state until DB/integration events enforce it
- No observable GitHub/Hermes health/diagnostics in UI

---

# Action items
Move stepwise: DB/model first, then critical integrations, then workflow logic, then strictly DB-driven 3D/event, then full security/approval, then test, then ops.
