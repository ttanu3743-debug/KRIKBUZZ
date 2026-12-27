import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import {
  fetchMatchById,
  fetchMatchCommentary,
} from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';
import { TeamLogo } from '../components/MatchBadges.jsx';
import { ScorecardTabView } from '../components/ScorecardAndFielding.jsx';
import SquadsTabView from '../components/SquadsTabView.jsx';
import ChaseCalculator from '../components/ChaseCalculator.jsx';

export default function MatchDetailsPage() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [scorecard, setScorecard] = useState(null);
  const [commentary, setCommentary] = useState([]);
  const [tab, setTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const socket = createMatchSocket(matchId, 0);
    const handleMatchUpdate = (payload) => {
      const updated = payload?.match || payload;
      if (updated && updated.matchId === matchId) {
        setMatch((prev) => ({ ...(prev || {}), ...updated }));
      }
    };
    socket.on('match_update', handleMatchUpdate);
    return () => {
      socket.off('match_update', handleMatchUpdate);
      socket.disconnect();
    };
  }, [matchId]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const [{ data: mData }, { data: comData }] = await Promise.all([
          fetchMatchById(matchId),
          fetchMatchCommentary(matchId).catch(() => ({ data: null })),
        ]);
        if (!active) return;
        const m = mData?.match || null;
        setMatch(m);
        if (m) {
          setScorecard({
            batting: (m.allBatters || []).map((b) => ({
              name: b.name,
              status: b.isOut ? b.dismissal || 'out' : 'not out',
              r: b.runs,
              b: b.balls,
              f: b.fours,
              s: b.sixes,
              sr: b.sr,
              notOut: !b.isOut,
            })),
            bowling: (m.allBowlers || []).map((bw) => ({
              name: bw.name,
              o: bw.overs,
              m: bw.maidens,
              r: bw.runs,
              w: bw.wickets,
              econ: Number(bw.econ || 0).toFixed(2),
            })),
            extras: `Extras: ${m.extras || 0} (w ${m.wides || 0}, nb ${m.noBalls || 0})`,
            inningsSummaries: m.inningsSummaries || [],
            scorecardInnings: m.scorecardInnings || [],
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
        <div className="h-44 animate-pulse border border-navy-800 bg-navy-900" />
        <div className="h-64 animate-pulse border border-navy-800 bg-navy-900" />
      </div>
    );
  }

  if (error || !match) {
    return (
      <div className="border border-navy-750 bg-navy-900 p-6 text-center">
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
        {match.status === 'live' && (
          <Link
            to={`/?match=${encodeURIComponent(match.matchId)}`}
            className="text-xs font-semibold text-live-400 hover:underline"
          >
            Open Live Match Centre →
          </Link>
        )}
      </div>

      {/* Match Header Card */}
      <section className="border border-navy-750 bg-navy-900">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 px-4 py-2.5 text-xs">
          <span className="font-semibold text-slate-200">
            {match.title || match.series}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="rounded bg-navy-750 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
              {match.format}
            </span>
            <span className="rounded bg-navy-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-200">
              {match.status}
            </span>
          </div>
        </div>

        <div className="px-4 py-5 sm:px-6">
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
            <div className="flex items-center gap-3">
              <TeamLogo team={match.battingTeam} size="lg" className="!rounded-md" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#b5bcbc]">
                  {match.battingTeam?.name}
                </p>
                <p className="font-score text-3xl font-extrabold text-[#f4f3ee] sm:text-4xl">
                  {match.status === 'upcoming' ? '—' : `${match.runs}/${match.wickets}`}
                </p>
                {match.status !== 'upcoming' && (
                  <p className="font-stat text-xs text-[#8b9494]">
                    {match.overs} overs
                  </p>
                )}
              </div>
            </div>

            <span className="font-stat text-[10px] uppercase tracking-[0.2em] text-[#555f61]">vs</span>

            <div className="flex items-center justify-end gap-3 text-right">
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-[#b5bcbc]">
                  {match.bowlingTeam?.name}
                </p>
                <p className="font-score text-3xl font-extrabold text-[#c6cccc] sm:text-4xl">
                  {match.firstInningsSummary?.runs || match.firstInningsSummary?.wickets
                    ? `${match.firstInningsSummary.runs}/${match.firstInningsSummary.wickets}`
                    : '—'}
                </p>
                {match.firstInningsSummary?.overs &&
                  match.firstInningsSummary.overs !== '0.0' && (
                    <p className="font-stat text-xs text-[#8b9494]">
                      {match.firstInningsSummary.overs} overs
                    </p>
                  )}
              </div>
              <TeamLogo team={match.bowlingTeam} size="lg" className="!rounded-md" />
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
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-navy-800">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'squads', label: 'Players & Squads' },
          { id: 'scorecard', label: 'Scorecard' },
          { id: 'commentary', label: 'Commentary' },
          { id: 'simulator', label: 'Simulator' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 border-b-2 px-4 py-2.5 text-sm font-semibold ${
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
        <div className="border border-navy-750 bg-navy-900 p-5 text-xs text-[#b5bcbc] sm:text-sm">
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

      {tab === 'squads' && (
        <SquadsTabView
          liveMatch={match}
          loadingDetails={loading}
        />
      )}

      {tab === 'scorecard' && (
        <ScorecardTabView
          scorecard={scorecard || { inningsSummaries: match.inningsSummaries || [], scorecardInnings: match.scorecardInnings || [] }}
          squads={match.squads || []}
        />
      )}

      {tab === 'commentary' &&
        (commentary.length > 0 ? (
          <div className="divide-y divide-navy-800 border border-navy-750 bg-navy-900">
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
          <div className="border border-dashed border-navy-750 p-6 text-center text-xs text-[#6b7475]">
            No ball-by-ball commentary stored for this match yet.
          </div>
        ))}

      {tab === 'simulator' && (() => {
        const m = String(match?.statusText || '').match(/need\s+(\d+)\s+runs?\s+in\s+(\d+)\s+balls?/i);
        return (
          <ChaseCalculator
            initialRunsNeeded={m ? Number(m[1]) : 63}
            initialBallsLeft={m ? Number(m[2]) : 66}
            initialWicketsLeft={Math.max(1, 10 - Number(match?.wickets || 4))}
            matchLabel={`${match.battingTeam?.name || ''} vs ${match.bowlingTeam?.name || ''}`.trim()}
          />
        );
      })()}
    </div>
  );
}
