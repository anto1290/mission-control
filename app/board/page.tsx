'use client';

export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';

interface Task {
  id: string;
  title: string;
  body?: string | null;
  status: string;
  assignee?: string | null;
  priority?: number;
  tenant?: string | null;
  createdAt?: number | string | null;
  startedAt?: number | string | null;
  completedAt?: number | string | null;
  result?: string | null;
  skills?: string[] | null;
  childrenTotal?: number;
  childrenDone?: number;
  hasDiagnostic?: boolean;
}

interface TaskDetail {
  task: Task;
  parents: string[];
  children: string[];
  comments: Array<{ id: string; body: string; author: string; created_at: number }>;
  runs: Array<{ id: string; status: string; started_at: number; ended_at: number | null }>;
  diagnostics: Array<{ severity: string; message: string }>;
  fetchedAt: string;
}

const LANE_KEYS = [
  'triage', 'todo', 'scheduled', 'ready',
  'running', 'review', 'blocked', 'done',
] as const;

type LaneKey = (typeof LANE_KEYS)[number];

const LANES: Array<{ key: LaneKey; label: string; color: string }> = [
  { key: 'triage',    label: 'Triage',    color: 'bg-purple-500' },
  { key: 'todo',      label: 'Todo',      color: 'bg-gray-500' },
  { key: 'scheduled', label: 'Scheduled', color: 'bg-cyan-500' },
  { key: 'ready',     label: 'Ready',     color: 'bg-blue-500' },
  { key: 'running',   label: 'Running',   color: 'bg-green-500' },
  { key: 'review',    label: 'Review',    color: 'bg-amber-500' },
  { key: 'blocked',   label: 'Blocked',   color: 'bg-red-500' },
  { key: 'done',      label: 'Done',      color: 'bg-dark-500' },
];

const VALID_TRANSITIONS: Record<string, string[]> = {
  triage: ['todo', 'done'],
  todo: ['ready', 'blocked', 'done'],
  scheduled: ['ready', 'blocked'],
  ready: ['running', 'blocked'],
  running: ['review', 'blocked', 'done'],
  review: ['done', 'todo', 'blocked'],
  blocked: ['todo', 'ready'],
  done: [],
};

