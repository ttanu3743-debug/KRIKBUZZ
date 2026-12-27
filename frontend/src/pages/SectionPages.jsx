import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, MessageSquare, Radio, Sparkles, Trophy, Zap } from 'lucide-react';
import PredictionCard from '../components/PredictionCard.jsx';
import LeaderboardPanel from '../components/LeaderboardPanel.jsx';
import CricketTriviaCard from '../components/CricketTriviaCard.jsx';
import { BallBadge, inferBallKind, TeamLogo } from '../components/MatchBadges.jsx';
import { PlayerAvatar } from '../components/SquadsTabView.jsx';
import { AskMatchPanel, FanChatPanel } from '../components/FanChatAndAI.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { createMatchSocket } from '../services/socket.js';
import {
  fetchLeaderboard,
  fetchMatchById,
  fetchMatchCommentary,
  fetchMatches,
  fetchMyPredictions,
  fetchPredictionSummary,
} from '../services/api.js';

// Module-level stale-while-revalidate caches for instant tab switching
let cachedSectionMatches = [];
let cachedSectionSelectedId = '';
const cachedSummaryByMatch = new Map();
const cachedLeaderboardByMatch = new Map();
const cachedCommentaryByMatch = new Map();
const cachedMyPredsByKey = new Map();

const isNamedMatch = (m) => {
  const a = String(m?.battingTeam?.name || m?.battingTeam?.code || '').trim().toLowerCase();
  const b = String(m?.bowlingTeam?.name || m?.bowlingTeam?.code || '').trim().toLowerCase();
  if (!a || !b) return false;
  if (a === 'tbc' || b === 'tbc' || a === 'team a' || b === 'team b') return false;
  return a !== b;
};

const sortSectionMatches = (list) => {
  const now = Date.now();
  const catRank = (c) => (c === 'india_intl' ? 0 : c === 'international' ? 1 : 2);
  return [...list]
    .filter(isNamedMatch)
    .sort((a, b) => {
      if (a.status === 'live' && b.status !== 'live') return -1;
      if (b.status === 'live' && a.status !== 'live') return 1;
      if (a.status === 'upcoming' && b.status !== 'upcoming') return -1;
      if (b.status === 'upcoming' && a.status !== 'upcoming') return 1;
      if (a.status === 'upcoming' && b.status === 'upcoming') {
        const ta = a.startTime ? new Date(a.startTime).getTime() : Infinity;
        const tb = b.startTime ? new Date(b.startTime).getTime() : Infinity;
        const aFuture = ta >= now - 15 * 60_000;
        const bFuture = tb >= now - 15 * 60_000;
        if (aFuture !== bFuture) return aFuture ? -1 : 1;
        if (aFuture && bFuture && ta !== tb) return ta - tb;
        return catRank(a.category) - catRank(b.category);
      }
      return 0;
    });
};

function useActiveRealMatch() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlMatchId = searchParams.get('match') || '';
  const [matches, setMatches] = useState(() => sortSectionMatches(cachedSectionMatches));
  const [loading, setLoading] = useState(() => cachedSectionMatches.length === 0);
  const [selectedId, setSelectedId] = useState(
    () => urlMatchId || cachedSectionSelectedId
  );

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (cachedSectionMatches.length === 0) setLoading(true);
      try {
        // Always fetch the live DEMO match (IND vs AUS) too so every feature can be tested
        // on Predict, Ranks, Fan Chat & Ask AI even alongside real live matches.
        const [{ data: liveResp }, { data: upcomingResp }, demoResp] = await Promise.all([
          fetchMatches({ status: 'live', limit: 25 }),
          fetchMatches({ status: 'upcoming', limit: 60 }),
          fetchMatchById('demo').catch(() => ({ data: null })),
        ]);
        if (!active) return;
        const liveList = Array.isArray(liveResp?.matches) ? liveResp.matches : [];
        const upcomingList = Array.isArray(upcomingResp?.matches) ? upcomingResp.matches : [];
        const demoMatch = demoResp?.data?.match
          ? { ...demoResp.data.match, isDemo: true, status: 'live' }
          : null;
        const merged = new Map();
        if (demoMatch) merged.set(demoMatch.matchId, demoMatch);
        for (const m of [...liveList, ...upcomingList]) {
          if (m?.matchId) merged.set(m.matchId, m);
        }
        const sorted = sortSectionMatches([...merged.values()]);
        cachedSectionMatches = sorted;
        setMatches(sorted);
        setSelectedId((prev) => {
          const next =
            urlMatchId && sorted.some((m) => m.matchId === urlMatchId)
              ? urlMatchId
              : prev && sorted.some((m) => m.matchId === prev)
                ? prev
                : sorted[0]?.matchId || '';
          cachedSectionSelectedId = next;
          return next;
        });
      } catch {
        // Leave existing cached matches visible
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [urlMatchId]);

  const activeMatch = useMemo(
    () => matches.find((m) => m.matchId === selectedId) || matches[0] || null,
    [matches, selectedId]
  );

  const selectMatch = (id) => {
    cachedSectionSelectedId = id;
    setSelectedId(id);
    setSearchParams({ match: id });
  };

  return { matches, activeMatch, selectedId: activeMatch?.matchId || '', selectMatch, loading };
}

