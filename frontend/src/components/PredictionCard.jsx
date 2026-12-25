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
  const teamA = liveMatch?.battingTeam?.code || 'T1';
  const teamB = liveMatch?.bowlingTeam?.code || 'T2';
  const teams = [teamA, teamB].filter(Boolean).sort();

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

    if (!liveMatch || liveMatch.status !== 'live') {
      setError('Winner picks are open during live matches only.');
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
      <div className="flex items-baseline justify-between border-b-2 border-amber-glow pb-1.5">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#edece6]">
          Winner Pick
        </h2>
        <span className="font-stat text-[11px] font-medium text-amber-glow">
          {isAuthenticated ? `${totalPoints} pts` : '+25 pts'}
        </span>
      </div>

      <div className="space-y-3">
        <div>
          <p className="text-xs text-[#9ca3a3]">Who takes this match?</p>
          <div className="mt-2 grid grid-cols-2 gap-px bg-navy-750 p-px">
            {teams.map((code) => {
              const isPicked = winnerPick?.predictedValue === code;
              const pct = winnerTotal > 0 ? winnerPcts[code] || 0 : 0;
              const disabled = Boolean(winnerPick) || submitting === 'match_winner';

              return (
                <button
                  key={code}
                  type="button"
                  disabled={disabled}
                  onClick={() => handlePick('match_winner', code)}
                  className={`px-3 py-2.5 text-left transition-colors disabled:cursor-not-allowed ${
                    isPicked
                      ? 'bg-amber-glow text-[#0e1111]'
                      : 'bg-navy-900 text-[#edece6] hover:bg-navy-850 disabled:opacity-65'
                  }`}
                >
                  <span className="font-display block text-lg font-bold leading-tight tracking-wide">
                    {code}
                  </span>
                  <span
                    className={`font-stat mt-0.5 block text-[10px] uppercase tracking-wider ${
                      isPicked ? 'text-[#0e1111]/75' : 'text-[#6b7475]'
                    }`}
                  >
                    {winnerTotal > 0 ? `${pct}% backed` : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>

          {winnerPick && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#b5bcbc]">
              <Lock className="h-3 w-3 shrink-0 text-amber-glow" />
              Locked on <strong className="text-[#edece6]">{winnerPick.predictedValue}</strong>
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
