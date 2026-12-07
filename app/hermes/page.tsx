'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  RefreshCw, Server, CheckCircle, XCircle, AlertTriangle,
  Clock, Wrench, Puzzle, Cpu, Loader2,
} from 'lucide-react';

type HealthLevel = 'reachable' | 'authenticated' | 'ready' | 'degraded' | 'unavailable' | 'unknown';

interface DiscoveryData {
  health: {
    level: HealthLevel;
    liveness: 'ok' | 'down' | 'unknown';
    readiness: { status: string; checks?: Record<string, unknown> } | null;
    checkedAt: string;
  };
  capabilities: {
    platform: string;
    model: string;
    features: Record<string, boolean | string>;
  } | null;
  models: { id: string; object?: string }[];
  modelOptions: unknown | null;
  skills: { name: string; description?: string; category?: string }[];
  toolsets: {
    name: string; label?: string; description?: string;
    enabled?: boolean; configured?: boolean; tools?: string[];
  }[];
  synchronizedAt: string;
}

const LEVEL_STYLE: Record<HealthLevel, { bg: string; text: string }> = {
  reachable:     { bg: 'bg-blue-500/10 border-blue-500/30',     text: 'text-blue-400' },
  authenticated: { bg: 'bg-cyan-500/10 border-cyan-500/30',     text: 'text-cyan-400' },
  ready:         { bg: 'bg-emerald-500/10 border-emerald-500/30', text: 'text-emerald-400' },
  degraded:      { bg: 'bg-amber-500/10 border-amber-500/30',   text: 'text-amber-400' },
  unavailable:   { bg: 'bg-red-500/10 border-red-500/30',       text: 'text-red-400' },
  unknown:       { bg: 'bg-slate-500/10 border-slate-500/30',   text: 'text-slate-400' },
};

