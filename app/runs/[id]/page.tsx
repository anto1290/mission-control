'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ArrowLeft, StopCircle, CheckCircle, XCircle, Loader2, AlertCircle,
  Radio, RefreshCw,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

interface RunData {
  id: string;
  status: string;
  input?: string;
  session_id?: string;
  created_at?: string;
  completed_at?: string;
  error?: string;
  [k: string]: unknown;
}

interface RunEvent {
  event: string;
  data: unknown;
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

export default function RunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [run, setRun] = useState<RunData | null>(null);
  const [events, setEvents] = useState<RunEvent[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [approval, setApproval] = useState({ decision: 'approve' as 'approve' | 'deny', reason: '' });
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const eventRef = useRef<HTMLDivElement>(null);
  const esRef = useRef<AbortController | null>(null);

  const loadRun = useCallback(async () => {
    try {
      const res = await fetch('/api/hermes/runs/' + encodeURIComponent(id));
      if (res.ok) setRun(await res.json());
    } catch (e: any) {
      setError(e.message);
    }
  }, [id]);

  useEffect(() => {
    loadRun();
  }, [loadRun]);

  useEffect(() => {
    if (!run || !['started', 'running', 'waiting_for_approval'].includes(run.status)) return;

    const ctrl = new AbortController();
    esRef.current = ctrl;
    setStreaming(true);

    fetch('/api/hermes/runs/' + encodeURIComponent(id) + '/events', { signal: ctrl.signal })
      .then((res) => {
        if (!res.ok || !res.body) {
          setStreaming(false);
          loadRun();
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        function pump() {
          return reader.read().then(({ done, value }) => {
            if (done) {
              setStreaming(false);
              loadRun();
              return;
            }
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            buffer = lines.pop() || '';
            for (const line of lines) {
              if (line.startsWith('data:')) {
                try {
                  const evt = JSON.parse(line.slice(5).trim());
                  setEvents((prev) => [...prev, evt]);
                } catch {
                  setEvents((prev) => [...prev, { event: 'raw', data: line.slice(5).trim() }]);
                }
              }
            }
            eventRef.current?.scrollTo({ top: eventRef.current.scrollHeight });
            return pump();
          });
        }

        return pump();
      })
      .catch((e: any) => {
        if (e.name !== 'AbortError') setError(e.message);
        setStreaming(false);
      });

    return () => {
      ctrl.abort();
      setStreaming(false);
    };
  }, [run?.status, id]);

  async function stopRun() {
    setActionBusy('stop');
    try {
      await fetch('/api/hermes/runs/' + encodeURIComponent(id), { method: 'DELETE' });
      await loadRun();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionBusy(null);
    }
  }

  async function submitApproval() {
    setActionBusy('approval');
    try {
      const res = await fetch(
        '/api/hermes/runs/' + encodeURIComponent(id) + '/approval',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            decision: approval.decision,
            reason: approval.reason || undefined,
          }),
        },
      );
      if (!res.ok) throw new Error('HTTP ' + res.status);
      await loadRun();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionBusy(null);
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

  const status = run?.status || 'unknown';
  const style = STATUS_STYLE[status] || STATUS_STYLE.unknown;
  const isWaiting = status === 'waiting_for_approval';
  const isActive = ['started', 'running', 'waiting_for_approval', 'stopping'].includes(status);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/runs')}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-3">
              <span className={'text-[10px] px-2 py-0.5 rounded-full font-medium ' + style}>
                {status.toUpperCase()}
              </span>
              <span className="font-mono text-sm text-slate-400">{id.slice(0, 16)}…</span>
            </h1>
            <div className="flex gap-4 mt-1 text-xs text-slate-500">
              <span>Started: {fmtTime(run?.created_at)}</span>
              {run?.completed_at && <span>Ended: {fmtTime(run.completed_at)}</span>}
              {run?.session_id && (
                <button
                  onClick={() => router.push('/sessions/' + run.session_id)}
                  className="text-blue-400 hover:underline font-mono"
                >
                  session: {run.session_id.slice(0, 12)}…
                </button>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isActive && (
            <button
              onClick={stopRun}
              disabled={actionBusy === 'stop'}
              className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              {actionBusy === 'stop' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <StopCircle className="w-4 h-4" />
              )}
              Stop
            </button>
          )}
          <button
            onClick={loadRun}
            disabled={streaming}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg text-sm text-slate-300 transition-colors"
          >
            <RefreshCw className={'w-4 h-4 ' + (streaming ? 'animate-spin' : '')} />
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

      {run?.error && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          <div className="flex items-center gap-2 mb-1">
            <XCircle className="w-4 h-4" />
            Run error
          </div>
          <pre className="whitespace-pre-wrap font-mono text-xs mt-1">{run.error}</pre>
        </div>
      )}

      {/* Approval banner */}
      {isWaiting && (
        <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-xl">
          <h3 className="text-sm font-semibold text-purple-300 mb-3">Awaiting approval</h3>
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <button
                onClick={() => setApproval({ ...approval, decision: 'approve' })}
                className={
                  'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ' +
                  (approval.decision === 'approve'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700')
                }
              >
                <CheckCircle className="w-4 h-4" />
                Approve
              </button>
              <button
                onClick={() => setApproval({ ...approval, decision: 'deny' })}
                className={
                  'flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ' +
                  (approval.decision === 'deny'
                    ? 'bg-red-600 text-white'
                    : 'bg-slate-800 text-slate-400 hover:bg-slate-700')
                }
              >
                <XCircle className="w-4 h-4" />
                Deny
              </button>
            </div>
            <input
              value={approval.reason}
              onChange={(e) => setApproval({ ...approval, reason: e.target.value })}
              placeholder="Reason (optional)"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 focus:outline-none focus:border-purple-500"
            />
            <button
              onClick={submitApproval}
              disabled={actionBusy === 'approval'}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              {actionBusy === 'approval' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle className="w-4 h-4" />
              )}
              Submit
            </button>
          </div>
        </div>
      )}

      {/* Event stream */}
      <div className="bg-slate-950 border border-slate-800 rounded-xl">
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
          <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
            <Radio
              className={'w-4 h-4 ' + (streaming ? 'text-blue-400 animate-pulse' : 'text-slate-500')}
            />
            Event Stream
            <span className="text-xs text-slate-500 font-normal">{events.length} events</span>
          </h2>
          {streaming && (
            <span className="text-xs text-blue-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" />
              live
            </span>
          )}
        </div>
        <div ref={eventRef} className="max-h-96 overflow-y-auto p-4 space-y-2">
          {events.length === 0 ? (
            <div className="text-slate-600 text-sm text-center py-4">
              {streaming ? 'Waiting for events…' : 'No events yet.'}
            </div>
          ) : (
            events.map((evt, i) => {
              const isObj = typeof evt.data === 'object' && evt.data !== null;
              return (
                <div key={i} className="flex items-start gap-3 px-3 py-2 bg-slate-900 rounded-lg">
                  <span
                    className={
                      'text-[10px] px-2 py-0.5 rounded font-mono shrink-0 ' +
                      (evt.event === 'error'
                        ? 'bg-red-500/20 text-red-400'
                        : evt.event === 'complete' || evt.event === 'done'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-slate-800 text-slate-400')
                    }
                  >
                    {evt.event || 'unknown'}
                  </span>
                  <pre className="flex-1 text-xs text-slate-300 whitespace-pre-wrap font-mono overflow-x-hidden">
                    {isObj ? JSON.stringify(evt.data, null, 2) : String(evt.data)}
                  </pre>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}



