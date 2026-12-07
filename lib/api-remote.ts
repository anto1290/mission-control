/**
 * Mission Control API Routes
 *
 * Dual-mode: local Hermes CLI or remote API
 * - Local: Uses Hermes CLI directly (no auth needed)
 * - Remote: Uses Bearer token auth via HERMES_API_URL
 */

const HERMES_API_URL = process.env.HERMES_API_URL || 'https://iyxfrf42-hermes.adacode.ai';
const HERMES_TOKEN = process.env.HERMES_API_TOKEN || '';

// Check if we should use remote API
const USE_REMOTE = !!HERMES_TOKEN && !!HERMES_API_URL;

const authHeaders = HERMES_TOKEN ? {
  'Authorization': `Bearer ${HERMES_TOKEN}`,
  'Content-Type': 'application/json'
} : {};

export async function getRuntime() {
  const response = await fetch(`${HERMES_API_URL}/api/profiles`, { headers: authHeaders });
  const data = await response.json();
  const profiles = data.profiles || data;
  
  return {
    profiles: {
      availability: 'available',
      data: Array.isArray(profiles) ? profiles.map((p: any) => ({
        name: p.name,
        model: p.model,
        gateway: p.gateway_running ? 'Running' : 'Stopped',
        skillCount: p.skill_count,
        isDefault: p.is_default
      })) : []
    },
    fetchedAt: new Date().toISOString()
  };
}

export async function getTasks(board?: string) {
  const url = board
    ? `${HERMES_API_URL}/api/plugins/kanban/board?board=${encodeURIComponent(board)}`
    : `${HERMES_API_URL}/api/plugins/kanban/board`;
  const response = await fetch(url, { headers: authHeaders });
  const data = await response.json();
  const tasks = data.columns?.flatMap((col: any) => col.tasks || []) || [];

  return {
    tasks: {
      availability: 'available',
      data: tasks.map((t: any) => ({
        id: t.id,
        title: t.title,
        body: t.body,
        status: t.status,
        assignee: t.assignee,
        priority: t.priority,
        tenant: t.tenant,
        createdAt: t.created_at,
        startedAt: t.started_at,
        completedAt: t.completed_at,
        result: t.result,
        skills: t.skills,
        childrenTotal: t.children_total,
        childrenDone: t.children_done,
        hasDiagnostic: t.has_diagnostic,
      })),
      total: tasks.length
    },
    fetchedAt: new Date().toISOString()
  };
}

// ── Task detail ────────────���───────────────────────────────────────────────────
export async function getTaskDetail(taskId: string, board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/tasks/${taskId}${q}`,
    { headers: authHeaders },
  );
  if (!response.ok) {
    throw new Error(`Hermes returned HTTP ${response.status} for task ${taskId}`);
  }
  const data = await response.json();
  return {
    task: data.task || data,
    parents: data.parents || [],
    children: data.children || [],
    comments: data.comments || [],
    runs: data.runs || [],
    diagnostics: data.diagnostics || [],
    fetchedAt: new Date().toISOString(),
  };
}

// ── Create task ───────────────────────────────────────────────────────────────
export async function createTask(
  body: {
    title: string;
    body?: string | null;
    assignee?: string | null;
    priority?: number;
    tenant?: string | null;
    triage?: boolean;
    parents?: string[];
    skills?: string[];
    goalMode?: boolean;
  },
  board?: string,
) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(`${HERMES_API_URL}/api/plugins/kanban/tasks${q}`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      title: body.title,
      body: body.body ?? null,
      assignee: body.assignee ?? null,
      priority: body.priority ?? 0,
      tenant: body.tenant ?? null,
      triage: body.triage ?? false,
      parents: body.parents ?? [],
      skills: body.skills ?? null,
      goal_mode: body.goalMode ?? false,
    }),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Create task failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Reassign task ────────────────────────────────────────────────────────────
export async function reassignTask(
  taskId: string,
  profile: string | null,
  board?: string,
  reason?: string,
  reclaimFirst?: boolean,
) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/tasks/${taskId}/reassign${q}`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        profile,
        reclaim_first: reclaimFirst ?? false,
        reason: reason ?? null,
      }),
    },
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Reassign failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Complete task (via bulk update) ─────────────────────────────────────────
export async function completeTask(taskId: string, result?: string, board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/tasks/bulk${q}`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        ids: [taskId],
        status: 'done',
        result: result ?? null,
      }),
    },
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Complete failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Update task status (generic) ───────────────────────────────────────────
export async function updateTaskStatus(
  taskId: string,
  status: string,
  board?: string,
  extra?: Record<string, any>,
) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const payload: Record<string, any> = { ids: [taskId], status };
  if (extra) Object.assign(payload, extra);
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/tasks/bulk${q}`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(payload),
    },
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Status update failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Add comment ────────────────────────────────────────────────────────────
export async function addComment(taskId: string, text: string, board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/tasks/${taskId}/comments${q}`,
    {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ body: text }),
    },
  );
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Comment failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Dispatch ready tasks ───────────────────────────────────────────────────
export async function dispatchTasks(board?: string, dryRun?: boolean, max?: number) {
  const params = new URLSearchParams();
  if (board) params.set('board', board);
  if (dryRun) params.set('dry_run', 'true');
  if (max != null) params.set('max', String(max));
  const q = params.toString() ? `?${params}` : '';
  const response = await fetch(`${HERMES_API_URL}/api/plugins/kanban/dispatch${q}`, {
    method: 'POST',
    headers: authHeaders,
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Dispatch failed (${response.status}): ${text}`);
  }
  return response.json();
}

