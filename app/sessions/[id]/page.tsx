'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ArrowLeft, Send, Loader2, AlertCircle, Trash2, RefreshCw, MessageSquare,
} from 'lucide-react';
import { useParams, useRouter } from 'next/navigation';

interface Message {
  role: string;
  content: string | unknown[];
  timestamp?: string;
  tool_calls?: unknown[];
  tool_call_id?: string;
  name?: string;
  [k: string]: unknown;
}

export default function SessionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sessRes, msgRes] = await Promise.all([
        fetch('/api/hermes/sessions/' + encodeURIComponent(id)),
        fetch('/api/hermes/sessions/' + encodeURIComponent(id) + '/messages'),
      ]);
      if (sessRes.ok) setSession(await sessRes.json());
      if (msgRes.ok) {
        const data = await msgRes.json();
        setMessages(data.messages || []);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      }, 50);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function send() {
    if (!input.trim()) return;
    setSending(true);
    setError(null);
    const userMsg: Message = { role: 'user', content: input, timestamp: new Date().toISOString() };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    try {
      const res = await fetch(
        '/api/hermes/sessions/' + encodeURIComponent(id) + '/chat',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ input: userMsg.content }),
        },
      );
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const assistantMsg: Message = {
        role: 'assistant',
        content:
          typeof data === 'string'
            ? data
            : data.output || data.content || JSON.stringify(data, null, 2),
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSending(false);
      setTimeout(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
      }, 50);
    }
  }

  async function forkSession() {
    setBusy('fork');
    try {
      const res = await fetch(
        '/api/hermes/sessions/' + encodeURIComponent(id) + '/fork',
        { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' },
      );
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (data.session_id) router.push('/sessions/' + data.session_id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  async function deleteSession() {
    if (!confirm('Delete this session? This cannot be undone.')) return;
    setBusy('delete');
    try {
      await fetch('/api/hermes/sessions/' + encodeURIComponent(id), { method: 'DELETE' });
      router.push('/sessions');
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  function fmtMsgContent(msg: Message) {
    const c = msg.content;
    if (typeof c === 'string') return c;
    if (Array.isArray(c)) {
      return c
        .map((p: any) => p?.text || p?.content || JSON.stringify(p))
        .join('\n');
    }
    return JSON.stringify(c, null, 2);
  }

  return (
    <div className="flex flex-col h-full min-h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 text-slate-400 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-blue-400" />
              {session?.title || id.slice(0, 12) + '\u2026'}
            </h1>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{id}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={forkSession}
            disabled={busy === 'fork'}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 rounded-lg text-sm text-slate-300 transition-colors"
            title="Fork session"
          >
            {busy === 'fork' ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Fork
          </button>
          <button
            onClick={deleteSession}
            disabled={busy === 'delete'}
            className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-red-900/40 disabled:opacity-50 rounded-lg text-sm text-slate-300 transition-colors"
            title="Delete session"
          >
            {busy === 'delete' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
            Delete
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-3 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm mb-4">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Message list */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto space-y-4 bg-slate-950 border border-slate-800 rounded-xl p-4 min-h-[300px]"
      >
        {loading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-slate-500" />
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-8 text-slate-600 text-sm">
            No messages yet. Type a message below to start the conversation.
          </div>
        ) : (
          messages.map((msg, i) => <MessageBubble key={i} msg={msg} fmt={fmtMsgContent} />)
        )}
      </div>

      {/* Input */}
      <div className="mt-4 flex gap-3">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && send()}
          placeholder="Type a message…"
          disabled={sending}
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm text-slate-200 focus:outline-none focus:border-blue-500 disabled:opacity-50"
        />
        <button
          onClick={send}
          disabled={sending || !input.trim()}
          className="flex items-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-xl text-sm text-white transition-colors"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send
        </button>
      </div>
    </div>
  );
}

function MessageBubble({ msg, fmt }: { msg: Message; fmt: (m: Message) => string }) {
  const isUser = msg.role === 'user';
  const isAssistant = msg.role === 'assistant';
  const isTool = msg.role === 'tool';

  const badgeCls = isUser
    ? 'bg-blue-500/10 border-blue-500/30 text-blue-300'
    : isAssistant
    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
    : isTool
    ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
    : 'bg-slate-500/10 border-slate-500/30 text-slate-400';

  const bubbleCls = isUser
    ? 'bg-blue-600/10 border-blue-500/30'
    : 'bg-slate-900 border-slate-800';

  return (
    <div className={'flex ' + (isUser ? 'justify-end' : 'justify-start')}>
      <div className={'max-w-[80%] rounded-xl border px-4 py-3 ' + bubbleCls}>
        <div className="flex items-center gap-2 mb-1.5">
          <span className={'text-[10px] px-1.5 py-0.5 rounded font-mono border ' + badgeCls}>
            {msg.role}
          </span>
          {msg.name && <span className="text-[10px] text-slate-500">{msg.name}</span>}
          {msg.timestamp && (
            <span className="text-[10px] text-slate-600">
              {new Date(msg.timestamp).toLocaleTimeString()}
            </span>
          )}
        </div>
        <pre className="text-sm text-slate-200 whitespace-pre-wrap font-sans">{fmt(msg)}</pre>
      </div>
    </div>
  );
}


