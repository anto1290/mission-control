'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  RefreshCw, Clock, Play, Pause, Trash2, Plus, Zap, Loader2, AlertCircle,
} from 'lucide-react';

interface CronJob {
  id: string; name: string; prompt?: string; schedule?: string;
  enabled: boolean; paused?: boolean;
  last_run_at?: string | null; last_run_outcome?: string | null; next_run_at?: string | null;
}

export default function JobsPage() {
  const [jobs, setJobs] = useState<CronJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newJob, setNewJob] = useState({ name: '', prompt: '', schedule: '', provider: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/hermes/jobs');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setJobs(data.jobs || []);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 30_000);
    return () => clearInterval(iv);
  }, [load]);

  async function doAction(jobId: string, suffix: string, method: string = 'POST') {
    setActionBusy(jobId);
    try {
      await fetch('/api/hermes/jobs/' + encodeURIComponent(jobId) + suffix, { method });
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionBusy(null);
    }
  }

  async function handleCreate() {
    if (!newJob.name && !newJob.prompt) return;
    setActionBusy('create');
    try {
      const res = await fetch('/api/hermes/jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newJob.name || undefined,
          prompt: newJob.prompt || undefined,
          schedule: newJob.schedule || undefined,
          provider: newJob.provider || undefined,
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setNewJob({ name: '', prompt: '', schedule: '', provider: '' });
      setShowCreate(false);
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionBusy(null);
    }
  }

  function fmtTime(t?: string | null) {
    if (!t) return '\u2014';
    const d = new Date(t);
    return isNaN(d.getTime())
      ? '\u2014'
      : d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Clock className="w-8 h-8 text-purple-400" />
            Scheduled Jobs
          </h1>
          <p className="text-slate-400 mt-1">Manage Hermes cron tasks and on-demand triggers</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 rounded-lg text-sm text-white transition-colors"
          >
            <Plus className="w-4 h-4" /> New Job
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-slate-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={'w-4 h-4 ' + (loading ? 'animate-spin' : '')} /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {showCreate && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Create Job</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              value={newJob.name}
              onChange={(e) => setNewJob({ ...newJob, name: e.target.value })}
              placeholder="Job name"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-purple-500"
            />
            <input
              value={newJob.schedule}
              onChange={(e) => setNewJob({ ...newJob, schedule: e.target.value })}
              placeholder="Cron schedule (e.g. 0 9 * * *)"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-purple-500 font-mono"
            />
          </div>
          <textarea
            value={newJob.prompt}
            onChange={(e) => setNewJob({ ...newJob, prompt: e.target.value })}
            placeholder="Prompt / instructions for the agent"
            rows={2}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-purple-500 resize-y"
          />
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-slate-300">
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={actionBusy === 'create' || (!newJob.name && !newJob.prompt)}
              className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              {actionBusy === 'create' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              Create
            </button>
          </div>
        </div>
      )}

      {loading && jobs.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
        </div>
      ) : jobs.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-sm">No scheduled jobs configured.</div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => {
            const paused = job.paused || !job.enabled;
            const busy = actionBusy === job.id;
            return (
              <div key={job.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold text-slate-200 truncate">{job.name}</span>
                    <span className={'text-[10px] px-2 py-0.5 rounded-full shrink-0 ' + (paused ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400')}>
                      {paused ? 'paused' : 'active'}
                    </span>
                    {job.schedule && (
                      <span className="text-xs font-mono text-slate-500 bg-slate-800 px-2 py-0.5 rounded shrink-0">{job.schedule}</span>
                    )}
                  </div>
                  {job.prompt && <p className="text-xs text-slate-500 mt-1 line-clamp-1">{job.prompt}</p>}
                  <div className="flex gap-4 mt-2 text-xs text-slate-500">
                    <span>Last: {fmtTime(job.last_run_at)}
                      {job.last_run_outcome && (
                        <span className={job.last_run_outcome === 'ok' ? 'text-emerald-400' : 'text-red-400'}>
                          ({job.last_run_outcome})
                        </span>
                      )}
                    </span>
                    <span>Next: {fmtTime(job.next_run_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => doAction(job.id, '/run')}
                    disabled={busy}
                    title="Run now"
                    className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4" />}
                  </button>
                  {paused ? (
                    <button
                      onClick={() => doAction(job.id, '/resume')}
                      disabled={busy}
                      title="Resume"
                      className="p-2 text-slate-400 hover:text-emerald-400 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Play className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => doAction(job.id, '/pause')}
                      disabled={busy}
                      title="Pause"
                      className="p-2 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <Pause className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    onClick={() => doAction(job.id, '', 'DELETE')}
                    disabled={busy}
                    title="Delete"
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}



