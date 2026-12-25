import { useEffect, useState } from 'react';
import { Loader2, Mic, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { BallBadge, inferBallKind } from './MatchBadges.jsx';
import { PlayerAvatar } from './SquadsTabView.jsx';
import { askMatch } from '../services/api.js';

const formatTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export default function LiveTabView({
  match,
  commentary,
  overSummaries,
}) {
  const {
    id: matchId,
    activeBatters = [],
    activeBowler,
    partnership,
    inningsSummaries = [],
    statusLabel,
    recentUpdates = [],
    chaseText,
    teams,
    rawSyncedAt,
  } = match;

  const hasPlayers = activeBatters.length > 0;
  const hasCommentary = commentary.length > 0;

  const [aiLine, setAiLine] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [speaking, setSpeaking] = useState(false);

  const stopSpeech = () => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  useEffect(() => {
    setAiLine('');
    setAiError('');
    stopSpeech();
    return () => stopSpeech();
  }, [matchId]);

  const handleGenerateCommentary = async () => {
    if (!matchId || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    stopSpeech();
    try {
      const { data } = await askMatch(
        matchId,
        'Give a lively 2-sentence live cricket commentary update strictly using the current verified score, overs, run rate, and match situation. Do not invent any ball events or unlisted player names.'
      );
      setAiLine(data?.answer || '');
    } catch (err) {
      setAiError(err.message || 'Could not generate commentary right now.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleToggleSpeak = (text) => {
    if (typeof window === 'undefined' || !window.speechSynthesis || !text) return;
    if (speaking) {
      stopSpeech();
      return;
    }
    stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 1.02;
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  // Real score-snapshot commentary entries (strictly verified updates from MongoDB)
  const snapshotEntries =
    recentUpdates.length > 0
      ? [...recentUpdates].reverse()
      : teams?.batting?.score && teams.batting.score !== '—'
        ? [
            {
              score: teams.batting.score,
              overs: teams.batting.overs || '0.0',
              statusText: chaseText || '',
              recordedAt: rawSyncedAt || null,
            },
          ]
        : [];

  return (
    <div className="animate-slide-up flex min-w-0 flex-col gap-4 lg:min-h-0 lg:flex-1">
      {/* Compact Broadcast Batting & Bowling Table (when data source supplies current players) */}
      {hasPlayers && (
        <div className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px]">
              <thead>
                <tr className="border-b border-navy-800 bg-navy-850 text-[11px] font-medium text-slate-400">
                  <th className="px-3 py-2 sm:px-4">Batter</th>
                  <th className="px-2 py-2 text-right">R</th>
                  <th className="px-2 py-2 text-right">B</th>
                  <th className="px-2 py-2 text-right">4s</th>
                  <th className="px-2 py-2 text-right">6s</th>
                  <th className="px-3 py-2 text-right sm:px-4">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-800">
                {activeBatters.map((batter) => (
                  <tr key={batter.name}>
                    <td className="px-3 py-2.5 font-semibold text-ink sm:px-4">
                      <span className="inline-flex items-center gap-2 whitespace-nowrap">
                        <PlayerAvatar
                          name={batter.name}
                          size="sm"
                          ringClass={batter.onStrike ? 'border-live-500/70' : 'border-navy-700'}
                        />
                        <span>
                          {batter.name}
                          {batter.onStrike && (
                            <span className="text-live-400" title="On strike">
                              *
                            </span>
                          )}
                        </span>
                      </span>
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-right font-bold text-ink">
                      {batter.runs}
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-right text-[#61746a] dark:text-slate-400">
                      {batter.balls}
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-right text-[#61746a] dark:text-slate-400">
                      {batter.fours}
                    </td>
                    <td className="tabular-nums px-2 py-2.5 text-right text-[#61746a] dark:text-slate-400">
                      {batter.sixes}
                    </td>
                    <td className="tabular-nums px-3 py-2.5 text-right text-[#3f5248] dark:text-slate-300 sm:px-4">
                      {Number(batter.sr || 0).toFixed(1)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {activeBowler?.name && (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-800 bg-navy-850/70 px-3 py-2 text-xs sm:px-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#3f5248] dark:text-slate-300">
                <span className="text-[#61746a] dark:text-slate-500">Bowling:</span>
                <span className="font-semibold text-ink">{activeBowler.name}</span>
                <span className="tabular-nums text-[#61746a] dark:text-slate-400">
                  {activeBowler.overs}-{activeBowler.maidens}-{activeBowler.runs}-
                  {activeBowler.wickets}
                </span>
                <span className="tabular-nums text-[#61746a] dark:text-slate-500">
                  (Econ {Number(activeBowler.econ || 0).toFixed(2)})
                </span>
              </div>
              {partnership && partnership.balls > 0 && (
                <div className="tabular-nums text-[#61746a] dark:text-slate-400">
                  Partnership:{' '}
                  <strong className="font-semibold text-ink">
                    {partnership.runs} ({partnership.balls})
                  </strong>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Real Match Innings Summary — flat ledger table */}
      {!hasPlayers && inningsSummaries.length > 0 && (
        <div className="rounded-xl border border-navy-750 bg-navy-900 p-4 shadow-sm">
          <div className="mb-2 flex items-baseline justify-between">
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-ink">
              Innings Summary
            </h2>
            <span className="font-stat text-[10px] uppercase tracking-wider text-live-500">
              {statusLabel === 'LIVE' ? 'live' : statusLabel}
            </span>
          </div>
          <div className="divide-y divide-navy-800 border-t border-navy-800">
            {inningsSummaries.map((inn, i) => (
              <div
                key={`${inn.name}-${i}`}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <span className="truncate font-medium text-ink">
                  {inn.name || `Innings ${i + 1}`}
                </span>
                <span className="font-stat shrink-0 font-semibold text-ink">
                  {inn.runs}/{inn.wickets}{' '}
                  <span className="font-normal text-[#61746a] dark:text-[#8b9494]">
                    ({inn.overs} ov)
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live Commentary Section */}
      <section className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900 shadow-sm lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 bg-navy-850 px-4 py-2.5">
          <div className="flex items-center gap-2">
            {statusLabel === 'LIVE' && (
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-live-500" />
            )}
            <h2 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-ink">
              Live Commentary
            </h2>
            <span className="font-stat text-[10px] uppercase tracking-wider text-[#61746a] dark:text-[#8b9494]">
              {hasCommentary ? 'ball-by-ball' : 'verified feed'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {aiLine && (
              <button
                type="button"
                onClick={() => handleToggleSpeak(aiLine)}
                aria-label={speaking ? 'Stop audio commentary' : 'Listen to commentary'}
                className="inline-flex items-center gap-1 rounded-lg border border-navy-700 bg-navy-900 px-2.5 py-1 text-[11px] font-semibold text-ink transition-colors hover:border-live-500"
              >
                {speaking ? (
                  <>
                    <VolumeX className="h-3.5 w-3.5 text-live-500" />
                    Stop
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-live-500" />
                    Listen
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleGenerateCommentary}
              disabled={aiLoading}
              className="kb-btn-press inline-flex items-center gap-1 rounded-lg border border-live-500/40 bg-live-500/10 px-2.5 py-1 text-[11px] font-semibold text-live-500 transition-colors hover:bg-live-500/20 disabled:opacity-60 dark:text-live-400"
            >
              {aiLoading ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <Sparkles className="h-3 w-3" />
              )}
              {aiLine ? 'Refresh AI line' : 'AI commentary'}
            </button>
          </div>
        </div>

        {/* Optional AI broadcast commentary line grounded strictly in MongoDB stats */}
        {(aiLine || aiError) && (
          <div className="border-b border-navy-800 bg-live-500/5 px-4 py-3">
            {aiError ? (
              <p className="text-xs text-wicket-400">{aiError}</p>
            ) : (
              <div className="flex items-start gap-2.5">
                <Mic className="mt-0.5 h-3.5 w-3.5 shrink-0 text-live-500" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-ink">{aiLine}</p>
                  <p className="font-stat mt-1 text-[10px] uppercase tracking-wider text-[#61746a] dark:text-[#8b9494]">
                    AI summary · verified match stats
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ball-by-Ball Feed when deliveries exist, otherwise verified real score-change lines */}
        <div className="lg:relative lg:min-h-[320px] lg:flex-1">
          <div className="max-h-[290px] divide-y divide-navy-800 overflow-y-auto lg:absolute lg:inset-0 lg:max-h-none">
          {hasCommentary ? (
            commentary.map((ball, idx) => {
              const prevBall = commentary[idx - 1];
              const showOverSummary =
                prevBall && prevBall.over > ball.over && overSummaries[ball.over];
              const summary = showOverSummary ? overSummaries[ball.over] : null;

              return (
                <div key={ball.seq}>
                  {summary && (
                    <div className="over-summary-bar px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-bold text-slate-100">
                            End of over {summary.over} &middot; {summary.runs} runs
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {summary.batters}
                          </p>
                        </div>
                        <div className="tabular-nums text-right">
                          <p className="text-sm font-bold text-white">
                            {summary.scoreAfter}
                          </p>
                          <p className="text-[10px] text-slate-400">
                            CRR {summary.crr}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1">
                          {summary.balls.map((b, i) => (
                            <BallBadge key={i} label={b} kind={inferBallKind(b)} size="sm" />
                          ))}
                        </div>
                        <span className="text-[11px] font-medium text-slate-300">
                          {summary.bowler}
                        </span>
                      </div>
                    </div>
                  )}

                  <article className={`px-4 py-3 ${ball.isLatest ? 'bg-live-500/5' : ''}`}>
                    <div className="flex items-start gap-3">
                      <div className="flex w-10 shrink-0 flex-col items-center gap-1.5 pt-0.5">
                        <span className="tabular-nums text-xs font-semibold text-[#61746a] dark:text-slate-400">
                          {ball.overBall}
                        </span>
                        <BallBadge label={ball.badge} kind={ball.kind} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <p className="text-[13px] font-semibold text-ink">
                            {ball.headline}
                          </p>
                          <span className="tabular-nums text-[11px] text-[#61746a] dark:text-slate-500">
                            {ball.scoreAfter}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-[#3f5248] dark:text-slate-300">
                          {ball.text}
                        </p>
                        <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[#61746a] dark:text-slate-500">
                          <span className="tabular-nums">{ball.timestamp}</span>
                          {ball.aiTag && (
                            <span className="text-pitch-400">&middot; AI line</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                </div>
              );
            })
          ) : snapshotEntries.length > 0 ? (
            snapshotEntries.map((entry, idx) => (
              <article
                key={`${entry.score}-${entry.overs}-${idx}`}
                className={`px-4 py-3 ${idx === 0 ? 'bg-live-500/5' : ''}`}
              >
                <div className="flex items-start gap-3">
                  <div className="w-12 shrink-0 pt-0.5">
                    <span className="font-stat block text-xs font-bold text-live-500">
                      {entry.overs ? `${entry.overs} ov` : 'LIVE'}
                    </span>
                    {entry.recordedAt && (
                      <span className="font-stat block text-[10px] text-[#61746a] dark:text-[#7f9488]">
                        {formatTime(entry.recordedAt)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-stat text-[13px] font-bold text-ink">
                      {entry.score}
                      {teams?.batting?.code ? ` (${teams.batting.code})` : ''}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#3f5248] dark:text-slate-300">
                      {entry.statusText || 'Score snapshot updated.'}
                    </p>
                  </div>
                </div>
              </article>
            ))
          ) : (
            <p className="px-4 py-6 text-center text-xs text-[#61746a] dark:text-[#8b9494]">
              Commentary will appear here as live updates arrive.
            </p>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