function StandalonePageShell({ icon: Icon, kicker, title, subtitle, matches, selectedId, onSelect, children }) {
  return (
    <div className="mx-auto w-full max-w-3xl min-w-0 space-y-5">
      <div className="flex flex-col gap-3 border-b border-navy-750 pb-4 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8b9494] hover:text-[#edece6]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Live Match Centre
          </Link>
          <div className="flex items-center gap-2">
            {Icon && <Icon className="h-5 w-5 shrink-0 text-live-400" />}
            <h1 className="truncate font-display text-2xl font-extrabold uppercase tracking-tight text-[#f4f3ee] sm:text-4xl">
              {title}
            </h1>
          </div>
          {subtitle && (
            <p className="mt-1 text-xs text-[#8b9494]">{subtitle}</p>
          )}
          {kicker && (
            <p className="font-stat mt-1 text-[10px] uppercase tracking-wider text-live-400">
              {kicker}
            </p>
          )}
        </div>

        {matches.length > 0 && (
          <select
            aria-label="Choose match"
            value={selectedId}
            onChange={(e) => onSelect(e.target.value)}
            className="w-full min-w-0 rounded-xl border border-navy-750 bg-navy-900 px-3 py-2 text-xs text-ink outline-none focus:border-live-500 sm:w-auto sm:max-w-[280px]"
          >
            {matches.map((m) => (
              <option key={m.matchId} value={m.matchId}>
                [{m.isDemo ? 'DEMO LIVE' : m.status.toUpperCase()}] {m.battingTeam?.name} vs {m.bowlingTeam?.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {children}
    </div>
  );
}

export function PredictionsPage() {
  const { isAuthenticated, user } = useAuth();
  const { matches, activeMatch, selectedId, selectMatch, loading } = useActiveRealMatch();
  const predKey = `${user?.id || 'anon'}:${selectedId}`;
  const [summary, setSummary] = useState(() => cachedSummaryByMatch.get(selectedId) || null);
  const [myPredictions, setMyPredictions] = useState(
    () => cachedMyPredsByKey.get(predKey)?.predictions || []
  );
  const [totalPoints, setTotalPoints] = useState(
    () => cachedMyPredsByKey.get(predKey)?.totalPoints || 0
  );

  useEffect(() => {
    if (!selectedId) return;
    const cached = cachedSummaryByMatch.get(selectedId);
    if (cached) setSummary(cached);
    let active = true;
    fetchPredictionSummary(selectedId)
      .then(({ data }) => {
        if (!active) return;
        const next = data?.summary || null;
        cachedSummaryByMatch.set(selectedId, next);
        setSummary(next);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [selectedId]);

  useEffect(() => {
    if (!isAuthenticated || !selectedId) {
      setMyPredictions([]);
      setTotalPoints(0);
      return;
    }
    const cached = cachedMyPredsByKey.get(predKey);
    if (cached) {
      setMyPredictions(cached.predictions);
      setTotalPoints(cached.totalPoints);
    }
    let active = true;
    fetchMyPredictions(selectedId)
      .then(({ data }) => {
        if (!active) return;
        const preds = Array.isArray(data?.predictions) ? data.predictions : [];
        const pts = typeof data?.totalPoints === 'number' ? data.totalPoints : 0;
        cachedMyPredsByKey.set(predKey, { predictions: preds, totalPoints: pts });
        setMyPredictions(preds);
        setTotalPoints(pts);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated, selectedId, predKey]);

  const handleSubmitted = (created, nextSummary) => {
    if (created) {
      setMyPredictions((prev) => {
        const updated = [created, ...prev.filter((p) => p.id !== created.id)];
        cachedMyPredsByKey.set(predKey, { predictions: updated, totalPoints });
        return updated;
      });
    }
    if (nextSummary) {
      cachedSummaryByMatch.set(selectedId, nextSummary);
      setSummary(nextSummary);
    }
  };

  return (
    <StandalonePageShell
      icon={Zap}
      title="Predictions"
      subtitle="Pick the winner on any live or upcoming match and earn +25 points."
      matches={matches}
      selectedId={selectedId}
      onSelect={selectMatch}
    >
      {loading && !activeMatch ? (
        <div className="h-48 animate-pulse border border-navy-800 bg-navy-900" />
      ) : (
        <div className="space-y-5">
          <div className="rounded-2xl border border-navy-750 bg-navy-900 p-5 shadow-sm sm:p-6">
            <PredictionCard
              matchId={selectedId}
              liveMatch={activeMatch}
              summary={summary}
              myPredictions={myPredictions}
              totalPoints={totalPoints}
              onSubmitted={handleSubmitted}
            />
          </div>
          <CricketTriviaCard />
        </div>
      )}
    </StandalonePageShell>
  );
}

export function LeaderboardPage() {
  const { matches, activeMatch, selectedId, selectMatch, loading } = useActiveRealMatch();
  const [entries, setEntries] = useState(
    () => cachedLeaderboardByMatch.get(selectedId) || []
  );
  const [matchDetail, setMatchDetail] = useState(null);
  const [commentary, setCommentary] = useState(
    () => cachedCommentaryByMatch.get(selectedId) || []
  );

  useEffect(() => {
    if (!selectedId) return;
    const cachedLb = cachedLeaderboardByMatch.get(selectedId);
    const cachedCom = cachedCommentaryByMatch.get(selectedId);
    if (cachedLb) setEntries(cachedLb);
    if (cachedCom) setCommentary(cachedCom);
    setMatchDetail(null);
    let active = true;
    // Fetch fast MongoDB-only endpoints first in parallel so UI updates right away
    Promise.all([
      fetchLeaderboard(selectedId).catch(() => ({ data: null })),
      fetchMatchCommentary(selectedId).catch(() => ({ data: null })),
      fetchMatchById(selectedId).catch(() => ({ data: null })),
    ]).then(([lbResp, cResp, mResp]) => {
      if (!active) return;
      const nextLb = Array.isArray(lbResp?.data?.leaderboard) ? lbResp.data.leaderboard : [];
      const nextCom = Array.isArray(cResp?.data?.commentary) ? cResp.data.commentary : [];
      cachedLeaderboardByMatch.set(selectedId, nextLb);
      cachedCommentaryByMatch.set(selectedId, nextCom);
      setEntries(nextLb);
      setCommentary(nextCom);
      if (mResp?.data?.match) setMatchDetail(mResp.data.match);
    });
    return () => {
      active = false;
    };
  }, [selectedId]);

  // Keep scoreboard, ball-by-ball feed, and leaderboard live via Socket.IO
  useEffect(() => {
    if (!selectedId) return undefined;
    const socket = createMatchSocket(selectedId, 0);

    const handleMatchUpdate = (payload) => {
      const updated = payload?.match || payload;
      if (updated && updated.matchId === selectedId) {
        setMatchDetail((prev) => ({ ...(prev || {}), ...updated }));
      }
    };

    const handleBall = (payload) => {
      if (!payload || payload.type !== 'ball' || payload.matchId !== selectedId) return;
      if (payload.match) setMatchDetail((prev) => ({ ...(prev || {}), ...payload.match }));
      setCommentary((prev) => {
        if (prev.some((b) => b.seq === payload.seq)) return prev;
        return [payload, ...prev].slice(0, 40);
      });
    };

    const handleSettled = () => {
      fetchLeaderboard(selectedId)
        .then(({ data }) => {
          if (Array.isArray(data?.leaderboard)) setEntries(data.leaderboard);
        })
        .catch(() => {});
    };

    socket.on('match_update', handleMatchUpdate);
    socket.on('ball', handleBall);
    socket.on('prediction_settled', handleSettled);
    return () => {
      socket.off('match_update', handleMatchUpdate);
      socket.off('ball', handleBall);
      socket.off('prediction_settled', handleSettled);
      socket.disconnect();
    };
  }, [selectedId]);

  const currentMatch = matchDetail || activeMatch;
  const bat = currentMatch?.battingTeam || { code: 'T1', name: 'Team 1' };
  const bowl = currentMatch?.bowlingTeam || { code: 'T2', name: 'Team 2' };
  const inn2 = currentMatch?.firstInningsSummary;
  const activeBatters = Array.isArray(currentMatch?.activeBatters) ? currentMatch.activeBatters : [];
  const activeBowler = currentMatch?.activeBowler || null;
  const recentUpdates = Array.isArray(currentMatch?.recentUpdates)
    ? [...currentMatch.recentUpdates].reverse()
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {/* Header + Match Selector */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-navy-750 pb-4">
        <div>
          <Link
            to="/"
            className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#61746a] hover:text-live-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Live Match Centre
          </Link>
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-glow" />
            <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
              Live Ranks, Scoreboard &amp; Feed
            </h1>
          </div>
          <p className="mt-1 text-xs text-[#61746a] dark:text-[#8ba094]">
            Real-time leaderboard, live match scoreboard, and ball-by-ball updates in one hub.
          </p>
        </div>

        {matches.length > 0 && (
          <select
            aria-label="Choose match"
            value={selectedId}
            onChange={(e) => selectMatch(e.target.value)}
            className="max-w-full rounded-xl border border-navy-750 bg-navy-900 px-3 py-2 text-xs text-ink outline-none focus:border-live-500 sm:max-w-[300px]"
          >
            {matches.map((m) => (
              <option key={m.matchId} value={m.matchId}>
                [{m.isDemo ? 'DEMO LIVE' : m.status.toUpperCase()}] {m.battingTeam?.name} vs {m.bowlingTeam?.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {loading && !currentMatch ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-2xl border border-navy-750 bg-navy-900" />
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="h-72 animate-pulse rounded-2xl border border-navy-750 bg-navy-900 lg:col-span-5" />
            <div className="h-72 animate-pulse rounded-2xl border border-navy-750 bg-navy-900 lg:col-span-7" />
          </div>
        </div>
      ) : (
        <>
          {/* 1. Compact Live Scoreboard Card */}
          {currentMatch && (
            <section
              aria-label="Live scoreboard"
              className="kb-keep-white relative overflow-hidden rounded-2xl bg-[#0b2217] p-5 shadow-md sm:p-6"
            >
              <span className="kb-hero-border-sweep pointer-events-none absolute left-0 right-0 top-0 h-[2px]" />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold uppercase tracking-wider text-[#b5cbbc]">
                  {currentMatch.tournament || currentMatch.series} · {currentMatch.format}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    currentMatch.status === 'live'
                      ? 'kb-live-ring bg-[#c92a2a] text-white'
                      : currentMatch.status === 'completed'
                        ? 'bg-[#b37412] text-white'
                        : 'bg-[#1a5178] text-white'
                  }`}
                >
                  {currentMatch.status === 'live' && (
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
                  )}
                  {currentMatch.status}
                </span>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
                <div className="flex flex-wrap items-center gap-6 sm:gap-10">
                  <div className="flex items-center gap-3">
                    <TeamLogo team={bat} size="lg" className="!border-white/25 !bg-white/10" />
                    <div>
                      <p className="text-xs font-semibold text-[#c6dbd0]">{bat.name}</p>
                      <p className="font-score text-3xl font-extrabold text-white">
                        {currentMatch.status === 'upcoming' ? '—' : `${currentMatch.runs}/${currentMatch.wickets}`}
                        {currentMatch.status !== 'upcoming' && (
                          <span className="font-stat ml-2 text-xs font-normal text-[#a8c4b4]">
                            ({currentMatch.overs} ov)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <TeamLogo team={bowl} size="lg" className="!border-white/25 !bg-white/10" />
                    <div>
                      <p className="text-xs font-semibold text-[#c6dbd0]">{bowl.name}</p>
                      <p className="font-score text-3xl font-extrabold text-[#dfece5]">
                        {inn2 ? `${inn2.runs}/${inn2.wickets}` : '—'}
                        {inn2?.overs && (
                          <span className="font-stat ml-2 text-xs font-normal text-[#a8c4b4]">
                            ({inn2.overs} ov)
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-xs font-semibold text-[#7ae5a8]">
                    {currentMatch.statusText || `${bat.name} vs ${bowl.name}`}
                  </p>
                  {Number(currentMatch.runRate || 0) > 0 && (
                    <p className="font-stat mt-0.5 text-[11px] text-[#b5cbbc]">
                      CRR {Number(currentMatch.runRate).toFixed(2)}
                    </p>
                  )}
                </div>
              </div>

              {(activeBatters.length > 0 || activeBowler?.name) && (
                <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/15 pt-3 text-xs">
                  {activeBatters.map((b) => (
                    <span key={b.name} className="inline-flex items-center gap-2 text-white">
                      <PlayerAvatar name={b.name} size="sm" ringClass="border-[#7ae5a8]/70" />
                      <span>
                        <strong>{b.name}{b.onStrike ? '*' : ''}</strong>{' '}
                        <span className="font-stat text-[#b5cbbc]">{b.runs}({b.balls})</span>
                      </span>
                    </span>
                  ))}
                  {activeBowler?.name && (
                    <span className="inline-flex items-center gap-2 text-[#f5d07a]">
                      <PlayerAvatar name={activeBowler.name} size="sm" ringClass="border-[#f5d07a]/70" />
                      <span className="font-stat">
                        {activeBowler.name} {activeBowler.wickets}/{activeBowler.runs} ({activeBowler.overs})
                      </span>
                    </span>
                  )}
                </div>
              )}
            </section>
          )}

          {/* 2. Leaderboard + Live Ball-by-Ball Feed Side-by-Side */}
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="rounded-2xl border border-navy-750 bg-navy-900 p-5 shadow-sm lg:col-span-5">
              <LeaderboardPanel entries={entries} isLive={currentMatch?.status === 'live'} />
              <div className="mt-4 border-t border-navy-800 pt-3">
                <Link
                  to={`/predictions?match=${encodeURIComponent(selectedId)}`}
                  className="kb-btn-press inline-flex w-full items-center justify-center gap-2 rounded-xl bg-live-500 py-2.5 text-xs font-bold text-white hover:bg-live-600"
                >
                  <Zap className="h-3.5 w-3.5" />
                  Make a Winner Pick (+25 pts)
                </Link>
              </div>
            </div>

            <section
              aria-label="Live ball by ball feed"
              className="overflow-hidden rounded-2xl border border-navy-750 bg-navy-900 shadow-sm lg:col-span-7"
            >
              <div className="flex items-center justify-between border-b border-navy-800 px-5 py-3">
                <div className="flex items-center gap-2">
                  <Radio className="h-4 w-4 text-wicket-400" />
                  <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                    {commentary.length > 0 ? 'Ball-by-Ball Feed' : 'Live Score Feed'}
                  </h2>
                </div>
                <span className="font-stat text-[10px] uppercase tracking-wider text-live-500">
                  Real-time
                </span>
              </div>

              <div className="max-h-[460px] divide-y divide-navy-800 overflow-y-auto">
                {commentary.length > 0 ? (
                  commentary.map((b, idx) => (
                    <article
                      key={b.seq || idx}
                      className={`kb-stagger-item flex items-start gap-3 px-5 py-3 ${
                        idx === 0 ? 'bg-navy-850/70' : ''
                      }`}
                    >
                      <div className="flex w-10 shrink-0 flex-col items-center gap-1 pt-0.5">
                        <span className="font-stat text-[11px] font-semibold text-[#61746a]">
                          {b.overBall}
                        </span>
                        <BallBadge label={b.outcome} kind={inferBallKind(b.outcome)} size="sm" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2">
                          <p className="text-xs font-semibold text-ink">
                            {b.bowler} to {b.batter}
                          </p>
                          <span className="font-stat text-[11px] text-[#61746a]">
                            {b.scoreAfter}
                          </span>
                        </div>
                        {b.commentary && (
                          <p className="mt-1 text-xs leading-relaxed text-[#3f5248] dark:text-[#b7c9be]">
                            {b.commentary}
                          </p>
                        )}
                      </div>
                    </article>
                  ))
                ) : recentUpdates.length > 0 ? (
                  recentUpdates.map((u, idx) => (
                    <div
                      key={`${u.score}-${u.overs}-${idx}`}
                      className={`flex items-start justify-between gap-3 px-5 py-3 text-xs ${
                        idx === 0 ? 'bg-navy-850/60' : ''
                      }`}
                    >
                      <div>
                        <p className="font-stat font-bold text-ink">
                          {u.score}{' '}
                          <span className="font-normal text-[#61746a]">({u.overs} ov)</span>
                        </p>
                        {u.statusText && (
                          <p className="mt-0.5 text-[11px] text-[#3f5248] dark:text-[#b7c9be]">
                            {u.statusText}
                          </p>
                        )}
                      </div>
                      <span className="font-stat shrink-0 text-[10px] text-[#61746a]">
                        {u.recordedAt
                          ? new Date(u.recordedAt).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : ''}
                      </span>
                    </div>
                  ))
                ) : (
                  <div className="space-y-3 px-5 py-6 text-xs">
                    <div className="flex items-center justify-between rounded-xl border border-navy-800 bg-navy-850/60 px-4 py-3">
                      <span className="font-semibold text-ink">
                        {bat.name} {currentMatch?.status === 'upcoming' ? 'vs' : `${currentMatch?.runs}/${currentMatch?.wickets}`} {bowl.name}
                      </span>
                      <span className="font-stat text-[11px] text-live-500">
                        {currentMatch?.overs ? `${currentMatch.overs} ov` : currentMatch?.status}
                      </span>
                    </div>
                    <p className="text-center text-[11px] text-[#61746a] dark:text-[#8ba094]">
                      {currentMatch?.statusText || 'New ball-by-ball deliveries and score updates appear here automatically.'}
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export function ChatPage() {
  const { matches, activeMatch, selectedId, selectMatch, loading } = useActiveRealMatch();

  return (
    <StandalonePageShell
      icon={MessageSquare}
      title="Fan Chat"
      subtitle="Real-time AI-moderated discussion thread for the selected match."
      matches={matches}
      selectedId={selectedId}
      onSelect={selectMatch}
    >
      {loading && !activeMatch ? (
        <div className="h-80 animate-pulse rounded-2xl border border-navy-800 bg-navy-900" />
      ) : (
        <div className="flex min-h-[62vh] flex-col rounded-2xl border border-navy-750 bg-navy-900 p-5 shadow-sm sm:p-6">
          <FanChatPanel matchId={selectedId} initialMessages={[]} />
        </div>
      )}
    </StandalonePageShell>
  );
}

export function AskPage() {
  const { matches, activeMatch, selectedId, selectMatch, loading } = useActiveRealMatch();

  return (
    <StandalonePageShell
      icon={Sparkles}
      title="Ask the Match"
      subtitle="Ask questions grounded strictly in stored real match data."
      matches={matches}
      selectedId={selectedId}
      onSelect={selectMatch}
    >
      {loading && !activeMatch ? (
        <div className="h-64 animate-pulse rounded-2xl border border-navy-800 bg-navy-900" />
      ) : (
        <div className="rounded-2xl border border-navy-750 bg-navy-900 p-5 shadow-sm sm:p-6">
          <AskMatchPanel matchId={selectedId} liveMatch={activeMatch} fullPage />
        </div>
      )}
    </StandalonePageShell>
  );
}