export default function HermesPage() {
  const [data, setData] = useState<DiscoveryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/hermes/discover');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setData(await res.json());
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

  const health = data?.health;
  const caps = data?.capabilities;
  const features = caps?.features || {};
  const level = health?.level || 'unknown';
  const style = LEVEL_STYLE[level] || LEVEL_STYLE.unknown;

  const featureFlags: { key: string; label: string; active: boolean }[] = [
    { key: 'chat_completions',    label: 'Chat Completions',    active: !!features['chat_completions'] },
    { key: 'responses_api',       label: 'Responses API',       active: !!features['responses_api'] },
    { key: 'run_submission',      label: 'Run Submission',      active: !!features['run_submission'] },
    { key: 'run_status',          label: 'Run Status',          active: !!features['run_status'] },
    { key: 'run_events_sse',      label: 'Run Events SSE',      active: !!features['run_events_sse'] },
    { key: 'run_stop',            label: 'Run Stop',            active: !!features['run_stop'] },
    { key: 'run_approval',        label: 'Run Approval',        active: !!features['run_approval'] },
    { key: 'reasoning_streaming', label: 'Reasoning Streaming', active: !!features['reasoning_streaming'] },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white flex items-center gap-3">
            <Server className="w-8 h-8 text-blue-400" />
            Hermes
          </h1>
          <p className="text-slate-400 mt-1">Live connection status, capabilities, and agent inventory</p>
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-sm text-slate-300 transition-colors disabled:opacity-50"
        >
          <RefreshCw className={'w-4 h-4 ' + (loading ? 'animate-spin' : '')} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm">
          <XCircle className="w-5 h-5 shrink-0" />
          <span>{error} — check HERMES_API_TOKEN is configured on the server.</span>
        </div>
      )}

      {/* Health banner */}
      <div className={'border rounded-xl p-5 ' + style.bg}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className={'w-14 h-14 rounded-full flex items-center justify-center bg-slate-900/50 ' + style.text}>
              {loading ? (
                <Loader2 className="w-7 h-7 animate-spin" />
              ) : level === 'ready' ? (
                <CheckCircle className="w-7 h-7" />
              ) : level === 'degraded' ? (
                <AlertTriangle className="w-7 h-7" />
              ) : level === 'unavailable' ? (
                <XCircle className="w-7 h-7" />
              ) : (
                <Server className="w-7 h-7" />
              )}
            </div>
            <div>
              <div className={'text-lg font-semibold ' + style.text}>
                {loading ? 'Checking…' : level.toUpperCase()}
              </div>
              <div className="text-sm text-slate-400 mt-1">
                Liveness: <span className={health?.liveness === 'ok' ? 'text-emerald-400' : 'text-red-400'}>{health?.liveness || 'unknown'}</span>
                {health?.readiness?.checks && (
                  <span className="ml-3">
                    Readiness: {Object.entries(health.readiness.checks as Record<string, unknown>).length} checks
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Clock className="w-3.5 h-3.5" />
            {health?.checkedAt && new Date(health.checkedAt).toLocaleTimeString()}
          </div>
        </div>

        {health?.readiness?.checks && Object.keys(health.readiness.checks).length > 0 && (
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
            {Object.entries(health.readiness.checks as Record<string, unknown>).map(([k, v]) => {
              const ok = v === 'ok' || v === true || v === 'pass';
              return (
                <div key={k} className={'px-3 py-2 rounded-lg text-xs flex items-center gap-2 ' + (ok ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400')}>
                  {ok ? <CheckCircle className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                  <span className="font-mono">{k}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Capabilities + Models */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4">
            API Capabilities{' '}
            {caps && <span className="ml-2 text-xs font-normal text-slate-500">{caps.platform} · {caps.model}</span>}
          </h2>
          {caps ? (
            <div className="space-y-2">
              {featureFlags.map((f) => (
                <div key={f.key} className={'flex items-center justify-between px-3 py-2 rounded-lg text-sm ' + (f.active ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-slate-800/50 border border-slate-700/30')}>
                  <span className={f.active ? 'text-slate-200' : 'text-slate-500'}>{f.label}</span>
                  {f.active ? <CheckCircle className="w-4 h-4 text-emerald-400" /> : <XCircle className="w-4 h-4 text-slate-600" />}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-sm">{loading ? 'Loading capabilities…' : 'No capability data'}</p>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-slate-500" />
            Available Models
            <span className="ml-auto text-xs font-normal text-slate-500">{data?.models.length || 0}</span>
          </h2>
          {data && data.models.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.models.map((m) => (
                <div key={m.id} className="flex items-center justify-between px-3 py-2 bg-slate-800/50 rounded-lg text-sm">
                  <span className="text-slate-200 font-mono">{m.id}</span>
                  {m.object && <span className="text-xs text-slate-500 font-mono">{m.object}</span>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-sm">{loading ? 'Loading…' : 'No models advertised'}</p>
          )}
          {data?.modelOptions && (
            <div className="mt-3">
              <p className="text-xs text-slate-400 mb-1">Providers (model/options):</p>
              <div className="text-xs text-slate-500 font-mono max-h-24 overflow-y-auto">
                {JSON.stringify(data.modelOptions, null, 2).slice(0, 400)}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Skills + Toolsets */}
      <div className="grid md:grid-cols-2 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Puzzle className="w-4 h-4 text-slate-500" />
            Skills
            <span className="ml-auto text-xs font-normal text-slate-500">{data?.skills.length || 0}</span>
          </h2>
          {data && data.skills.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.skills.map((s) => (
                <div key={s.name} className="px-3 py-2 bg-slate-800/50 rounded-lg text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-mono">{s.name}</span>
                    {s.category && (
                      <span className="text-xs bg-slate-700 px-2 py-0.5 rounded-full text-slate-400">{s.category}</span>
                    )}
                  </div>
                  {s.description && <p className="text-xs text-slate-500 mt-1 line-clamp-1">{s.description}</p>}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-sm">{loading ? 'Loading…' : 'No skills discovered'}</p>
          )}
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Wrench className="w-4 h-4 text-slate-500" />
            Toolsets
            <span className="ml-auto text-xs font-normal text-slate-500">{data?.toolsets.length || 0}</span>
          </h2>
          {data && data.toolsets.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data.toolsets.map((t) => (
                <div key={t.name} className="px-3 py-2 bg-slate-800/50 rounded-lg text-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-mono">{t.label || t.name}</span>
                    <div className="flex gap-1.5">
                      {t.enabled !== undefined && (
                        <span className={'text-[10px] px-1.5 py-0.5 rounded-full ' + (t.enabled ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-700 text-slate-500')}>
                          {t.enabled ? 'enabled' : 'off'}
                        </span>
                      )}
                      {t.configured !== undefined && (
                        <span className={'text-[10px] px-1.5 py-0.5 rounded-full ' + (t.configured ? 'bg-blue-500/20 text-blue-400' : 'bg-amber-500/20 text-amber-400')}>
                          {t.configured ? 'configured' : 'unconfigured'}
                        </span>
                      )}
                    </div>
                  </div>
                  {t.tools && t.tools.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {t.tools.slice(0, 6).map((tool) => (
                        <span key={tool} className="text-[10px] bg-slate-700 px-1.5 py-0.5 rounded text-slate-400 font-mono">{tool}</span>
                      ))}
                      {t.tools.length > 6 && (
                        <span className="text-[10px] text-slate-500 py-0.5">+{t.tools.length - 6}</span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-slate-500 text-sm">{loading ? 'Loading…' : 'No toolsets discovered'}</p>
          )}
        </div>
      </div>

      {data && (
        <div className="text-xs text-slate-600 text-center flex items-center justify-center gap-2">
          <Clock className="w-3 h-3" />
          Last synchronized: {new Date(data.synchronizedAt).toLocaleString()}
        </div>
      )}
    </div>
  );
}


