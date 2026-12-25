import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Loader2, Lock, XCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { submitPrediction } from '../services/api.js';

const BALL_CHOICES = [
  { id: '0', label: '0', sub: 'Dot' },
  { id: '1', label: '1', sub: 'Run' },
  { id: '2', label: '2', sub: 'Runs' },
  { id: '4', label: '4', sub: 'Four' },
  { id: '6', label: '6', sub: 'Six' },
  { id: 'W', label: 'W', sub: 'Out' },
  { id: 'EX', label: 'EX', sub: 'Extra' },
];

export default function PredictionCard({
  matchId = 'demo',
  liveMatch = null,
  summary = null,
  myPredictions = [],
  totalPoints = 0,
  lastBallResult = null,
  onSubmitted,
}) {
  const { isAuthenticated } = useAuth();
  const [submitting, setSubmitting] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const matchCycle = liveMatch?.matchCycle || 1;
  const isDemoMatch = Boolean(liveMatch?.isDemo);
  const nextSeq = isDemoMatch && liveMatch ? (liveMatch.lastSeq || 0) + 1 : null;
  const batTeam = liveMatch?.battingTeam || { code: 'T1', name: 'Team 1' };
  const bowlTeam = liveMatch?.bowlingTeam || { code: 'T2', name: 'Team 2' };
  const batCode = String(batTeam.code || '').trim().toUpperCase();
  const bowlCode = String(bowlTeam.code || '').trim().toUpperCase();
  const hasPlaceholderTeams =
    !batCode || !bowlCode || batCode === 'TBC' || bowlCode === 'TBC' || batCode === bowlCode;
  const isOpenForWinnerPick = Boolean(
    liveMatch &&
      (liveMatch.status === 'live' || liveMatch.status === 'upcoming') &&
      !hasPlaceholderTeams
  );
  const teamOptions = hasPlaceholderTeams
    ? []
    : [
        { code: batCode, name: batTeam.name || batCode },
        { code: bowlCode, name: bowlTeam.name || bowlCode },
      ].sort((a, b) => a.code.localeCompare(b.code));

  const winnerPick = myPredictions.find(
    (p) =>
      p.predictionType === 'match_winner' &&
      p.matchId === matchId &&
      p.matchCycle === matchCycle &&
      !p.isSettled
  );

  const activeBallPick = nextSeq
    ? myPredictions.find(
        (p) =>
          p.predictionType === 'next_ball' &&
          p.matchId === matchId &&
          p.matchCycle === matchCycle &&
          p.targetSeq === nextSeq
      )
    : null;

  const winnerPcts = summary?.matchWinner?.pcts || {};
  const winnerTotal = summary?.matchWinner?.total || 0;

  const handlePick = async (predictionType, predictedValue) => {
    if (submitting) return;
    setError('');
    setNotice('');

    if (!isAuthenticated) {
      setError('Sign in to submit picks and track points.');
      return;
    }

    if (predictionType === 'match_winner') {
      if (!liveMatch || liveMatch.status === 'completed') {
        setError('This match has finished — winner picks are closed.');
        return;
      }
      if (hasPlaceholderTeams) {
        setError('Teams are not confirmed yet for this fixture.');
        return;
      }
    } else if (!liveMatch || liveMatch.status !== 'live') {
      setError('Next-ball picks are only open during live matches.');
      return;
    }

    setSubmitting(predictionType);
    try {
      const resp = await submitPrediction({
        matchId,
        predictionType,
        predictedValue,
      });
      setNotice(resp.data?.message || 'Pick recorded.');
      if (onSubmitted) {
        onSubmitted(resp.data?.prediction, resp.data?.summary);
      }
    } catch (err) {
      setError(err.message || 'Could not submit prediction.');
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <section aria-label="Match winner predictions" className="space-y-3">
      <div className="flex items-center justify-between border-b border-navy-800 pb-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-ink">
          Winner Pick
        </h2>
        <span className="font-stat rounded-full bg-amber-glow/12 px-2.5 py-0.5 text-[10px] font-bold text-amber-glow">
          {isAuthenticated ? `${totalPoints} pts` : '+25 pts'}
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#61746a] dark:text-[#9cb2a4]">Who takes this match?</p>
          {hasPlaceholderTeams ? (
            <p className="mt-2.5 rounded-xl border border-dashed border-navy-700 bg-navy-850/40 px-3 py-4 text-center text-xs text-[#61746a] dark:text-[#8ba094]">
              Teams are not confirmed yet for this fixture — pick another match above.
            </p>
          ) : (
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {teamOptions.map((team, idx) => {
                const isPicked = winnerPick?.predictedValue === team.code;
                const pct = winnerTotal > 0 ? winnerPcts[team.code] || 0 : 0;
                const disabled =
                  Boolean(winnerPick) ||
                  submitting === 'match_winner' ||
                  !isOpenForWinnerPick;

                return (
                  <button
                    key={`${team.code}-${idx}`}
                    type="button"
                    disabled={disabled}
                    onClick={() => handlePick('match_winner', team.code)}
                    className={`kb-btn-press relative overflow-hidden rounded-xl border px-3 py-2.5 text-left transition-all disabled:cursor-not-allowed ${
                      isPicked
                        ? 'kb-keep-white border-live-500 bg-live-500 text-white shadow-sm'
                        : 'border-navy-750 bg-navy-850/70 text-ink hover:border-live-500/70 disabled:opacity-65'
                    }`}
                  >
                    {winnerTotal > 0 && !isPicked && (
                      <span
                        className="pointer-events-none absolute inset-y-0 left-0 bg-live-500/10 transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <span className="relative z-10 font-display block text-base font-extrabold leading-tight tracking-wide">
                      {team.code}
                    </span>
                    <span
                      className={`relative z-10 block truncate text-[10px] ${
                        isPicked ? 'text-white/85' : 'text-[#61746a] dark:text-[#8ba094]'
                      }`}
                    >
                      {team.name}
                    </span>
                    <span
                      className={`relative z-10 font-stat mt-1 block text-[10px] font-semibold uppercase tracking-wider ${
                        isPicked ? 'text-white/90' : 'text-live-500 dark:text-live-400'
                      }`}
                    >
                      {winnerTotal > 0
                        ? `${pct}% backed`
                        : isOpenForWinnerPick
                          ? 'Tap to pick'
                          : 'Closed'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {!hasPlaceholderTeams && liveMatch?.status === 'completed' && !winnerPick && (
            <p className="mt-2 text-[11px] text-[#61746a] dark:text-[#8ba094]">
              Match finished — winner picks are closed for this fixture.
            </p>
          )}

          {winnerPick && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#61746a] dark:text-[#9cb2a4]">
              <Lock className="h-3 w-3 shrink-0 text-live-500" />
              Locked on <strong className="text-ink">{winnerPick.predictedValue}</strong>
            </p>
          )}
        </div>

        {isDemoMatch && (
          <div className="border-t border-navy-800 pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-xs font-medium text-[#edece6]">
                Next ball {nextSeq ? `(#${nextSeq})` : ''}
              </p>
              <span className="font-stat text-[10px] text-[#6b7475]">+10 pts</span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1 sm:grid-cols-7">
              {BALL_CHOICES.map((choice) => {
                const isPicked = activeBallPick?.predictedValue === choice.id;
                const disabled =
                  Boolean(activeBallPick) || submitting === 'next_ball' || !nextSeq;

                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => handlePick('next_ball', choice.id)}
                    className={`border px-1 py-1.5 text-center transition-colors disabled:cursor-not-allowed ${
                      isPicked
                        ? 'border-amber-glow bg-amber-glow text-[#0e1111]'
                        : 'border-navy-750 bg-navy-900 text-[#edece6] hover:border-navy-600 disabled:opacity-55'
                    }`}
                  >
                    <span className="font-stat block text-xs font-semibold leading-none">
                      {choice.label}
                    </span>
                    <span
                      className={`mt-1 block text-[9px] leading-none ${
                        isPicked ? 'text-[#0e1111]/75' : 'text-[#6b7475]'
                      }`}
                    >
                      {choice.sub}
                    </span>
                  </button>
                );
              })}
            </div>

            {lastBallResult && (
              <div
                className={`mt-2 flex items-center gap-2 border-l-2 px-2.5 py-1.5 text-[11px] ${
                  lastBallResult.isCorrect
                    ? 'border-live-500 bg-navy-900 text-live-400'
                    : 'border-wicket-500 bg-navy-900 text-wicket-400'
                }`}
              >
                {lastBallResult.isCorrect ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 shrink-0" />
                )}
                <span className="font-stat">
                  #{lastBallResult.targetSeq} was {lastBallResult.actualValue}
                  {lastBallResult.isCorrect ? ` (+${lastBallResult.points})` : ''}
                </span>
              </div>
            )}
          </div>
        )}

        {submitting && (
          <p className="flex items-center gap-1.5 text-[11px] text-[#8b9494]">
            <Loader2 className="h-3 w-3 animate-spin" />
            Recording pick…
          </p>
        )}

        {notice && !error && (
          <p className="border-l-2 border-live-500 bg-navy-900 px-2.5 py-1.5 text-[11px] text-live-400">
            {notice}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="border-l-2 border-wicket-500 bg-navy-900 px-2.5 py-1.5 text-[11px] text-wicket-400"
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
      </div>
    </section>
  );
}
