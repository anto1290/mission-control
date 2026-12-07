# HERMES API SERVER — VERIFIED INTEGRATION SPECIFICATION

Official documentation:
<https://hermes-agent.nousresearch.com/docs/user-guide/features/api-server>

Existing deployment:
<https://iyxfrf42-hermes.adacode.ai>

## A. API CLIENT

Create a dedicated server-side HermesApiClient.

Configuration:

- HERMES_BASE_URL
- HERMES_API_TOKEN
- HERMES_PROFILE, optional
- HERMES_REQUEST_TIMEOUT_MS

Authentication:
Authorization: Bearer ${HERMES_API_TOKEN}

The token must only be read by trusted server-side code.

Support an optional profile-aware base path when multi-profile routing is enabled. Use a separate credential for each named profile when required by Hermes.

Never expose the token to client components or browser network requests.

## B. DISCOVER THE ACTUAL SERVER CAPABILITIES

Start with:
GET /v1/capabilities
GET /health
GET /health/detailed
GET /v1/models
GET /v1/skills
GET /v1/toolsets

Use authentication for protected endpoints.

Parse the actual capabilities response. Store supported features in a typed capability registry.

The server version and its capabilities are authoritative. Do not assume all features documented by Hermes are enabled on the deployed instance.

Health indicators:

- Reachable
- Authenticated
- Ready
- Degraded
- Unavailable
- Unknown

Separate liveness from readiness.

## C. RUN ORCHESTRATION

Implement the documented run API:

POST /v1/runs
GET /v1/runs/{run_id}
GET /v1/runs/{run_id}/events
POST /v1/runs/{run_id}/stop
POST /v1/runs/{run_id}/approval

Check the advertised capabilities before exposing optional controls.

For each submitted run:

- Generate a unique, unpredictable Idempotency-Key.
- Persist the local task and correlation metadata before dispatch.
- Associate the returned run_id with the local task.
- Subscribe to the SSE event stream.
- Update the task state from validated events.
- Persist execution history.
- Reconnect using the run status endpoint if the event stream disconnects.
- Handle failed, cancelled, interrupted, stopping, and approval-waiting states.
- Record usage and runtime metadata when provided.

Do not interpret a stop request as immediate completion. Reconcile the actual terminal state.

Implement bounded retries and avoid creating duplicate executions.

## D. EVENT-DRIVEN VIRTUAL OFFICE

Translate verified Hermes events into UI state.

Examples:

- Run accepted → task assigned or starting.
- Run active → agent working.
- tool.started → agent executing a tool.
- tool.completed → tool activity completed.
- subagent.start → delegation indicator.
- subagent.complete → delegation outcome.
- approval.request → waiting for human approval.
- run.completed → execution finished.
- run.failed → execution failed.
- run.cancelled → execution cancelled.
- run.interrupted → execution interrupted.

Map only observed events to these states.

Do not infer that a particular specialist is active merely because the overall Hermes run is active.

Where event detail is unavailable, display a general working state instead of inventing specific actions.

The 3D avatar animation is a visual representation of operational state, not literal physical activity.

## E. SESSION MANAGEMENT

Implement the supported session APIs:

GET /api/sessions
POST /api/sessions
GET /api/sessions/{id}
PATCH /api/sessions/{id}
DELETE /api/sessions/{id}
GET /api/sessions/{id}/messages
POST /api/sessions/{id}/chat
POST /api/sessions/{id}/chat/stream
POST /api/sessions/{id}/fork

Discover supported session operations through /v1/capabilities.

Preserve session IDs and conversation history where appropriate.

Separate local Mission Control task IDs from Hermes session IDs and run IDs.

Support session history, execution transcripts, and session-level inspection in the UI.

## F. SCHEDULED JOBS

Integrate the documented Jobs API:

GET /api/jobs
POST /api/jobs
GET /api/jobs/{job_id}
PATCH /api/jobs/{job_id}
DELETE /api/jobs/{job_id}
POST /api/jobs/{job_id}/pause
POST /api/jobs/{job_id}/resume
POST /api/jobs/{job_id}/run

Build a Scheduled Jobs page containing:

- Job name and prompt summary.
- Schedule.
- Enabled or paused status.
- Last execution.
- Last execution outcome.
- Next scheduled execution when supplied.
- Manual run action.
- Pause and resume controls.
- Edit and delete actions.

Require confirmation before deleting a job or triggering a consequential action.

Do not confuse scheduled jobs with ordinary interactive tasks.

## G. MODEL, SKILL, AND TOOLSET DISCOVERY

Use:
GET /v1/models
GET /api/model/options
GET /v1/skills
GET /v1/toolsets

Only call richer model options when the authenticated API supports them.

Expose discovered skills and toolsets as read-only capability information.

Do not claim that every skill or tool is enabled simply because it exists in a local profile.

Record the synchronization timestamp.

## H. TEN-ROLE TEAM ARCHITECTURE

Create configurable logical profiles for:
LEAD, PM, SA, BA, UI_UX, BE, FE, MOBILE, QA, DEVSECOPS.

Important distinction:
One Hermes API deployment is not automatically ten independently addressable agent runtimes.

Use an explicit AgentRuntimeAdapter interface.

A logical specialist may map to:

1. An independently configured Hermes profile.
2. A separately supported runtime.
3. A logical role handled through task-specific instructions and orchestration.

Only label an agent as an independently connected runtime if that connection has been verified.

If several logical specialists share one Hermes runtime, display that fact clearly.

Do not fabricate independent status, execution history, or concurrency for logical agents.

Use verified Hermes subagent/delegation events where available. Use Mission Control's own task orchestration when independent role-level execution is required and the deployment supports it.

## I. TASK SYSTEM OF RECORD

Persist business tasks, subtasks, ownership, dependencies, acceptance criteria, and audit history in the Mission Control database or configured GitHub integration.

Maintain explicit mappings:
mission_control_task_id
hermes_run_id
hermes_session_id
hermes_profile
github_issue_id, optional

Hermes run status and business task status are different concepts.

A completed run does not automatically mean a business task satisfies its acceptance criteria.

Require task validation or review before declaring business completion where applicable.

## J. PRODUCTION ACCEPTANCE

Test against the actual deployment:

- Authentication and authorization.
- Capability discovery.
- Health and readiness.
- Run creation and idempotency.
- SSE streaming and reconnection.
- Status polling.
- Cancellation.
- Approval workflows when enabled.
- Session history.
- Scheduled jobs.
- Rate limiting.
- Token redaction.
- Disconnected and degraded behavior.

Do not run destructive tests against production data.

Document which endpoints were actually tested, which features are enabled, and which capabilities remain unsupported.

Deliver a working integration, not a mocked API that merely resembles Hermes.
