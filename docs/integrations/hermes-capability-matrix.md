# Hermes Capability Matrix

| Capability         | Doc Status | Implemented | Verified    | Notes |
|--------------------|------------|-------------|-------------|-------|
| /health            | YES        | Partial     | UNVERIFIED  | API called in some endpoints; needs structured dashboard.
| /health/detailed   | YES        | NO          | UNVERIFIED  | Must add for runtime detail/diagnostics.
| /v1/capabilities   | YES        | Partial     | UNVERIFIED  | Needs full enum, mapping, fallback.
| /v1/models         | YES        | Partial     | UNVERIFIED  | Needs live display.
| /v1/skills         | YES        | Partial     | UNVERIFIED  | Skills UI missing.
| /v1/toolsets       | YES        | NO          | UNVERIFIED  | Not present; must implement.
| /v1/runs           | YES        | PARTIAL     | UNVERIFIED  | Run creation/watching present, not full.
| /v1/runs/{id}      | YES        | PARTIAL     | UNVERIFIED  | Need normalize, status, error, health.
| /v1/runs/{id}/events| YES      | NO          | UNVERIFIED  | SSE/event fallback not coded.
| /v1/runs/{id}/stop | YES        | NO          | UNVERIFIED  | Should implement if runtime supports.
| Sessions API       | YES        | PARTIAL     | UNVERIFIED  | Shallow UI only, mapping inc.
| Approval           | MAYBE      | NO          | UNVERIFIED  | No verified native support.
| SSE events         | YES        | NO          | UNVERIFIED  | Requires fallback to polling.
| Diagnostic surfacing| NO        | NO          | UNVERIFIED  | Not reported in API/dashboard.

---

# Next
- Confirm runtime features with real Hermes instance: call all endpoints, parse result.
- Populate matrix with current endpoint status, version, auth, error/fallback.
- Document unsupported/disabled features per install.
