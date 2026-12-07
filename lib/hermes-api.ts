/**
 * HermesApiClient — server-side only.
 * Reads HERMES_API_TOKEN from the server env; never exposed to client components.
 */
// ── Configuration ────────────────────────────────────────────────────────────
export interface HermesConfig {
  baseUrl: string;
  token: string;
  profile?: string;
  timeoutMs: number;
}
export function getHermesConfig(): HermesConfig {
  return {
    baseUrl: (process.env.HERMES_API_URL || 'https://iyxfrf42-hermes.adacode.ai').replace(/\/+$/, ''),
    token: process.env.HERMES_API_TOKEN || '',
    profile: process.env.HERMES_PROFILE || undefined,
    timeoutMs: Number(process.env.HERMES_REQUEST_TIMEOUT_MS) || 30_000,
  };
}
// ── Typed responses ─────────────────────────────────────────────────────────
export type HealthLevel =
  | 'reachable' | 'authenticated' | 'ready' | 'degraded' | 'unavailable' | 'unknown';
export interface HealthStatus {
  level: HealthLevel;
  liveness: 'ok' | 'down' | 'unknown';
  readiness: { status: string; checks?: Record<string, unknown> } | null;
  checkedAt: string;
}
export interface HermesCapabilities {
  object: string;
  platform: string;
  model: string;
  auth: { type: string; required: boolean };
  features: Record<string, boolean | string>;
  endpoints?: Record<string, string>;
  raw: unknown;
}
export interface RunUsage {
  input_tokens: number;
  output_tokens: number;
  total_tokens: number;
  cache_read_tokens?: number;
  cache_write_tokens?: number;
}
export interface RunRuntime {
  provider: string;
  model: string;
  route_source?: string;
  requested?: { provider: string; model: string };
}
export type RunStatus =
  | 'started' | 'running' | 'completed' | 'failed'
  | 'cancelled' | 'interrupted' | 'waiting_for_approval' | 'stopping';
export interface HermesRun {
  run_id: string;
  status: string; // canonical API vocabulary, or 'unknown'
  session_id?: string;
  model?: string;
  output?: string;
  usage?: RunUsage;
  runtime?: RunRuntime;
  error?: string;
  shutdown_requested_at?: number;
  raw?: unknown;
}
export interface RunEvent {
  type: string;
  data: unknown;
  ts?: string;
}
export interface HermesSession {
  id: string;
  title?: string;
  message_count?: number;
  ended_at?: string | null;
  source?: string;
  raw?: unknown;
}
export interface CronJob {
  id: string;
  name: string;
  prompt?: string;
  schedule?: string;
  enabled: boolean;
  paused?: boolean;
  last_run_at?: string | null;
  last_run_outcome?: string | null;
  next_run_at?: string | null;
  raw?: unknown;
}
export interface ModelInfo {
  id: string;
  object?: string;
  raw?: unknown;
}
export interface SkillInfo {
  name: string;
  description?: string;
  category?: string;
  raw?: unknown;
}
export interface ToolsetInfo {
  name: string;
  label?: string;
  description?: string;
  enabled?: boolean;
  configured?: boolean;
  tools?: string[];
  raw?: unknown;
}