// ── Get assignees ──────────────────────────────────────────────────────────
export async function getAssignees(board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/assignees${q}`,
    { headers: authHeaders },
  );
  return response.json();
}

// ── Get stats ─────────────────────────────────────────────────────────────
export async function getStats(board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/stats${q}`,
    { headers: authHeaders },
  );
  return response.json();
}

// ── Get active workers ───────────────────────────────────────────────────
export async function getActiveWorkers(board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/workers/active${q}`,
    { headers: authHeaders },
  );
  return response.json();
}

// ── Get diagnostics ──────────────────────────────────────────────────────
export async function getDiagnostics(board?: string) {
  const q = board ? `?board=${encodeURIComponent(board)}` : '';
  const response = await fetch(
    `${HERMES_API_URL}/api/plugins/kanban/diagnostics${q}`,
    { headers: authHeaders },
  );
  return response.json();
}

export async function getCalendar() {
  const response = await fetch(`${HERMES_API_URL}/api/cron/jobs`, { headers: authHeaders });
  const jobs = await response.json();
  const jobList = Array.isArray(jobs) ? jobs : [];
  
  return {
    calendar: {
      availability: 'available',
      data: jobList,
      total: jobList.length
    },
    fetchedAt: new Date().toISOString()
  };
}

export async function getActivity() {
  const response = await fetch(`${HERMES_API_URL}/api/sessions?limit=20`, { headers: authHeaders });
  const data = await response.json();
  const sessions = data.sessions || [];
  const sessionList = Array.isArray(sessions) ? sessions : [];
  
  return {
    activity: {
      availability: 'available',
      data: sessionList.map((s: any) => ({
        id: s.id,
        title: s.title,
        preview: s.preview,
        lastActive: s.last_active ? new Date(s.last_active * 1000).toLocaleString() : '',
        isActive: s.is_active
      })),
      total: sessionList.length,
      latest: sessionList[0] ? {
        id: sessionList[0].id,
        title: sessionList[0].title,
        preview: sessionList[0].preview,
        lastActive: sessionList[0].last_active ? new Date(sessionList[0].last_active * 1000).toLocaleString() : '',
        isActive: sessionList[0].is_active
      } : undefined
    },
    fetchedAt: new Date().toISOString()
  };
}

export async function getKnowledge() {
  const response = await fetch(`${HERMES_API_URL}/api/skills`, { headers: authHeaders });
  const skills = await response.json();
  
  return {
    skills: {
      availability: 'available',
      data: Array.isArray(skills) ? skills.map((s: any) => ({
        name: s.name,
        category: s.category || 'unknown',
        enabled: s.enabled,
        usage: s.usage
      })) : [],
      total: Array.isArray(skills) ? skills.length : 0
    },
    fetchedAt: new Date().toISOString()
  };
}

export async function getChannels() {
  const response = await fetch(`${HERMES_API_URL}/api/status`, { headers: authHeaders });
  const data = await response.json();
  
  const channels = Object.entries(data.gateway_platforms || {}).map(([name, info]: [string, any]) => ({
    name,
    status: info.state === 'connected' ? 'Connected' : 'Disconnected'
  }));
  
  const connected = channels.filter((c: any) => c.status === 'Connected').length;
  
  return {
    channels: {
      availability: 'available',
      data: channels,
      total: channels.length,
      connected
    },
    activeSessions: data.active_sessions || 0,
    fetchedAt: new Date().toISOString()
  };
}

export async function getOffice() {
  try {
    // Fetch profiles + task board + cron jobs in parallel. Tasks are joined
    // onto each agent by assignee so the office UI can show a real
    // in-progress task. Cron jobs feed the event-driven room resolver:
    // agents with no active task are pinned to a Meeting seat when a job
    // is due within 15 min, otherwise they fall back to a deterministic
    // per-agent hash (no global time-slot rotation).
    const [profilesRes, tasksData, calendarData] = await Promise.all([
      fetch(`${HERMES_API_URL}/api/profiles`, { headers: authHeaders }),
      getTasks().catch(() => null),
      getCalendar().catch(() => null),
    ]);
    if (!profilesRes.ok) throw new Error(`HTTP ${profilesRes.status}`);

    const profiles = (await profilesRes.json()) as any;
    const list = Array.isArray(profiles.profiles || profiles) ? (profiles.profiles || profiles) : [];

    const tasks: any[] = tasksData?.tasks?.data || [];
    const activeTaskByAssignee = new Map<string, any>();
    for (const t of tasks) {
      if (!t.assignee) continue;
      if (t.status === 'done' || t.status === 'Done') continue;
      if (!activeTaskByAssignee.has(t.assignee)) activeTaskByAssignee.set(t.assignee, t);
    }

    // Cron jobs with a nextRun within 15 min drive "scheduled" meetings.
    const jobs: any[] = calendarData?.calendar?.data || [];
    const nowMs = Date.now();
    const upcomingJob = jobs
      .filter((j: any) => {
        const nr = j.nextRun ? new Date(j.nextRun).getTime() : 0;
        return nr >= nowMs && nr <= nowMs + 15 * 60_000;
      })
      .sort((a: any, b: any) => new Date(a.nextRun).getTime() - new Date(b.nextRun).getTime())[0];

    const seats = ['#5b9bd5', '#4fb986', '#e07b39', '#9f7aea', '#f59e42', '#f472b6', '#60a5fa', '#a78bfa', '#34d399'];
    const stations = list.map((profile: any, index: number) => {
      const running = !!profile.gateway_running;
      const task = activeTaskByAssignee.get(profile.name);

      let reason: 'task' | 'scheduled' | 'idle';
      let room: string;
      let scheduledJob: string | undefined;

      if (task) {
        reason = 'task';
        room = 'Workspace';
      } else if (!running) {
        reason = 'idle';
        room = 'Lounge';
      } else if (upcomingJob) {
        reason = 'scheduled';
        room = 'Meeting';
        scheduledJob = upcomingJob.name || upcomingJob.id;
      } else {
        // Deterministic fallback: stable per-agent + hour, so agents don't
        // drift on every poll.  No global time-slot rotation.
        const hourBucket = Math.floor(nowMs / 3_600_000);
        const h = Math.abs((profile.name || '').split('').reduce((a: number, c: string) => a + c.charCodeAt(0) * 31, 0) + hourBucket) % 3;
        reason = 'idle';
        room = h === 0 ? 'Meeting' : h === 1 ? 'Lounge' : 'Workspace';
      }

      return {
        id: profile.name,
        name: profile.name,
        model: profile.model,
        state: running ? 'Working' : 'Offline',
        room,
        reason,
        task: task ? task.title : undefined,
        taskStatus: task ? task.status : undefined,
        scheduledJob,
        seat: index + 1,
        color: seats[index] || seats[0],
        freshness: new Date().toISOString()
      };
    });

    const active = stations.filter(s => s.state === 'Working').length;
    const offline = stations.filter(s => s.state === 'Offline').length;

    return {
      office: {
        availability: 'available',
        declared: stations.length,
        active: active,
        idle: 0,
        offline: offline,
        data: stations
      },
      fetchedAt: new Date().toISOString()
    };
  } catch (error) {
    return {
      office: {
        availability: 'error',
        declared: 0,
        active: 0,
        idle: 0,
        offline: 0,
        data: []
      },
      fetchedAt: new Date().toISOString()
    };
  }
}

export async function getDashboard() {
  const [runtime, tasks, calendar, activity, knowledge, channels, office] = await Promise.all([
    getRuntime(),
    getTasks(),
    getCalendar(),
    getActivity(),
    getKnowledge(),
    getChannels(),
    getOffice()
  ]);

  return {
    runtime: runtime.profiles,
    tasks: tasks.tasks,
    calendar: calendar.calendar,
    activity: activity.activity,
    knowledge: knowledge.skills,
    channels: channels.channels,
    office: office.office,
    fetchedAt: new Date().toISOString()
  };
}
