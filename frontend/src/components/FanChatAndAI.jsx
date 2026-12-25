import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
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

const cachedChatByMatch = new Map();

export function FanChatPanel({ matchId = 'demo', initialMessages = [] }) {
  const { isAuthenticated } = useAuth();
  const [messages, setMessages] = useState(
    () => cachedChatByMatch.get(matchId) || initialMessages
  );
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
      const next = [...prev, normalized];
      cachedChatByMatch.set(matchId, next);
      return next;
    });
  };

  useEffect(() => {
    let active = true;
    const cached = cachedChatByMatch.get(matchId);
    setMessages(cached || initialMessages);
    const loadHistory = async () => {
      try {
        const { data } = await fetchChatMessages(matchId);
        if (!active) return;
        setDbOffline(false);
        if (Array.isArray(data?.messages)) {
          const normalized = data.messages.map(normalizeMessage);
          cachedChatByMatch.set(matchId, normalized);
          setMessages(normalized);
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
      setError('Sign in to post in the thread.');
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
      className="flex flex-col lg:min-h-0 lg:flex-1"
    >
      <div className="mb-2.5 flex items-center justify-between border-b border-navy-800 pb-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-ink">
            Fan Thread
          </h2>
          <span
            title={socketConnected ? 'Live' : 'Connecting'}
            className={`h-1.5 w-1.5 rounded-full ${
              socketConnected ? 'live-dot bg-live-500' : 'bg-amber-glow'
            }`}
          />
        </div>
        <span className="font-stat rounded-full bg-navy-850 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#61746a] dark:text-[#8ba094]">
          moderated
        </span>
      </div>

      <div className="max-h-60 space-y-2 overflow-y-auto rounded-xl border border-navy-800 bg-navy-850/40 p-2.5 lg:max-h-none lg:min-h-[160px] lg:flex-1">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-[11px] text-[#61746a] dark:text-[#8ba094]">
            Quiet in the press box — start the discussion.
          </p>
        ) : (
          messages.map((msg) => (
            <div key={msg.id} className="rounded-xl border border-navy-800/80 bg-navy-900 px-3 py-2 shadow-xs">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-live-500 dark:text-live-400">
                  <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-live-500/15 text-[9px] font-bold">
                    {String(msg.user || 'F').charAt(0).toUpperCase()}
                  </span>
                  <span className="truncate">{msg.user}</span>
                </span>
                <span className="font-stat shrink-0 text-[10px] text-[#61746a] dark:text-[#8ba094]">{msg.time}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-ink">{msg.text}</p>
            </div>
          ))
        )}
        <div ref={listEndRef} />
      </div>

      {dbOffline && !error && (
        <p className="mt-2 rounded-xl border border-amber-glow/40 bg-amber-glow/10 px-3 py-2 text-[11px] text-amber-glow">
          Chat storage is offline. Check MongoDB connection in backend/.env.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mt-2 rounded-xl border border-wicket-500/40 bg-wicket-500/10 px-3 py-2 text-[11px] text-wicket-400"
        >
          {error}
          {!isAuthenticated && (
            <>
              {' '}
              <Link to="/login" className="font-semibold text-[#edece6] underline">
                Sign in
              </Link>
            </>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-2.5 flex items-center gap-0 overflow-hidden rounded-xl border border-navy-700 bg-navy-950 focus-within:border-live-500">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={280}
          disabled={sending}
          placeholder={isAuthenticated ? 'Add a comment…' : 'Sign in to comment…'}
          className="w-full bg-transparent px-3.5 py-2.5 text-xs text-ink placeholder-[#61746a] outline-none disabled:opacity-60 dark:placeholder-[#6b7475]"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="kb-keep-white inline-flex h-9 w-10 shrink-0 items-center justify-center border-l border-navy-750 bg-live-500 text-white transition-colors hover:bg-live-600 disabled:cursor-not-allowed disabled:bg-navy-850 disabled:text-[#555f61]"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
        </button>
      </form>
    </section>
  );
}

const ASK_QUICK_PROMPTS = [
  'Who is playing right now?',
  'Who is the top scorer?',
  'What is the current run rate?',
  'How many wickets have fallen?',
];

export function AskMatchPanel({
  matchId = 'demo',
  liveMatch = null,
  fullPage = false,
}) {
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState([]);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState(null);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const endRef = useRef(null);
  const recognitionRef = useRef(null);
  const askQuestionRef = useRef(null);
  const skipAutoSubmitRef = useRef(false);

  const stopVoice = (cancelSubmit = false) => {
    skipAutoSubmitRef.current = Boolean(cancelSubmit);
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already stopped recognition
    }
    recognitionRef.current = null;
    setListening(false);
  };

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  };

  useEffect(() => {
    setMessages([]);
    setError('');
    stopVoice(true);
    stopSpeaking();
  }, [matchId]);

  useEffect(() => {
    return () => {
      stopVoice(true);
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (messages.length > 0 || asking) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, asking]);

  const askQuestion = async (q) => {
    const trimmed = q.trim();
    if (!trimmed || asking) return;

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMsgId = `u-${Date.now()}`;
    setError('');
    setQuestion('');
    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', text: trimmed, time: nowTime },
    ]);
    setAsking(true);

    try {
      const { data } = await askMatch(matchId, trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data?.answer || 'No answer returned.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          hasMatchData: Boolean(data?.hasMatchData),
          provider: data?.provider || 'stats',
        },
      ]);
    } catch (err) {
      setError(err.message || 'Could not get an answer.');
    } finally {
      setAsking(false);
    }
  };

  askQuestionRef.current = askQuestion;

  const toggleVoiceInput = () => {
    if (listening) {
      stopVoice();
      return;
    }

    const SpeechRecognition =
      typeof window !== 'undefined'
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

    if (!SpeechRecognition) {
      setError('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }

    setError('');
    stopSpeaking();

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-IN';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      let latestTranscript = '';
      let finalTranscript = '';
      skipAutoSubmitRef.current = false;

      recognition.onstart = () => {
        setListening(true);
      };

      recognition.onresult = (event) => {
        let interim = '';
        let finalText = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const chunk = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += chunk;
          } else {
            interim += chunk;
          }
        }
        if (finalText) {
          finalTranscript = `${finalTranscript} ${finalText}`.trim();
        }
        latestTranscript = (finalTranscript || interim).trim();
        if (latestTranscript) {
          setQuestion(latestTranscript.slice(0, 300));
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setError('Microphone permission denied. Please allow mic access in your browser.');
        } else if (event.error === 'no-speech') {
          setError('No speech detected. Tap the mic and ask your question again.');
        } else if (event.error !== 'aborted') {
          setError('Voice input stopped unexpectedly. Please try again.');
        }
        setListening(false);
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
        if (skipAutoSubmitRef.current) {
          skipAutoSubmitRef.current = false;
          return;
        }
        const spoken = (finalTranscript || latestTranscript).trim();
        if (spoken) {
          askQuestionRef.current?.(spoken.slice(0, 300));
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      setError('Could not start microphone. Please check browser mic permissions.');
    }
  };

  const toggleSpeakAnswer = (id, text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis) {
      setError('Audio playback is not supported in this browser.');
      return;
    }
    if (speakingId === id) {
      stopSpeaking();
      return;
    }
    stopSpeaking();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 1.02;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utterance);
  };

  const handleCopy = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Ignore clipboard failure
    }
  };

  const matchBadgeText = liveMatch
    ? `${liveMatch.battingTeam?.code || ''} ${liveMatch.status === 'upcoming' ? 'vs' : `${liveMatch.runs}/${liveMatch.wickets}`} ${liveMatch.bowlingTeam?.code || ''}`.trim()
    : '';

  return (
    <section
      aria-label="Ask the Match AI assistant"
      className={`flex flex-col ${
        fullPage ? 'min-h-[58vh]' : ''
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-navy-800 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-live-500 dark:text-live-400" />
          <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-ink">
            Match AI
          </h2>
          {matchBadgeText && (
            <span className="font-stat hidden truncate border-l border-navy-750 pl-2 text-[10px] text-[#61746a] dark:text-[#8b9494] sm:inline">
              {matchBadgeText}
            </span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <span className="font-stat rounded-full bg-live-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-live-500 dark:text-live-400">
            live stats
          </span>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMessages([]);
                setError('');
              }}
              title="Clear conversation"
              aria-label="Clear conversation"
              className="rounded p-1 text-[#6b7475] transition-colors hover:bg-navy-850 hover:text-[#edece6]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation Thread */}
      <div
        className={`flex flex-1 flex-col overflow-y-auto ${
          fullPage ? 'min-h-[300px] space-y-4 pb-4 pr-1' : 'max-h-72 space-y-3 pb-3'
        }`}
      >
        {messages.length === 0 ? (
          <div className="flex flex-1 flex-col justify-center py-2">
            <p className="text-xs leading-relaxed text-[#9ca3a3]">
              Ask anything about the live score, current batters, wickets, run rate, or match result — answers come strictly from stored MongoDB match stats.
            </p>
            <div
              className={`mt-3.5 grid gap-2 ${
                fullPage ? 'sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {ASK_QUICK_PROMPTS.map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={asking}
                  onClick={() => askQuestion(item)}
                  className="kb-btn-press rounded-xl border border-navy-750 bg-navy-850/60 px-3 py-2 text-left text-xs font-medium text-ink transition-colors hover:border-live-500/70 hover:bg-live-500/8 disabled:opacity-50"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {messages.map((msg) =>
              msg.role === 'user' ? (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-br-sm border border-live-500/25 bg-live-500/12 px-3.5 py-2 text-xs text-ink">
                    <p className="leading-relaxed">{msg.text}</p>
                    <p className="font-stat mt-1 text-right text-[9px] text-[#61746a] dark:text-[#8ba094]">
                      You · {msg.time}
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  key={msg.id}
                  className="rounded-2xl rounded-bl-sm border border-navy-800 border-l-2 border-l-live-500 bg-navy-850/60 px-3.5 py-2.5 text-xs"
                >
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="font-stat text-[10px] font-semibold uppercase tracking-wider text-live-400">
                      Krikbuzz AI
                      <span className="ml-1.5 font-normal text-[#6b7475]">
                        {msg.provider === 'gemini' ? '· gemini' : '· db stats'}
                      </span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleSpeakAnswer(msg.id, msg.text)}
                        aria-label={speakingId === msg.id ? 'Stop reading' : 'Read answer aloud'}
                        title={speakingId === msg.id ? 'Stop reading' : 'Listen'}
                        className="rounded p-0.5 text-[#6b7475] transition-colors hover:text-[#edece6]"
                      >
                        {speakingId === msg.id ? (
                          <VolumeX className="h-3 w-3 text-live-400" />
                        ) : (
                          <Volume2 className="h-3 w-3" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        aria-label="Copy answer"
                        className="rounded p-0.5 text-[#6b7475] transition-colors hover:text-[#edece6]"
                      >
                        {copiedId === msg.id ? (
                          <Check className="h-3 w-3 text-live-400" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="leading-relaxed text-[#e6ebf2]">{msg.text}</p>
                  {!msg.hasMatchData && (
                    <p className="mt-1.5 text-[10px] text-amber-glow">
                      No stored match data available for this fixture yet.
                    </p>
                  )}
                </div>
              )
            )}

            {asking && (
              <div className="flex items-center gap-2 border-l-2 border-navy-600 bg-navy-950/60 px-3.5 py-2.5 text-xs text-[#8b9494]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-live-400" />
                <span>Checking live match statistics…</span>
              </div>
            )}
            <div ref={endRef} />
          </>
        )}
      </div>

      {/* Error */}
      {error && (
        <div
          role="alert"
          className="mb-2.5 border-l-2 border-wicket-500 bg-navy-950 px-3 py-1.5 text-[11px] text-wicket-400"
        >
          {error}
        </div>
      )}

      {/* Quick follow-up links after conversation starts */}
      {messages.length > 0 && (
        <div className="no-scrollbar mb-2 flex items-center gap-3 overflow-x-auto text-[10px]">
          {ASK_SUGGESTIONS.slice(0, 3).map((item) => (
            <button
              key={item}
              type="button"
              disabled={asking}
              onClick={() => askQuestion(item)}
              className="shrink-0 text-[#8b9494] underline decoration-navy-700 underline-offset-4 hover:text-[#edece6] hover:decoration-live-500 disabled:opacity-50"
            >
              {item}
            </button>
          ))}
        </div>
      )}

      {/* Live Voice Status Indicator */}
      {listening && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-live-500/40 bg-live-500/10 px-3 py-1.5 text-[11px] font-medium text-live-500 dark:text-live-400">
          <span className="inline-flex items-center gap-2">
            <span className="live-dot h-2 w-2 rounded-full bg-live-500" />
            Listening… speak your cricket question
          </span>
          <button
            type="button"
            onClick={() => stopVoice(true)}
            className="text-[10px] font-semibold uppercase tracking-wider underline"
          >
            Stop
          </button>
        </div>
      )}

      {/* Bottom Flush Composer with Mic & Send */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          stopVoice(true);
          askQuestion(question);
        }}
        className={`flex items-center overflow-hidden rounded-xl border bg-navy-950 transition-colors ${
          listening ? 'border-live-500 ring-2 ring-live-500/20' : 'border-navy-700 focus-within:border-live-500'
        }`}
      >
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={300}
          disabled={asking}
          placeholder={
            listening
              ? 'Listening…'
              : 'Ask about score, batters, wickets, or tap the mic…'
          }
          className="w-full bg-transparent px-3.5 py-2.5 text-xs text-ink placeholder-[#61746a] outline-none disabled:opacity-60 dark:placeholder-[#6b7475]"
        />
        {question.length > 220 && (
          <span className="font-stat pr-2 text-[10px] text-[#6b7475]">
            {question.length}/300
          </span>
        )}
        <button
          type="button"
          onClick={toggleVoiceInput}
          disabled={asking}
          aria-label={listening ? 'Stop voice input' : 'Ask with microphone'}
          title={listening ? 'Stop listening' : 'Speak your question'}
          className={`inline-flex h-9 w-10 shrink-0 items-center justify-center border-l border-navy-750 transition-colors disabled:opacity-50 ${
            listening
              ? 'kb-keep-white bg-live-500 text-white hover:bg-live-600'
              : 'bg-navy-900 text-[#61746a] hover:bg-navy-850 hover:text-ink dark:text-[#9cb2a4] dark:hover:text-white'
          }`}
        >
          {listening ? (
            <MicOff className="h-3.5 w-3.5 animate-pulse" />
          ) : (
            <Mic className="h-3.5 w-3.5" />
          )}
        </button>
        <button
          type="submit"
          disabled={asking || !question.trim()}
          aria-label="Ask question"
          className="inline-flex h-9 w-10 shrink-0 items-center justify-center border-l border-navy-750 bg-live-500 text-[#f4f3ee] transition-colors hover:bg-live-600 disabled:cursor-not-allowed disabled:bg-navy-850 disabled:text-[#555f61]"
        >
          {asking ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Send className="h-3.5 w-3.5" />
          )}
        </button>
      </form>
    </section>
  );
}
