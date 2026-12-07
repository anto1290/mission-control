# Implementation Roadmap

## Phase 1 — Repository Audit (+ Docs)
- Structure, tech, integration, doc summaries

## Phase 2 — DB, Models, Ownership
- Pick ORM: Prisma or Drizzle
- Implement schema: org, dept, employee, project, task, mapping, approvals, audit, run/session/execution, config, log, security
- Migrate models/UI to real DB

## Phase 3 — Hermes & GitHub
- Hermes: endpoint discovery, capability map, fallback, diagnostics, run/session mapping
- GitHub: app/OAuth, webhook, mapping, sync/reconciler, UI

## Phase 4 — Organization, Workflow, Assignment
- Org/emp/assignment/delegation logic, parent-child task, capability/rule enforcement
- Approval, RBAC, audit trail

## Phase 5 — 3D Office, Activity Binding, Events
- DB/event-driven scene/animation logic, activity reflection
- WS/event infra
- 2D fallback grid view
- Performance measures

## Phase 6 — Ops, Security, Test
- Docker, backup/restore, CI/CD, config docs
- Full security/approval/audit
- Test suite: unit, integration, e2e (all flows)

## Phase 7 — Review & Harden
- Production review, health/diagnostics boards, troubleshooting
- Final acceptance via working e2e flows