// ── Run status normalization ────────────────────────────────────────────────
// Map any upstream run status to a stable UI-safe display status.
// Unknown or unsupported states must stay "unknown" — never silently coerced.
export function normalizeRunStatus(status: string | undefined | null): string {
  if (!status) return 'unknown';
  const s = String(status).toLowerCase();
  const known: string[] = [
    'started', 'running', 'completed', 'failed',
    'cancelled', 'interrupted', 'waiting_for_approval', 'stopping',
    // tolerate the old UI vocabulary + common upstream variants
    'queued', 'stopped', 'waiting_approval', 'error',
  ];
  if (known.includes(s)) {
    // normalize old UI vocabulary to canonical API vocabulary
    const alias: Record<string, string> = {
      queued: 'started',
      stopped: 'cancelled',
      waiting_approval: 'waiting_for_approval',
      error: 'failed',
    };
    return alias[s] || s;
  }
  return 'unknown';
}
// ── Client ───────────────────────────────────────────────────────────────────
export class HermesApiClient {
  private cfg: HermesConfig;
  constructor(cfg?: Partial<HermesConfig>) {
    this.cfg = { ...getHermesConfig(), ...cfg };
  }
  get configured(): boolean {
    return !!this.cfg.token && !!this.cfg.baseUrl;
  }
  private headers(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (this.cfg.token) h['Authorization'] = `Bearer ${this.cfg.token}`;
    return { ...h, ...extra };
  }
  private profilePath(path: string): string {
    if (this.cfg.profile && this.cfg.profile !== 'default') {
      return `/p/${this.cfg.profile}${path}`;
    }
    return path;
  }
  private url(path: string): string {
    return `${this.cfg.baseUrl}${this.profilePath(path)}`;
  }
  private async req<T>(
    path: string,
    init?: RequestInit & { timeoutMs?: number; noRedirect?: boolean },
  ): Promise<T> {
    const timeout = init?.timeoutMs ?? this.cfg.timeoutMs;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const { noRedirect, ...rest } = init ?? {};
      const res = await fetch(this.url(path), {
        ...rest,
        // Prevent 3xx (auth-gated → /login) from being silently followed into a
        // 200 HTML login page, which would make checkHealth mis-report "ready".
        redirect: noRedirect ? ('error' as RequestRedirect) : 'follow',
        headers: this.headers((rest?.headers || {}) as Record<string, string>),
        signal: controller.signal,
      });
      const text = await res.text();
      let parsed: unknown;
      try { parsed = text ? JSON.parse(text) : null; } catch { parsed = text; }
      if (!res.ok) {
        const err = new Error(`Hermes ${res.status}: ${text.slice(0, 400)}`);
        (err as any).status = res.status;
        (err as any).body = parsed;
        (err as any).redirected = res.redirected;
        throw err;
      }
      return parsed as T;
    } finally {
      clearTimeout(timer);
    }
  }
  // ── Health ────────────────────────────────────────────────────────────────
  async checkHealth(): Promise<HealthStatus> {
    const checkedAt = new Date().toISOString();
    // noRedirect=true: on auth-gated deployments /health returns 302 → /login.
    // With redirect:'follow' (default) that becomes a 200 HTML login page and
    // checkHealth would falsely report "ready". Detecting the 3xx keeps the
    // honest "authenticated" / "unavailable" state instead.
    try {
      await this.req<{ status: string }>('/health', { timeoutMs: 5_000, noRedirect: true });
      try {
        const detailed = await this.req<{ status?: string; readiness?: any; checks?: any }>(
          '/health/detailed',
          { timeoutMs: 8_000, noRedirect: true },
        );
        const checks = detailed?.readiness?.checks || detailed?.checks || {};
        const hasFailures = Object.values(checks as Record<string, unknown>).some(
          (v) => v === 'fail' || v === 'error' || v === false,
        );
        return {
          level: hasFailures ? 'degraded' : 'ready',
          liveness: 'ok',
          readiness: { status: detailed?.status || 'unknown', checks },
          checkedAt,
        };
      } catch {
        // /health OK but /health/detailed unavailable or degraded → authenticated
        return { level: 'authenticated', liveness: 'ok', readiness: null, checkedAt };
      }
    } catch (e: any) {
      // 401/403 = server up but token rejected; 3xx (auth-gated health) = server up
      // but requires login; 5xx = server issue. All map to "unavailable" with
      // liveness "down" so the UI shows "not ready", never "ready".
      return { level: 'unavailable', liveness: 'down', readiness: null, checkedAt };
    }
  }
  // ── Capability discovery ─────────────────────────────────────────────────
  async getCapabilities(): Promise<HermesCapabilities> {
    const raw = await this.req<any>('/v1/capabilities');
    return {
      object: raw?.object || 'hermes.api_server.capabilities',
      platform: raw?.platform || 'hermes-agent',
      model: raw?.model || '',
      auth: raw?.auth || { type: 'bearer', required: true },
      features: raw?.features || {},
      endpoints: raw?.endpoints,
      raw,
    };
  }
  hasRunEventsSSE(caps: HermesCapabilities): boolean {
    return !!caps.features['run_events_sse'];
  }
  hasRunApproval(caps: HermesCapabilities): boolean {
    return !!caps.features['run_approval'];
  }
  // ── Runs ──────────────────────────────────────────────────────────────────
  async createRun(
    input: string,
    opts?: {
      sessionId?: string;
      instructions?: string;
      conversationHistory?: unknown[];
      previousResponseId?: string;
      model?: string;
      provider?: string;
      idempotencyKey?: string;
    },
  ): Promise<{ run_id: string; status: string; replayed: boolean }> {
    const idempotencyKey = opts?.idempotencyKey || crypto.randomUUID();
    const res = await fetch(this.url('/v1/runs'), {
      method: 'POST',
      headers: this.headers({ 'Idempotency-Key': idempotencyKey }),
      body: JSON.stringify({
        input,
        session_id: opts?.sessionId,
        instructions: opts?.instructions,
        conversation_history: opts?.conversationHistory,
        previous_response_id: opts?.previousResponseId,
        model: opts?.model,
        provider: opts?.provider,
      }),
      signal: AbortSignal.timeout(this.cfg.timeoutMs),
    });
    const replayed = res.headers.get('Idempotency-Replayed') === 'true';
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`createRun failed (${res.status}): ${JSON.stringify(data).slice(0, 400)}`);
    }
    return { run_id: data.run_id, status: normalizeRunStatus(data.status || 'started'), replayed };
  }
  async getRun(runId: string): Promise<HermesRun> {
    const raw = await this.req<any>(`/v1/runs/${encodeURIComponent(runId)}`);
    return {
      run_id: raw?.run_id || runId,
      status: normalizeRunStatus(raw?.status),
      session_id: raw?.session_id,
      model: raw?.model,
      output: raw?.output,
      usage: raw?.usage,
      runtime: raw?.runtime,
      error: raw?.error,
      shutdown_requested_at: raw?.shutdown_requested_at,
      raw,
    };
  }
  async streamRunEvents(runId: string): Promise<Response> {
    const res = await fetch(this.url(`/v1/runs/${encodeURIComponent(runId)}/events`), {
      headers: this.headers({ Accept: 'text/event-stream' }),
      signal: AbortSignal.timeout(this.cfg.timeoutMs * 2),
    });
    if (!res.ok || !res.body) {
      throw new Error(`streamRunEvents failed (${res.status})`);
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      },
    });
  }
  async stopRun(runId: string): Promise<void> {
    await this.req(`/v1/runs/${encodeURIComponent(runId)}/stop`, { method: 'POST' });
  }
  async approveRun(runId: string, decision: 'approve' | 'deny', reason?: string): Promise<unknown> {
    return this.req(`/v1/runs/${encodeURIComponent(runId)}/approval`, {
      method: 'POST',
      body: JSON.stringify({ decision, reason }),
    });
  }
  // ── Cron / Jobs ──────────────────────────────────────────────────────────
  async listJobs(): Promise<CronJob[]> {
    const raw = await this.req<any[]>('/api/cron/jobs');
    const jobs: any[] = Array.isArray(raw) ? raw : [];
    return jobs.map((j) => ({
      id: String(j.id ?? j.job_id ?? ''),
      name: j.name || j.prompt?.slice(0, 60) || j.id,
      prompt: j.prompt,
      schedule: j.schedule || j.cron || j.interval,
      enabled: j.enabled !== false && !j.paused,
      paused: j.paused === true || j.enabled === false,
      last_run_at: j.last_run_at || j.lastRunAt,
      last_run_outcome: j.last_run_outcome || j.lastOutcome,
      next_run_at: j.next_run_at || j.nextRunAt,
      raw: j,
    }));
  }
  async getJob(jobId: string): Promise<CronJob> {
    const raw = await this.req<any>(`/api/cron/jobs/${encodeURIComponent(jobId)}`);
    const j = raw?.job || raw;
    return {
      id: String(j.id ?? j.job_id ?? jobId),
      name: j.name || j.prompt?.slice(0, 60) || jobId,
      prompt: j.prompt,
      schedule: j.schedule || j.cron || j.interval,
      enabled: j.enabled !== false && !j.paused,
      paused: j.paused === true || j.enabled === false,
      last_run_at: j.last_run_at || j.lastRunAt,
      last_run_outcome: j.last_run_outcome || j.lastOutcome,
      next_run_at: j.next_run_at || j.nextRunAt,
      raw: j,
    };
  }
  async createJob(body: {
    name?: string;
    prompt?: string;
    schedule?: string;
    skills?: string[];
    provider?: string;
    [k: string]: unknown;
  }): Promise<unknown> {
    return this.req('/api/cron/jobs', { method: 'POST', body: JSON.stringify(body) });
  }
  async patchJob(jobId: string, patch: Record<string, unknown>): Promise<unknown> {
    // Spec: PUT /api/cron/jobs/{job_id} (not PATCH).
    return this.req(`/api/cron/jobs/${encodeURIComponent(jobId)}`, {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
  }
  async deleteJob(jobId: string): Promise<void> {
    await this.req(`/api/cron/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
  }
  async pauseJob(jobId: string): Promise<void> {
    await this.req(`/api/cron/jobs/${encodeURIComponent(jobId)}/pause`, { method: 'POST' });
  }
  async resumeJob(jobId: string): Promise<void> {
    await this.req(`/api/cron/jobs/${encodeURIComponent(jobId)}/resume`, { method: 'POST' });
  }
  async triggerJob(jobId: string): Promise<unknown> {
    // Spec: POST /api/cron/jobs/{job_id}/run (not /trigger).
    return this.req(`/api/cron/jobs/${encodeURIComponent(jobId)}/run`, { method: 'POST' });
  }
  // ── Model / Skill / Toolset discovery ───────────────────────────────────
  async listModels(): Promise<ModelInfo[]> {
    const raw = await this.req<any>('/v1/models');
    const list: any[] = raw?.data || (Array.isArray(raw) ? raw : []);
    return list.map((m) => ({ id: m.id, object: m.object, raw: m }));
  }
  async getHermesModelOptions(): Promise<unknown> {
    return this.req('/api/model/options');
  }
  async listSkills(): Promise<SkillInfo[]> {
    // Dashboard API: GET /api/skills (NOT /v1/skills — that path does not exist).
    const raw = await this.req<any>('/api/skills');
    const list: any[] = Array.isArray(raw) ? raw : raw?.skills || [];
    return list.map((s) => ({ name: s.name, description: s.description, category: s.category, raw: s }));
  }
  async listToolsets(): Promise<ToolsetInfo[]> {
    // Dashboard API: GET /api/tools/toolsets (NOT /v1/toolsets — that path does not exist).
    const raw = await this.req<any>('/api/tools/toolsets');
    const list: any[] = Array.isArray(raw) ? raw : raw?.toolsets || [];
    return list.map((t) => ({
      name: t.name,
      label: t.label,
      description: t.description,
      enabled: t.enabled,
      configured: t.configured,
      tools: t.tools,
      raw: t,
    }));
  }
  // ── Combined discovery snapshot ─────────────────────────────────────────
  async discoverAll(): Promise<{
    health: HealthStatus;
    capabilities: HermesCapabilities | null;
    models: ModelInfo[];
    modelOptions: unknown | null;
    skills: SkillInfo[];
    toolsets: ToolsetInfo[];
    synchronizedAt: string;
  }> {
    const [health, caps, models, modelOptions, skills, toolsets] = await Promise.all([
      this.checkHealth().catch(() => null),
      this.getCapabilities().catch(() => null),
      this.listModels().catch(() => [] as ModelInfo[]),
      this.getHermesModelOptions().catch(() => null),
      this.listSkills().catch(() => [] as SkillInfo[]),
      this.listToolsets().catch(() => [] as ToolsetInfo[]),
    ]);
    return {
      health:
        health ||
        ({
          level: 'unavailable',
          liveness: 'down',
          readiness: null,
          checkedAt: new Date().toISOString(),
        } as HealthStatus),
      capabilities: caps,
      models,
      modelOptions,
      skills,
      toolsets,
      synchronizedAt: new Date().toISOString(),
    };
  }
  // ── Sessions ──────────────────────────────────────────────────────────────

  async listSessions(params?: {
    limit?: number;
    offset?: number;
    source?: string;
    includeChildren?: boolean;
  }): Promise<HermesSession[]> {
    const qs = new URLSearchParams();
    if (params?.limit != null) qs.set('limit', String(params.limit));
    if (params?.offset != null) qs.set('offset', String(params.offset));
    if (params?.source) qs.set('source', params.source);
    if (params?.includeChildren != null) qs.set('include_children', String(params.includeChildren));
    const suffix = qs.toString() ? `?${qs}` : '';
    const data = await this.req<any>(`/api/sessions${suffix}`);
    const sessions: any[] = data?.sessions || (Array.isArray(data) ? data : []);
    return sessions.map((s) => ({
      id: s.id || s.session_id,
      title: s.title,
      message_count: s.message_count,
      ended_at: s.ended_at ?? null,
      source: s.source,
      raw: s,
    }));
  }
  async createSession(body?: {
    title?: string;
    source?: string;
    prompt?: string;
  }): Promise<{ session_id: string; raw: unknown }> {
    const raw = await this.req<any>('/api/sessions', {
      method: 'POST',
      body: JSON.stringify(body || {}),
    });
    return { session_id: raw?.session_id || raw?.id, raw };
  }
  async getSession(sessionId: string): Promise<HermesSession> {
    const raw = await this.req<any>(`/api/sessions/${encodeURIComponent(sessionId)}`);
    return {
      id: raw?.id || raw?.session_id || sessionId,
      title: raw?.title,
      message_count: raw?.message_count,
      ended_at: raw?.ended_at ?? null,
      source: raw?.source,
      raw,
    };
  }
  async patchSession(
    sessionId: string,
    patch: { title?: string; end_reason?: string },
  ): Promise<unknown> {
    return this.req(`/api/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
  }
  async deleteSession(sessionId: string): Promise<void> {
    await this.req(`/api/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
  }
  async getSessionMessages(
    sessionId: string,
    params?: { includeCompacted?: boolean; inlineImages?: boolean },
  ): Promise<unknown[]> {
    const qs = new URLSearchParams();
    if (params?.includeCompacted) qs.set('include_compacted', 'true');
    if (params?.inlineImages === false) qs.set('inline_images', 'false');
    const suffix = qs.toString() ? `?${qs}` : '';
    const raw = await this.req<any>(
      `/api/sessions/${encodeURIComponent(sessionId)}/messages${suffix}`,
    );
    return Array.isArray(raw) ? raw : raw?.messages || [];
  }
  async forkSession(
    sessionId: string,
    body?: { title?: string; source?: string },
  ): Promise<{ session_id: string; raw: unknown }> {
    const raw = await this.req<any>(
      `/api/sessions/${encodeURIComponent(sessionId)}/fork`,
      { method: 'POST', body: JSON.stringify(body || {}) },
    );
    return { session_id: raw?.session_id || raw?.id, raw };
  }

  // ── Session chat (sync + SSE stream) ─────────────────────────────────────

  async sessionChat(
    sessionId: string,
    body: Record<string, unknown>,
  ): Promise<unknown> {
    return this.req(`/api/sessions/${encodeURIComponent(sessionId)}/chat`, {
      method: 'POST',
      body: JSON.stringify(body),
    });
  }

  /** Returns a Response with Content-Type: text/event-stream. Caller must dispose. */
  async sessionChatStream(
    sessionId: string,
    body: Record<string, unknown>,
  ): Promise<Response> {
    const res = await fetch(
      this.url(`/api/sessions/${encodeURIComponent(sessionId)}/chat/stream`),
      {
        method: 'POST',
        headers: this.headers({ Accept: 'text/event-stream' }),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.cfg.timeoutMs * 2),
      },
    );
    if (!res.ok || !res.body) {
      const text = await res.text().catch(() => '');
      throw new Error(`sessionChatStream ${res.status}: ${text.slice(0, 200)}`);
    }
    return new Response(res.body, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'X-Accel-Buffering': 'no',
      },
    });
  }
}

// Singleton
let _client: HermesApiClient | null = null;

export function getHermesClient(): HermesApiClient {
  if (!_client) _client = new HermesApiClient();
  return _client;
}