export default function BoardPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [assignees, setAssignees] = useState<any[]>([]);
  const [activeWorkers, setActiveWorkers] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [newTask, setNewTask] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newPriority, setNewPriority] = useState(0);
  const [creating, setCreating] = useState(false);

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [taskDetail, setTaskDetail] = useState<TaskDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [comment, setComment] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const fetchBoard = useCallback(async () => {
    try {
      const res = await fetch('/api/board');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setTasks(data.tasks || []);
      setAssignees(data.assignees || []);
      setActiveWorkers(data.activeWorkers);
      setStats(data.stats);
      setError(null);
    } catch (e: any) {
      setError(e.message || 'Failed to load board');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBoard();
    const interval = setInterval(fetchBoard, 30_000);
    return () => clearInterval(interval);
  }, [fetchBoard]);

  useEffect(() => {
    if (!selectedTaskId) { setTaskDetail(null); return; }
    setDetailLoading(true);
    fetch(`/api/tasks/${selectedTaskId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setTaskDetail(d))
      .catch(() => setTaskDetail(null))
      .finally(() => setDetailLoading(false));
  }, [selectedTaskId]);

  const createTask = async () => {
    if (!newTask.trim() || creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          title: newTask.trim(),
          assignee: newAssignee || undefined,
          priority: newPriority,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setNewTask(''); setNewAssignee(''); setNewPriority(0);
        fetchBoard();
      }
    } catch (e: any) { setError(e.message); }
    finally { setCreating(false); }
  };

  const transitionTask = async (taskId: string, targetStatus: string) => {
    setActionBusy(true);
    try {
      const action = targetStatus === 'done' ? 'complete' : 'status';
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, id: taskId, status: targetStatus }),
      });
      const data = await res.json();
      if (data.ok) fetchBoard();
      else setError(data.error || 'Action failed');
    } catch (e: any) { setError(e.message); }
    finally { setActionBusy(false); }
  };

  const reassign = async (taskId: string, profile: string, reason?: string) => {
    setActionBusy(true);
    try {
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reassign', id: taskId, profile, reason }),
      });
      const data = await res.json();
      if (data.ok) { fetchBoard(); if (selectedTaskId === taskId) setSelectedTaskId(null); }
    } catch (e: any) { setError(e.message); }
    finally { setActionBusy(false); }
  };

  const dispatch = async () => {
    setActionBusy(true);
    try {
      await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'dispatch' }),
      });
      fetchBoard();
    } catch (e: any) { setError(e.message); }
    finally { setActionBusy(false); }
  };

  const addCommentToTask = async (taskId: string, body: string) => {
    if (!body.trim()) return;
    setActionBusy(true);
    try {
      await fetch(`/api/tasks/${taskId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ body: body.trim() }),
      });
      setComment('');
      setSelectedTaskId(taskId);
    } catch (e: any) { setError(e.message); }
    finally { setActionBusy(false); }
  };

  const assigneeMap: Record<string, string> = {};
  (assignees as any[]).forEach((a: any) => {
    if (typeof a === 'string') assigneeMap[a] = a;
    else if (a && a.name) assigneeMap[a.name] = a.displayName || a.name;
  });

  const tasksByLane: Record<LaneKey, Task[]> = {
    triage: [], todo: [], scheduled: [], ready: [],
    running: [], review: [], blocked: [], done: [],
  };
  tasks.forEach(t => {
    const key = (t.status in tasksByLane ? t.status : 'triage') as LaneKey;
    tasksByLane[key].push(t);
  });

  return (
    <div className="max-w-[1440px] mx-auto px-4 py-8 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Kanban Board</h1>
          {stats && (
            <p className="text-dark-400 text-sm mt-1">
              {stats.total ?? 0} tasks · {stats.done ?? 0} done · {stats.blocked ?? 0} blocked
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {activeWorkers?.office && (
            <span className="text-xs text-dark-400">
              {activeWorkers.office.active ?? 0}/{activeWorkers.office.declared ?? 0} agents active
            </span>
          )}
          <button
            onClick={() => dispatch()}
            disabled={actionBusy}
            className="px-4 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            {actionBusy ? 'Working…' : 'Dispatch'}
          </button>
          <button
            onClick={fetchBoard}
            className="px-4 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-dark-300 text-sm"
          >
            ↻ Refresh
          </button>
        </div>
      </header>

      {/* New Task */}
      <div className="glass-card rounded-xl p-4">
        <div className="flex flex-wrap gap-3">
          <input
            type="text"
            value={newTask}
            onChange={(e) => setNewTask(e.target.value)}
            placeholder="New task title…"
            className="flex-1 min-w-[200px] px-4 py-2 rounded-lg bg-dark-800 border border-dark-700 text-white placeholder-dark-500 focus:outline-none focus:border-primary-500"
            onKeyDown={(e) => e.key === 'Enter' && createTask()}
          />
          <select
            value={newAssignee}
            onChange={(e) => setNewAssignee(e.target.value)}
            className="px-3 py-2 rounded-lg bg-dark-800 border border-dark-700 text-white focus:outline-none focus:border-primary-500"
          >
            <option value="">No assignee</option>
            {Object.entries(assigneeMap).map(([key, name]) => (
              <option key={key} value={key}>{name}</option>
            ))}
          </select>
          <select
            value={newPriority}
            onChange={e => setNewPriority(Number(e.target.value))}
            className="px-3 py-2 rounded-lg bg-dark-800 border border-dark-700 text-white focus:outline-none focus:border-primary-500"
          >
            <option value={0}>P0</option>
            <option value={1}>P1</option>
            <option value={2}>P2</option>
            <option value={3}>P3</option>
          </select>
          <button
            onClick={createTask}
            disabled={!newTask.trim() || creating}
            className="px-5 py-2 rounded-lg bg-primary-600 hover:bg-primary-500 disabled:opacity-50 text-white text-sm font-medium"
          >
            {creating ? 'Creating…' : 'Create'}
          </button>
        </div>
      </div>

      {/* 8-lane board */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="glass-card rounded-xl p-4 animate-pulse">
              <div className="h-4 bg-dark-700 rounded w-1/2 mb-4"></div>
              <div className="h-16 bg-dark-800 rounded"></div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {LANES.map(lane => (
            <div key={lane.key} className="glass-card rounded-xl p-4 flex flex-col min-h-[200px]">
              <div className="flex items-center gap-2 mb-3">
                <div className={`w-2.5 h-2.5 rounded-full ${lane.color}`}></div>
                <h3 className="font-semibold text-white text-sm">{lane.label}</h3>
                <span className="ml-auto px-2 py-0.5 rounded-full bg-dark-800 text-dark-400 text-xs">
                  {tasksByLane[lane.key].length}
                </span>
              </div>
              <div className="flex-1 space-y-2">
                {tasksByLane[lane.key].length === 0 ? (
                  <div className="text-center py-6 text-dark-500 text-xs">Empty</div>
                ) : (
                  tasksByLane[lane.key].map(task => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      assigneeNames={assigneeMap}
                      onClick={() => setSelectedTaskId(task.id)}
                    />
                  ))
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {/* Detail drawer */}
      {selectedTaskId && (
        <TaskDetailDrawer
          taskId={selectedTaskId}
          taskDetail={taskDetail}
          loading={detailLoading}
          transitions={taskDetail ? VALID_TRANSITIONS[taskDetail.task.status] || [] : []}
          assigneeMap={assigneeMap}
          comment={comment}
          onCommentChange={setComment}
          onAddComment={addCommentToTask}
          onTransition={transitionTask}
          onReassign={(id, profile, reason) => reassign(id, profile, reason)}
          onClose={() => { setSelectedTaskId(null); setComment(''); }}
          actionBusy={actionBusy}
        />
      )}
    </div>
  );
}


function TaskCard({
  task,
  assigneeNames,
  onClick,
}: {
  task: Task;
  assigneeNames: Record<string, string>;
  onClick: () => void;
}) {
  return (
    <div onClick={onClick} className="p-3 rounded-lg bg-dark-800/60 hover:bg-dark-800 cursor-pointer transition-colors">
      <div className="flex items-start justify-between gap-2">
        <p className="text-white text-sm font-medium leading-tight flex-1">{task.title}</p>
        {task.hasDiagnostic && <span className="text-xs text-amber-400 shrink-0">⚠</span>}
      </div>
      <div className="flex items-center gap-2 mt-2 flex-wrap">
        {task.assignee && (
          <span className="px-2 py-0.5 rounded text-xs bg-dark-700 text-dark-300">
            {assigneeNames[task.assignee] || task.assignee}
          </span>
        )}
        {task.priority !== undefined && task.priority > 0 && (
          <span className="text-xs text-dark-500">P{task.priority}</span>
        )}
        {task.childrenTotal > 0 && (
          <span className="text-xs text-dark-500">{task.childrenDone}/{task.childrenTotal}</span>
        )}
      </div>
    </div>
  );
}

function TaskDetailDrawer({
  taskId,
  taskDetail,
  loading,
  transitions,
  assigneeMap,
  comment,
  onCommentChange,
  onAddComment,
  onTransition,
  onReassign,
  onClose,
  actionBusy,
}: {
  taskId: string;
  taskDetail: TaskDetail | null;
  loading: boolean;
  transitions: string[];
  assigneeMap: Record<string, string>;
  comment: string;
  onCommentChange: (v: string) => void;
  onAddComment: (taskId: string, body: string) => Promise<void>;
  onTransition: (id: string, status: string) => Promise<void>;
  onReassign: (id: string, profile: string, reason?: string) => Promise<void>;
  onClose: () => void;
  actionBusy: boolean;
}) {
  const [reassignTo, setReassignTo] = useState('');
  const task = taskDetail?.task;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-40" onClick={onClose} />
      <div className="fixed right-0 top-0 h-full w-[480px] max-w-full bg-dark-900 border-l border-dark-700 z-50 overflow-y-auto">
        <div className="p-5 space-y-5">
          <div className="flex items-start justify-between">
            <h2 className="text-lg font-bold text-white flex-1">
              {loading ? 'Loading…' : task?.title || 'Task'}
            </h2>
            <button onClick={onClose} className="text-dark-400 hover:text-white text-xl leading-none">×</button>
          </div>

          {loading && !taskDetail && (
            <div className="space-y-3">
              <div className="h-4 bg-dark-800 rounded animate-pulse"></div>
              <div className="h-20 bg-dark-800 rounded animate-pulse"></div>
            </div>
          )}

          {taskDetail && task && (
            <>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`px-2 py-0.5 rounded text-xs font-medium ${
                  task.status === 'done' ? 'bg-green-500/20 text-green-400'
                  : task.status === 'blocked' ? 'bg-red-500/20 text-red-400'
                  : 'bg-dark-700 text-dark-300'
                }`}>{task.status}</span>
                {task.priority !== undefined && task.priority > 0 && (
                  <span className="text-xs text-dark-500">P{task.priority}</span>
                )}
              </div>

              {task.body && (
                <div>
                  <h3 className="text-sm font-semibold text-dark-300 mb-1">Description</h3>
                  <p className="text-sm text-dark-200 whitespace-pre-wrap">{task.body}</p>
                </div>
              )}

              {transitions.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-dark-300 mb-2">Transition</h3>
                  <div className="flex flex-wrap gap-2">
                    {transitions.map(s => (
                      <button key={s} onClick={() => onTransition(task.id, s)} disabled={actionBusy}
                        className="px-3 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-white text-xs disabled:opacity-50">
                        → {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-sm font-semibold text-dark-300 mb-2">Reassign</h3>
                <div className="flex gap-2">
                  <select value={reassignTo} onChange={e => setReassignTo(e.target.value)}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-dark-800 border border-dark-700 text-white text-xs focus:outline-none focus:border-primary-500">
                    <option value="">Select assignee…</option>
                    {Object.entries(assigneeMap).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
                  </select>
                  <button onClick={() => { if (reassignTo) onReassign(task.id, reassignTo); setReassignTo(''); }}
                    disabled={!reassignTo || actionBusy}
                    className="px-3 py-1.5 rounded-lg bg-dark-800 hover:bg-dark-700 text-white text-xs disabled:opacity-50">
                    Go
                  </button>
                </div>
              </div>
              {/* Comments */}
              <div>
                <h3 className="text-sm font-semibold text-dark-300 mb-2">Comments ({taskDetail.comments.length})</h3>
                {taskDetail.comments.length > 0 && (
                  <div className="space-y-2 mb-3 max-h-[200px] overflow-y-auto">
                    {taskDetail.comments.map(c => (
                      <div key={c.id} className="p-2 rounded bg-dark-800/50">
                        <div className="flex items-center justify-between text-xs text-dark-400 mb-1">
                          <span>{c.author}</span>
                          <span>{new Date(c.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-sm text-dark-200">{c.body}</p>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  <input value={comment} onChange={e => onCommentChange(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && comment.trim() && onAddComment(task.id, comment)}
                    placeholder="Add comment…"
                    className="flex-1 px-3 py-1.5 rounded-lg bg-dark-800 border border-dark-700 text-white text-xs focus:outline-none focus:border-primary-500" />
                  <button onClick={() => comment.trim() && onAddComment(task.id, comment)}
                    disabled={!comment.trim() || actionBusy}
                    className="px-3 py-1.5 rounded-lg bg-primary-600 hover:bg-primary-500 text-white text-xs disabled:opacity-50">
                    Send
                  </button>
                </div>
              </div>

              {/* Diagnostics */}
              {taskDetail.diagnostics.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-dark-300 mb-2">Diagnostics</h3>
                  <div className="space-y-1">
                    {taskDetail.diagnostics.map((d, i) => (
                      <div key={i} className={`px-2 py-1.5 rounded text-xs ${d.severity === 'error' ? 'bg-red-500/10 text-red-400' : 'bg-dark-800 text-dark-300'}`}>
                        {d.message}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Runs */}
              {taskDetail.runs.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-dark-300 mb-2">Runs</h3>
                  <div className="space-y-1">
                    {taskDetail.runs.slice(0, 5).map(r => (
                      <div key={r.id} className="flex items-center justify-between text-xs text-dark-400">
                        <span className={`px-1.5 py-0.5 rounded ${r.status === 'success' ? 'bg-green-500/20 text-green-400' : 'bg-dark-700'}`}>{r.status}</span>
                        <span>{new Date(r.started_at).toLocaleTimeString()}{r.ended_at ? ` → ${new Date(r.ended_at).toLocaleTimeString()}` : ''}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </>
          )}
        </div>
      </div>
    </>
  );
}

