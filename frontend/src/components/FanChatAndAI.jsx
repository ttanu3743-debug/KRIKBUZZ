import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader2, Send } from 'lucide-react';
import { ASK_SUGGESTIONS } from '../data/previewMatchData.js';
import { useAuth } from '../context/AuthContext.jsx';
import { askMatch, fetchChatMessages, sendChatMessage } from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';

const formatTime = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const normalizeMessage = (msg) => ({
  id: msg.id,
  user: msg.user || msg.userName || 'Fan',
  role: msg.role || 'fan',
  time: msg.time || formatTime(msg.createdAt),
  text: msg.text,
});

export function FanChatPanel({ matchId = 'demo', initialMessages = [] }) {
  const { isAuthenticated } = useAuth();
  const [messages, setMessages] = useState(initialMessages);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [socketConnected, setSocketConnected] = useState(false);
  const [dbOffline, setDbOffline] = useState(false);
  const listEndRef = useRef(null);

  const appendUniqueMessage = (incoming) => {
    const normalized = normalizeMessage(incoming);
    setMessages((prev) => {
      if (prev.some((m) => String(m.id) === String(normalized.id))) {
        return prev;
      }
      return [...prev, normalized];
    });
  };

  useEffect(() => {
    let active = true;
    const loadHistory = async () => {
      try {
        const { data } = await fetchChatMessages(matchId);
        if (!active) return;
        setDbOffline(false);
        if (Array.isArray(data?.messages)) {
          setMessages(data.messages.map(normalizeMessage));
        }
      } catch (err) {
        if (!active) return;
        if (err.status === 503) setDbOffline(true);
      }
    };
    loadHistory();
    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    const socket = createMatchSocket(matchId, 0);
    const handleConnect = () => setSocketConnected(true);
    const handleDisconnect = () => setSocketConnected(false);
    const handleChatEvent = (payload) => {
      if (payload?.message) {
        setDbOffline(false);
        appendUniqueMessage(payload.message);
      }
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('chat', handleChatEvent);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('chat', handleChatEvent);
      socket.disconnect();
    };
  }, [matchId]);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;

    setError('');
    if (!isAuthenticated) {
      setError('Log in to post in fan chat.');
      return;
    }

    setSending(true);
    try {
      const { data } = await sendChatMessage(matchId, text);
      if (data?.message) appendUniqueMessage(data.message);
      setDbOffline(false);
      setDraft('');
    } catch (err) {
      if (err.status === 503) setDbOffline(true);
      setError(err.message || 'Could not send message.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section
      aria-label="Fan chat"
      className="flex flex-col overflow-hidden rounded-xl border border-navy-750 bg-navy-900 lg:min-h-0 lg:flex-1"
    >
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Fan Chat
          </h2>
          <span
            title={socketConnected ? 'Connected' : 'Reconnecting'}
            className={`h-1.5 w-1.5 rounded-full ${
              socketConnected ? 'bg-live-500' : 'bg-amber-glow'
            }`}
          />
        </div>
        <span className="text-[11px] text-slate-500">Moderated</span>
      </div>

      <div className="max-h-60 divide-y divide-navy-800/70 overflow-y-auto px-4 lg:max-h-none lg:min-h-[150px] lg:flex-1">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No messages yet. Say hi!
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="py-2.5">
              <div className="flex items-baseline justify-between gap-2 text-[11px]">
                <span className="font-semibold text-pitch-400">{msg.user}</span>
                <span className="tabular-nums text-slate-500">{msg.time}</span>
              </div>
              <p className="mt-0.5 text-xs leading-relaxed text-slate-200">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={listEndRef} />
      </div>

      {dbOffline && !error && (
        <p className="mx-3 mb-2 rounded-md bg-navy-850 px-2.5 py-1.5 text-[11px] text-amber-glow">
          Chat storage is offline. Check MongoDB connection in backend/.env.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mx-3 mb-2 rounded-md border border-wicket-500/35 bg-wicket-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
        >
          {error}
          {!isAuthenticated && (
            <>
              {' '}
              <Link to="/login" className="font-semibold text-white underline">
                Log in
              </Link>
            </>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="border-t border-navy-800 p-3">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={280}
            disabled={sending}
            placeholder={isAuthenticated ? 'Write a message…' : 'Log in to chat…'}
            className="w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition-colors focus:border-pitch-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label="Send message"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-live-500 text-white transition-colors hover:bg-live-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {sending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </form>
    </section>
  );
}

export function AskMatchPanel({ matchId = 'demo' }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');

  const askQuestion = async (q) => {
    const trimmed = q.trim();
    if (!trimmed || asking) return;

    setError('');
    setAsking(true);
    try {
      const { data } = await askMatch(matchId, trimmed);
      setHistory((prev) => [
        {
          id: Date.now(),
          q: trimmed,
          a: data?.answer || 'No answer returned.',
          hasMatchData: Boolean(data?.hasMatchData),
        },
        ...prev.slice(0, 4),
      ]);
      setQuestion('');
    } catch (err) {
      setError(err.message || 'Could not get an answer.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <section
      aria-label="Ask the Match assistant"
      className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900"
    >
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
          Ask the Match
        </h2>
        <span className="text-[11px] text-slate-500">Live stats Q&amp;A</span>
      </div>

      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-1.5">
          {ASK_SUGGESTIONS.map((item) => (
            <button
              key={item}
              type="button"
              disabled={asking}
              onClick={() => askQuestion(item)}
              className="rounded-md border border-navy-700 bg-navy-850 px-2.5 py-1 text-[11px] text-slate-300 transition-colors hover:border-navy-600 hover:text-white disabled:opacity-50"
            >
              {item}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={300}
            disabled={asking}
            placeholder="Ask about score, wickets, run rate…"
            className="w-full rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-white placeholder-slate-500 outline-none transition-colors focus:border-pitch-500 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={asking || !question.trim()}
            className="inline-flex h-8 shrink-0 items-center justify-center rounded-lg bg-pitch-500 px-3 text-xs font-semibold text-white transition-colors hover:bg-pitch-600 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : 'Ask'}
          </button>
        </form>

        {error && (
          <div
            role="alert"
            className="rounded-md border border-wicket-500/35 bg-wicket-500/10 px-2.5 py-1.5 text-[11px] text-rose-200"
          >
            {error}
          </div>
        )}

        {history.length > 0 && (
          <div className="max-h-56 divide-y divide-navy-800 overflow-y-auto border-t border-navy-800 pt-1">
            {history.map((item) => (
              <div key={item.id} className="py-2.5 text-xs">
                <p className="font-semibold text-white">{item.q}</p>
                <p className="mt-1 leading-relaxed text-slate-300">{item.a}</p>
                {!item.hasMatchData && (
                  <p className="mt-1 text-[10px] text-slate-500">
                    No live match data stored yet
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
