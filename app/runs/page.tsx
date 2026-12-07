'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  RefreshCw, Play, Clock, Loader2, AlertCircle, ArrowRight,
} from 'lucide-react';
import { useRouter } from 'next/navigation';

interface HermesRun {
  id: string;
  status: string;
  session_id?: string;
  input?: string;
  created_at?: string;
  completed_at?: string;
  error?: string;
  [k: string]: unknown;
}

const STATUS_STYLE: Record<string, string> = {
  started:    'bg-slate-500/20 text-slate-400',
  running:    'bg-blue-500/20 text-blue-400',
  completed:  'bg-emerald-500/20 text-emerald-400',
  failed:     'bg-red-500/20 text-red-400',
  cancelled:  'bg-amber-500/20 text-amber-400',
  interrupted:'bg-amber-500/20 text-amber-400',
  stopping:   'bg-amber-500/20 text-amber-400',
  waiting_for_approval: 'bg-purple-500/20 text-purple-400',
  unknown:    'bg-slate-500/20 text-slate-400',
};

export default function RunsPage() {
  const router = useRouter();
  const [runs, setRuns] = useState<HermesRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newRun, setNewRun] = useState({ input: '', sessionId: '', model: '', provider: '' });
  const [creating, setCreating] = useState(false);
  const [listUnsupported, setListUnsupported] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/hermes/runs?limit=50');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setRuns(data.runs || []);
      // No upstream run-history endpoint: surface explicit unsupported state.
      setListUnsupported(!!data.unsupported || (Array.isArray(data.runs) && data.runs.length === 0 && !!data.noUpstreamList));
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const iv = setInterval(load, 15_000);
    return () => clearInterval(iv);
  }, [load]);

  async function createRun() {
    if (!newRun.input.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch('/api/hermes/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          input: newRun.input,
          sessionId: newRun.sessionId || undefined,
          model: newRun.model || undefined,
          provider: newRun.provider || undefined,
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setNewRun({ input: '', sessionId: '', model: '', provider: '' });
      setShowCreate(false);
      if (data.run_id) {
        router.push('/runs/' + data.run_id);
        return;
      }
      await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setCreating(false);
    }
  }

  function fmtTime(t?: string) {
    if (!t) return '\u2014';
    const d = new Date(t);
    return isNaN(d.getTime())
      ? '\u2014'
      : d.toLocaleString(undefined, {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
        });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Clock className="w-8 h-8 text-emerald-400" />
            Agent Runs
          </h1>
          <p className="text-slate-400 mt-1">Hermes run history and status</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm text-white transition-colors"
          >
            <Play className="w-4 h-4" /> New Run
          </button>
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-slate-300 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={'w-4 h-4 ' + (loading ? 'animate-spin' : '')} />
            Refresh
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
          <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wide">Start a Run</h3>
          <textarea
            value={newRun.input}
            onChange={(e) => setNewRun({ ...newRun, input: e.target.value })}
            placeholder="Task input for the agent…"
            rows={2}
            className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 resize-y"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              value={newRun.sessionId}
              onChange={(e) => setNewRun({ ...newRun, sessionId: e.target.value })}
              placeholder="Session ID (optional)"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 font-mono"
            />
            <input
              value={newRun.model}
              onChange={(e) => setNewRun({ ...newRun, model: e.target.value })}
              placeholder="Model (optional)"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
            />
            <input
              value={newRun.provider}
              onChange={(e) => setNewRun({ ...newRun, provider: e.target.value })}
              placeholder="Provider (optional)"
              className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button onClick={() => setShowCreate(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-slate-300">
              Cancel
            </button>
            <button
              onClick={createRun}
              disabled={creating || !newRun.input.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              Start Run
            </button>
          </div>
        </div>
      )}

      {loading && runs.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
        </div>
      ) : listUnsupported ? (
        <div className="text-center py-12 text-amber-400/80 text-sm">
          Run history is not exposed by this Hermes API server version.
          <p className="text-slate-500 mt-1 text-xs">You can still start a new run and track it by run ID.</p>
        </div>
      ) : runs.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-sm">
          No runs found. Start one to see activity.
        </div>
      ) : (
        <div className="space-y-2">
          {runs.map((run) => {
            const style = STATUS_STYLE[run.status] || STATUS_STYLE.unknown;
            const isRunning = run.status === 'running' || run.status === 'started' || run.status === 'waiting_for_approval';
            return (
              <button
                key={run.id}
                onClick={() => router.push('/runs/' + run.id)}
                className="w-full bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-xl p-4 flex items-center justify-between gap-4 text-left transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={'text-[10px] px-2 py-0.5 rounded-full font-medium ' + style}>
                      {run.status.toUpperCase()}
                    </span>
                    <span className="text-xs font-mono text-slate-500">
                      {run.id.slice(0, 12)}…
                    </span>
                    {run.session_id && (
                      <span className="text-xs text-slate-600 font-mono">
                        session: {run.session_id.slice(0, 8)}…
                      </span>
                    )}
                  </div>
                  {run.input && (
                    <p className="text-xs text-slate-500 mt-1 line-clamp-1">{run.input}</p>
                  )}
                  <div className="flex gap-4 mt-1.5 text-xs text-slate-600">
                    <span>Started: {fmtTime(run.created_at)}</span>
                    {run.completed_at && <span>Ended: {fmtTime(run.completed_at)}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {isRunning && <Loader2 className="w-4 h-4 animate-spin text-blue-400" />}
                  <ArrowRight className="w-4 h-4 text-slate-600" />
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}



