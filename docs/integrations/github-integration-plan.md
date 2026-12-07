# GitHub Integration Plan

## Required
- GitHub OAuth/app install, secret handling (server-only)
- Webhook handler, signature validation
- Task/issue/PR/project mapping with explicit origin/ownership
- Idempotent sync, reconciler, retry, error logs
- GitHub Projects: mapping to local, external_id pattern
- GitHub field is source of truth for issues/PRs/commits
- Employee-to-GitHub identity mapping (per assignment)
- Full rate limit and error handling
- UI: health, sync state, error surfacing
- No duplicate records

## Actions
- Define and implement DB models for external links and identity mapping
- Create backend adapters for issues, PRs, comments, projects
- Build webhook receiver and sync engine
- Wire project/task UI to support state reflection across systems
- Test: webhook replay, loss, dupe, recovery

---

# Open items
- Confirm app registration/OAuth config
- Document error/diagnostics pipeline for integration troubleshooting
