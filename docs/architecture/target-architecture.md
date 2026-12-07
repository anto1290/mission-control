# Mission Control Target Architecture

This document defines the end-state architecture for Mission Control as specified in the master implementation prompt.

## Stack
- TypeScript backend (Node, Next.js API, custom)
- React 19+ frontend, Next.js 16+
- TailwindCSS
- Three.js (Direct), React-Three-Fiber adoption optional for some components
- PostgreSQL as operational DB
- Prisma or Drizzle ORM (pick one for schema/migrations)
- Hermes agent only as runtime
- GitHub Issues/Projects integration (app or OAuth, webhooks, sync)
- Dockerized deployment (API server, Next.js, DB)

## Key Features
- Organization, employee, project, task, and execution management/monitoring
- Agent execution (Hermes), mapping between MC and Hermes
- Hybrid MC+GitHub task management with explicit ownership
- Realistic 3D virtual office with isometric view and DB-driven activity
- Realtime dashboard/events via WebSocket
- Security: RBAC, audit, SOC, approval, controls

## DB/Models
- Employees, departments, projects, tasks, org, workflow, approvals, assignments, etc

## Integrations
- Hermes: API adapter, full capability checks, run/session/skills, strict server-side
- GitHub: Issues, Projects, PRs, OAuth/app, webhooks, full field sync

## API
- Typed, versioned Next.js API routes per master prompt

## Monitoring
- Activity, events, runs, diagnostics, status for all integrations

## Tests
- Unit, integration, and e2e covering all app, agent, and data flows

## Non-Goals
- No Paperclip, no duplicate record systems

---

# See also
- gap-analysis.md
- implementation-roadmap.md
