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
  const nextSeq = liveMatch ? (liveMatch.lastSeq || 0) + 1 : null;
  const teamA = liveMatch?.battingTeam?.code || 'IND';
  const teamB = liveMatch?.bowlingTeam?.code || 'AUS';
  const teams = [teamA, teamB].sort();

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
      setError('Log in to lock in predictions and earn points.');
      return;
    }

    if (!liveMatch || liveMatch.status !== 'live') {
      setError('Waiting for live match data.');
      return;
    }

    setSubmitting(predictionType);
    try {
      const resp = await submitPrediction({
        matchId,
        predictionType,
        predictedValue,
      });
      setNotice(resp.data?.message || 'Prediction locked in.');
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
    <section
      aria-label="Match winner and next ball predictions"
      className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900"
    >
      <div className="flex items-center justify-between border-b border-navy-800 border-t-2 border-t-amber-glow px-4 py-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
          Predictions
        </h2>
        <span className="tabular-nums text-[11px] font-semibold text-amber-glow">
          {isAuthenticated ? `${totalPoints} pts` : `Match #${matchCycle}`}
        </span>
      </div>

      <div className="space-y-4 p-4">
        {/* 1. Match Winner */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-white">Who wins this match?</h3>
            <span className="tabular-nums text-[11px] text-slate-400">+25 pts</span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2">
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
                  className={`rounded-lg border px-3 py-2.5 text-center transition-colors disabled:cursor-not-allowed ${
                    isPicked
                      ? 'border-amber-glow bg-amber-glow text-navy-950'
                      : 'border-navy-700 bg-navy-850 text-white hover:border-navy-600 hover:bg-navy-800 disabled:opacity-60'
                  }`}
                >
                  <span className="block text-sm font-bold">{code}</span>
                  <span
                    className={`tabular-nums mt-0.5 block text-[11px] ${
                      isPicked ? 'text-navy-950/75' : 'text-slate-400'
                    }`}
                  >
                    {winnerTotal > 0 ? `${pct}% picked` : 'Select'}
                  </span>
                </button>
              );
            })}
          </div>

          {winnerPick && (
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-300">
              <Lock className="h-3 w-3 shrink-0 text-amber-glow" />
              Locked: <strong className="text-white">{winnerPick.predictedValue}</strong> to win Match #{matchCycle}
            </p>
          )}
        </div>

        <div className="h-px bg-navy-800" />

        {/* 2. Next Ball Outcome */}
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-sm font-bold text-white">
              Next ball {nextSeq ? `(#${nextSeq})` : ''}
            </h3>
            <span className="tabular-nums text-[11px] text-slate-400">+10 pts</span>
          </div>

          <div className="mt-2.5 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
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
                  className={`rounded-lg border px-1 py-2 text-center transition-colors disabled:cursor-not-allowed ${
                    isPicked
                      ? 'border-amber-glow bg-amber-glow text-navy-950'
                      : 'border-navy-700 bg-navy-850 text-white hover:border-navy-600 hover:bg-navy-800 disabled:opacity-55'
                  }`}
                >
                  <span className="tabular-nums block text-xs font-bold leading-none">
                    {choice.label}
                  </span>
                  <span
                    className={`mt-1 block text-[9px] leading-none ${
                      isPicked ? 'text-navy-950/75' : 'text-slate-400'
                    }`}
                  >
                    {choice.sub}
                  </span>
                </button>
              );
            })}
          </div>

          {activeBallPick && (
            <p className="mt-2 text-[11px] text-slate-300">
              Locked <strong className="text-white">{activeBallPick.predictedValue}</strong> for ball #{activeBallPick.targetSeq}
            </p>
          )}

          {lastBallResult && (
            <div
              className={`mt-2.5 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                lastBallResult.isCorrect
                  ? 'border-live-500/40 bg-live-500/10 text-live-400'
                  : 'border-wicket-500/35 bg-wicket-500/10 text-wicket-400'
              }`}
            >
              {lastBallResult.isCorrect ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" />
              )}
              <span className="tabular-nums">
                Ball #{lastBallResult.targetSeq} was <strong>{lastBallResult.actualValue}</strong>
                {lastBallResult.isCorrect
                  ? ` — won +${lastBallResult.points} pts`
                  : ` — missed (${lastBallResult.predictedValue})`}
              </span>
            </div>
          )}
        </div>

        {submitting && (
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Submitting…
          </p>
        )}

        {notice && !error && (
          <p className="rounded-lg bg-navy-850 px-3 py-2 text-xs text-live-400">
            {notice}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-wicket-500/35 bg-wicket-500/10 px-3 py-2 text-xs text-rose-200"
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
      </div>
    </section>
  );
}
