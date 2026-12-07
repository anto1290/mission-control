'use client';

import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, MessageSquare, Plus, Loader2, AlertCircle, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';

interface HermesSession {
  id: string;
  title?: string;
  message_count?: number;
  ended_at?: string | null;
  source?: string;
}

export default function SessionsPage() {
  const router = useRouter();
  const [sessions, setSessions] = useState<HermesSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/hermes/sessions');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      setSessions(data.sessions || []);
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

  async function createSession() {
    setActionBusy('create');
    try {
      const res = await fetch('/api/hermes/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        const text = await res.text().catch(() => '');
        // 501 / 502-with-unsupported: surface explicitly, don't fabricate.
        if (res.status === 501 || res.status === 503) {
          setError('Session creation is not supported on this Hermes API version: ' + text.slice(0, 200));
          return;
        }
        throw new Error('HTTP ' + res.status + ' ' + text.slice(0, 120));
      }
      const data = await res.json();
      if (data.session_id) router.push('/sessions/' + data.session_id);
      else await load();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setActionBusy(null);
    }
  }

  async function deleteSession(id: string) {
    if (!confirm('Delete this session? This cannot be undone.')) return;
    setActionBusy(id);
    try {
      await fetch('/api/hermes/sessions/' + encodeURIComponent(id), { method: 'DELETE' });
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
            <MessageSquare className="w-8 h-8 text-blue-400" />
            Sessions
          </h1>
          <p className="text-slate-400 mt-1">Hermes agent conversation sessions</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={createSession}
            disabled={actionBusy === 'create'}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
          >
            {actionBusy === 'create' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            New Session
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

      {loading && sessions.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
        </div>
      ) : sessions.length === 0 ? (
        <div className="text-center py-12 text-slate-500 text-sm">
          No sessions found. Create one to get started.
        </div>
      ) : (
        <div className="space-y-3">
          {sessions.map((s) => {
            const busy = actionBusy === s.id;
            const ended = !!s.ended_at;
            return (
              <div key={s.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-4">
                <button onClick={() => router.push('/sessions/' + s.id)} className="flex-1 min-w-0 text-left">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-200 truncate">
                      {s.title || s.id.slice(0, 12) + '\u2026'}
                    </span>
                    {s.source && (
                      <span className="text-xs bg-slate-800 px-2 py-0.5 rounded-full text-slate-500 shrink-0">{s.source}</span>
                    )}
                    {ended && (
                      <span className="text-xs bg-amber-500/20 px-2 py-0.5 rounded-full text-amber-400 shrink-0">ended</span>
                    )}
                  </div>
                  <div className="flex gap-4 mt-1 text-xs text-slate-500">
                    <span>{s.message_count ?? 0} messages</span>
                    <span>ID: <span className="font-mono text-slate-400">{s.id.slice(0, 20)}</span></span>
                    {s.ended_at && <span>Ended: {fmtTime(s.ended_at)}</span>}
                  </div>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => router.push('/sessions/' + s.id)}
                    className="p-2 text-slate-400 hover:text-blue-400 hover:bg-slate-800 rounded-lg transition-colors"
                    title="Open session"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteSession(s.id)}
                    disabled={busy}
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    title="Delete session"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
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

