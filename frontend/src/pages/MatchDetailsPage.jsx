import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import {
  fetchMatchById,
  fetchMatchCommentary,
  fetchMatchScorecard,
} from '../services/api.js';
import { TeamEmblem } from '../components/MatchBadges.jsx';
import { ScorecardTabView } from '../components/ScorecardAndFielding.jsx';

export default function MatchDetailsPage() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [commentary, setCommentary] = useState([]);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [{ data: mData }, { data: scData }, { data: comData }] = await Promise.all([
          fetchMatchById(matchId),
          fetchMatchScorecard(matchId).catch(() => ({ data: null })),
          fetchMatchCommentary(matchId).catch(() => ({ data: null })),
        ]);
        if (!active) return;
        setMatch(mData?.match || null);
        if (scData) {
          setScorecard({
            batting: (scData.batting || []).map((b) => ({
              name: b.name,
              status: b.isOut ? b.dismissal || 'out' : 'not out',
              r: b.runs,
              b: b.balls,
              f: b.fours,
              s: b.sixes,
              sr: b.sr,
              notOut: !b.isOut,
            })),
            bowling: (scData.bowling || []).map((bw) => ({
              name: bw.name,
              o: bw.overs,
              m: bw.maidens,
              r: bw.runs,
              w: bw.wickets,
              econ: Number(bw.econ || 0).toFixed(2),
            })),
            extras: `Extras: ${scData.extras || 0} (w ${scData.wides || 0}, nb ${scData.noBalls || 0})`,
          });
        }
        setCommentary(Array.isArray(comData?.commentary) ? comData.commentary : []);
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Could not load match details.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [matchId]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-44 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
        <div className="h-64 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="rounded-xl border border-navy-750 bg-navy-900 p-6 text-center">
        <p className="text-sm font-semibold text-white">
          {error || 'Match not found'}
        </p>
        <Link
          to="/matches"
          className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-live-500 px-4 py-2 text-xs font-semibold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Matches
        </Link>
      </div>
    );
  }

  const startStr = match.startTime
    ? new Date(match.startTime).toLocaleString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'TBA';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Link
          to="/matches"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Matches
        </Link>
        {match.matchId === 'demo' && (
          <Link to="/" className="text-xs font-semibold text-live-400 hover:underline">
            Open Live Match Centre →
          </Link>
        )}
      </div>

      {/* Match Header Card */}
      <section className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 px-4 py-2.5 text-xs">
          <span className="font-semibold text-slate-200">
            {match.title || match.series}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-navy-750 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
              {match.format}
            </span>
            {match.isDemo && (
              <span className="rounded bg-amber-glow/15 px-1.5 py-0.5 text-[10px] font-bold text-amber-glow">
                DEMO
              </span>
            )}
            <span className="rounded bg-navy-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-200">
              {match.status}
            </span>
          </div>
        </div>

        <div className="px-4 py-5 sm:px-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="flex items-center gap-3">
              <TeamEmblem code={match.battingTeam?.code || 'T1'} size="lg" />
              <div>
                <p className="text-xs font-bold text-slate-300">
                  {match.battingTeam?.name}
                </p>
                <p className="tabular-nums font-display text-2xl font-extrabold text-white">
                  {match.status === 'upcoming' ? '—' : `${match.runs}/${match.wickets}`}
                </p>
                {match.status !== 'upcoming' && (
                  <p className="tabular-nums text-xs text-slate-400">
                    {match.overs} overs
                  </p>
                )}
              </div>
            </div>

            <span className="text-xs font-semibold text-slate-500">vs</span>

            <div className="flex items-center justify-end gap-3 text-right">
              <div>
                <p className="text-xs font-bold text-slate-300">
                  {match.bowlingTeam?.name}
                </p>
                <p className="tabular-nums font-display text-2xl font-extrabold text-slate-200">
                  {match.firstInningsSummary?.runs || match.firstInningsSummary?.wickets
                    ? `${match.firstInningsSummary.runs}/${match.firstInningsSummary.wickets}`
                    : '—'}
                </p>
                {match.firstInningsSummary?.overs &&
                  match.firstInningsSummary.overs !== '0.0' && (
                    <p className="tabular-nums text-xs text-slate-400">
                      {match.firstInningsSummary.overs} overs
                    </p>
                  )}
              </div>
              <TeamEmblem code={match.bowlingTeam?.code || 'T2'} size="lg" />
            </div>
          </div>

          {(match.statusText || match.lastResult) && (
            <p className="mt-4 rounded-lg bg-navy-850 px-3 py-2 text-center text-xs font-semibold text-amber-glow">
              {match.statusText || match.lastResult}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-navy-800 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" />
              {match.venue}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5" />
              {startStr}
            </span>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-navy-800">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'scorecard', label: 'Scorecard' },
          { id: 'commentary', label: 'Commentary' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${
              tab === t.id
                ? 'border-live-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="rounded-xl border border-navy-750 bg-navy-900 p-4 text-xs text-slate-300 sm:text-sm">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Tournament</dt>
              <dd className="font-semibold text-white">{match.tournament}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Format</dt>
              <dd className="font-semibold text-white">{match.format}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Venue</dt>
              <dd className="font-semibold text-white">{match.venue}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Schedule</dt>
              <dd className="font-semibold text-white">{startStr}</dd>
            </div>
          </dl>
        </div>
      )}

      {tab === 'scorecard' &&
        (scorecard && (scorecard.batting.length > 0 || scorecard.bowling.length > 0) ? (
          <ScorecardTabView scorecard={scorecard} />
        ) : (
          <div className="rounded-xl border border-navy-750 bg-navy-900 p-6 text-center text-xs text-slate-400">
            No scorecard data available for this match yet.
          </div>
        ))}

      {tab === 'commentary' &&
        (commentary.length > 0 ? (
          <div className="divide-y divide-navy-800 rounded-xl border border-navy-750 bg-navy-900">
            {commentary.map((b) => (
              <div key={b.seq} className="px-4 py-3 text-xs">
                <p className="font-semibold text-white">
                  {b.overBall} · {b.bowler} to {b.batter} ({b.outcome})
                </p>
                {b.commentary && <p className="mt-1 text-slate-300">{b.commentary}</p>}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-navy-750 bg-navy-900 p-6 text-center text-xs text-slate-400">
            No ball-by-ball commentary stored for this match yet.
          </div>
        ))}
    </div>
  );
}
