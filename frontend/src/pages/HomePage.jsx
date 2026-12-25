import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Globe } from 'lucide-react';
import ScoreboardHero from '../components/ScoreboardHero.jsx';
import LiveTabView from '../components/LiveTabView.jsx';
import { FieldingTabView, ScorecardTabView } from '../components/ScorecardAndFielding.jsx';
import SquadsTabView from '../components/SquadsTabView.jsx';
import PredictionCard from '../components/PredictionCard.jsx';
import LeaderboardPanel from '../components/LeaderboardPanel.jsx';
import { AskMatchPanel, FanChatPanel } from '../components/FanChatAndAI.jsx';
import ChaseCalculator from '../components/ChaseCalculator.jsx';
import { inferBallKind, TeamLogo } from '../components/MatchBadges.jsx';
import {
  fetchLeaderboard,
  fetchMatchById,
  fetchMatchCommentary,
  fetchMatches,
  fetchMyPredictions,
  fetchPredictionSummary,
} from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';
import { useAuth } from '../context/AuthContext.jsx';

const TABS = [
  { id: 'live', label: 'Live' },
  { id: 'squads', label: 'Players' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'fielding', label: 'Fielding' },
];

const parseChaseEquation = (statusText = '', currentRuns = 0) => {
  const m = String(statusText).match(/need\s+(\d+)\s+runs?\s+in\s+(\d+)\s+balls?/i);
  if (!m) return { runsRequired: null, ballsRemaining: null, rrr: 0, target: null };
  const runsRequired = Number.parseInt(m[1], 10);
  const ballsRemaining = Number.parseInt(m[2], 10);
  const rrr =
    ballsRemaining > 0 ? Number(((runsRequired * 6) / ballsRemaining).toFixed(2)) : 0;
  return {
    runsRequired,
    ballsRemaining,
    rrr,
    target: Number(currentRuns || 0) + runsRequired,
  };
};

const buildRealViewModel = (realMatch, storedBalls = []) => {
  const batTeam = realMatch.battingTeam || { code: 'T1', name: 'Team 1' };
  const bowlTeam = realMatch.bowlingTeam || { code: 'T2', name: 'Team 2' };
  const firstInn = realMatch.firstInningsSummary;
  const hasSecondScore =
    firstInn &&
    (firstInn.runs > 0 ||
      firstInn.wickets > 0 ||
      (firstInn.overs && firstInn.overs !== '0.0'));

  const chase = parseChaseEquation(realMatch.statusText, realMatch.runs);
  const crr = Number(realMatch.runRate || 0);
  const rrr = Number(realMatch.requiredRunRate || 0) || chase.rrr;
  const target = realMatch.target || chase.target;
  const wicketsInHand = Math.max(0, 10 - Number(realMatch.wickets || 0));

  // Estimated match momentum (clearly labelled in ScoreboardHero)
  let batPct = 50;
  if (realMatch.status === 'completed' && realMatch.winnerTeam) {
    const winLower = realMatch.winnerTeam.toLowerCase();
    const batMatch =
      winLower.includes(String(batTeam.name || '').toLowerCase()) ||
      winLower === String(batTeam.code || '').toLowerCase();
    batPct = batMatch ? 100 : 0;
  } else if (rrr > 0 && crr > 0) {
    batPct = Math.round(
      Math.min(94, Math.max(6, 50 + (crr - rrr) * 6 + (wicketsInHand - 5) * 3))
    );
  } else if (crr > 0) {
    batPct = Math.round(
      Math.min(82, Math.max(18, 50 + (crr - 6.5) * 4 - (10 - wicketsInHand) * 2))
    );
  }

  const commentary = storedBalls.map((b, idx) => ({
    seq: b.seq,
    overBall: b.overBall,
    over: b.over,
    badge: b.outcome,
    kind: inferBallKind(b.outcome),
    isLatest: idx === 0,
    timestamp: b.createdAt
      ? new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '',
    scoreAfter: b.scoreAfter,
    headline: `${b.bowler} to ${b.batter} (${b.outcome})`,
    text: b.commentary || '',
    aiTag: b.commentaryProvider === 'gemini',
  }));

  const matchView = {
    id: realMatch.matchId,
    hasBallStream: storedBalls.length > 0,
    format: realMatch.format || '',
    series: realMatch.tournament || realMatch.series || realMatch.title || 'Live Cricket',
    venue: realMatch.venue || 'Venue TBC',
    statusLabel:
      realMatch.status === 'live'
        ? 'LIVE'
        : realMatch.status === 'completed'
          ? 'FINISHED'
          : 'UPCOMING',
    chaseText:
      realMatch.statusText ||
      realMatch.lastResult ||
      `${batTeam.name} vs ${bowlTeam.name}`,
    winnerTeam: realMatch.winnerTeam || '',
    winMargin: realMatch.winMargin || '',
    target,
    crr,
    rrr,
    partnership: realMatch.partnership || null,
    lastEvent: null,
    winProbability: {
      battingTeam: batTeam.code,
      bowlingTeam: bowlTeam.code,
      battingPct: batPct,
      bowlingPct: 100 - batPct,
    },
    rawSyncedAt: realMatch.rawSyncedAt || realMatch.updatedAt || null,
    startTime: realMatch.startTime || null,
    recentUpdates: Array.isArray(realMatch.recentUpdates)
      ? realMatch.recentUpdates
      : [],
    teams: {
      batting: {
        code: batTeam.code,
        name: batTeam.name,
        logoUrl: batTeam.logoUrl || '',
        score:
          realMatch.status === 'upcoming'
            ? '—'
            : `${realMatch.runs}/${realMatch.wickets}`,
        overs: realMatch.overs || '0.0',
      },
      bowling: {
        code: bowlTeam.code,
        name: bowlTeam.name,
        logoUrl: bowlTeam.logoUrl || '',
        score: hasSecondScore ? `${firstInn.runs}/${firstInn.wickets}` : 'Yet to bat',
        overs: hasSecondScore ? firstInn.overs : '0.0',
      },
    },
    thisOver: null,
    lastEightBalls: [],
    activeBatters: Array.isArray(realMatch.activeBatters) ? realMatch.activeBatters : [],
    activeBowler: realMatch.activeBowler || null,
    inningsSummaries: Array.isArray(realMatch.inningsSummaries)
      ? realMatch.inningsSummaries
      : [],
    squads: Array.isArray(realMatch.squads) ? realMatch.squads : [],
    scorecardInnings: Array.isArray(realMatch.scorecardInnings)
      ? realMatch.scorecardInnings
      : [],
  };

  return {
    matchView,
    commentary,
    overSummaries: {},
    scorecard: {
      batting: (realMatch.allBatters || []).map((b) => ({
        name: b.name,
        status: b.isOut ? b.dismissal || 'out' : 'not out',
        r: b.runs,
        b: b.balls,
        f: b.fours,
        s: b.sixes,
        sr: b.sr,
        notOut: !b.isOut,
      })),
      bowling: (realMatch.allBowlers || []).map((bw) => ({
        name: bw.name,
        o: bw.overs,
        m: bw.maidens,
        r: bw.runs,
        w: bw.wickets,
        econ: Number(bw.econ || 0).toFixed(2),
      })),
      extras: `Extras: ${realMatch.extras || 0} (w ${realMatch.wides || 0}, nb ${realMatch.noBalls || 0})`,
      inningsSummaries: matchView.inningsSummaries,
      scorecardInnings: matchView.scorecardInnings,
    },
  };
};

// Stale-while-revalidate module cache so switching from Schedule -> Live renders instantly
let cachedHomeMatches = [];
let cachedHomeCounts = null;
let cachedHomeFallback = '';
let cachedHomeSelectedId = '';

export default function HomePage({ onPushAlert }) {
  const { user, isAuthenticated } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const urlMatchId = searchParams.get('match') || '';

  const [activeTab, setActiveTab] = useState('live');
  const [tickerCategory, setTickerCategory] = useState('all');
  const [realMatches, setRealMatches] = useState(() => cachedHomeMatches);
  const [counts, setCounts] = useState(() => cachedHomeCounts);
  const [showingFallbackStatus, setShowingFallbackStatus] = useState(() => cachedHomeFallback);
  const [selectedMatchId, setSelectedMatchId] = useState(
    () => urlMatchId || cachedHomeSelectedId
  );
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [storedCommentary, setStoredCommentary] = useState([]);
  const [loading, setLoading] = useState(() => cachedHomeMatches.length === 0);
  const [loadError, setLoadError] = useState('');

  const [predSummary, setPredSummary] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [lastBallResult, setLastBallResult] = useState(null);
  const userIdRef = useRef(null);

  useEffect(() => {
    userIdRef.current = user?.id || null;
  }, [user?.id]);

  // Load real live world matches (if none live right now, gracefully show real recently finished / upcoming)
  useEffect(() => {
    let active = true;
    const loadWorldMatches = async () => {
      if (cachedHomeMatches.length === 0) setLoading(true);
      setLoadError('');
      try {
        const [{ data: liveResp }, { data: allResp }] = await Promise.all([
          fetchMatches({ status: 'live', limit: 25 }),
          fetchMatches({ limit: 35 }),
        ]);
        if (!active) return;

        const liveList = Array.isArray(liveResp?.matches) ? liveResp.matches : [];
        const allList = Array.isArray(allResp?.matches) ? allResp.matches : [];

        // Order: live first -> India Intl upcoming -> Other International -> India State -> Results
        const rank = (m) => {
          if (m.status === 'live') return 0;
          if (m.status === 'upcoming' && m.category === 'india_intl') return 1;
          if (m.status === 'upcoming' && m.category === 'international') return 2;
          if (m.status === 'upcoming' && m.category === 'india_state') return 3;
          if (m.status === 'completed' && m.category === 'india_intl') return 4;
          return 5;
        };

        const mergedMap = new Map();
        for (const m of [...liveList, ...allList]) {
          if (m?.matchId) mergedMap.set(m.matchId, m);
        }
        const list = [...mergedMap.values()].sort((a, b) => rank(a) - rank(b));

        const nextFallback = liveList.length === 0 ? 'upcoming' : '';
        const nextCounts = allResp?.counts || liveResp?.counts || null;
        setShowingFallbackStatus(nextFallback);
        if (nextCounts) {
          setCounts(nextCounts);
          cachedHomeCounts = nextCounts;
        }
        setRealMatches(list);
        cachedHomeMatches = list;
        cachedHomeFallback = nextFallback;
        setSelectedMatchId((prev) => {
          const nextId = urlMatchId
            ? urlMatchId
            : prev && list.some((m) => m.matchId === prev)
              ? prev
              : liveList[0]?.matchId || list[0]?.matchId || '';
          cachedHomeSelectedId = nextId;
          return nextId;
        });
      } catch (err) {
        if (!active) return;
        setLoadError(err.message || 'Unable to load real cricket matches.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadWorldMatches();
    return () => {
      active = false;
    };
  }, [urlMatchId]);

  // Fetch full real match details (squads, player photos, live scorecard & playing now) whenever a match is selected/clicked
  useEffect(() => {
    if (!selectedMatchId) return;
    let active = true;
    setDetailsLoading(true);
    Promise.all([
      fetchMatchById(selectedMatchId),
      fetchMatchCommentary(selectedMatchId).catch(() => ({ data: null })),
    ])
      .then(([{ data }, comResp]) => {
        if (!active) return;
        if (data?.match?.matchId) {
          setRealMatches((prev) => {
            const exists = prev.some((m) => m.matchId === data.match.matchId);
            if (exists) {
              return prev.map((m) =>
                m.matchId === data.match.matchId ? { ...m, ...data.match } : m
              );
            }
            return [data.match, ...prev];
          });
        }
        setStoredCommentary(
          Array.isArray(comResp?.data?.commentary) ? comResp.data.commentary : []
        );
      })
      .catch(() => { })
      .finally(() => {
        if (active) setDetailsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedMatchId]);

  const activeMatch = useMemo(() => {
    if (!selectedMatchId) return realMatches[0] || null;
    return realMatches.find((m) => m.matchId === selectedMatchId) || realMatches[0] || null;
  }, [realMatches, selectedMatchId]);

  const activeMatchId = activeMatch?.matchId || '';

  // Hydrate predictions summary & leaderboard for active real match
  useEffect(() => {
    if (!activeMatchId) {
      setPredSummary(null);
      setLeaderboard([]);
      return;
    }
    let active = true;
    Promise.all([
      fetchPredictionSummary(activeMatchId).catch(() => ({ data: null })),
      fetchLeaderboard(activeMatchId).catch(() => ({ data: null })),
    ]).then(([summaryResp, lbResp]) => {
      if (!active) return;
      setPredSummary(summaryResp?.data?.summary || null);
      setLeaderboard(Array.isArray(lbResp?.data?.leaderboard) ? lbResp.data.leaderboard : []);
    });
    return () => {
      active = false;
    };
  }, [activeMatchId]);

  // Load authenticated user's predictions & total points
  useEffect(() => {
    if (!isAuthenticated || !activeMatchId) {
      setMyPredictions([]);
      setTotalPoints(0);
      setLastBallResult(null);
      return;
    }
    let active = true;
    fetchMyPredictions(activeMatchId)
      .then(({ data }) => {
        if (!active) return;
        setMyPredictions(Array.isArray(data?.predictions) ? data.predictions : []);
        setTotalPoints(typeof data?.totalPoints === 'number' ? data.totalPoints : 0);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [isAuthenticated, activeMatchId]);

  const handlePredictionSubmitted = (created, nextSummary) => {
    if (created) {
      setMyPredictions((prev) => [
        created,
        ...prev.filter((p) => p.id !== created.id),
      ]);
    }
    if (nextSummary) setPredSummary(nextSummary);
    if (activeMatchId) {
      fetchLeaderboard(activeMatchId)
        .then(({ data }) => {
          if (Array.isArray(data?.leaderboard)) setLeaderboard(data.leaderboard);
        })
        .catch(() => { });
    }
  };

  // Real-time Socket.IO subscription for live world match score & squad updates
  useEffect(() => {
    const socket = createMatchSocket(activeMatchId || 'world', 0);

    const handleRealMatchUpdate = (payload) => {
      const updated = payload?.match || payload;
      if (!updated || !updated.matchId || updated.isDemo) return;
      setRealMatches((prev) => {
        const exists = prev.some((m) => m.matchId === updated.matchId);
        if (exists) {
          return prev.map((m) =>
            m.matchId === updated.matchId ? { ...m, ...updated } : m
          );
        }
        return [updated, ...prev];
      });
    };

    const handlePredictionSettled = (payload) => {
      if (!payload || !Array.isArray(payload.settled)) return;
      const settledMap = new Map(payload.settled.map((s) => [s.id, s]));
      setMyPredictions((prev) =>
        prev.map((p) => (settledMap.has(p.id) ? settledMap.get(p.id) : p))
      );

      const currentUserId = userIdRef.current;
      if (currentUserId) {
        const mine = payload.settled.find((s) => s.userId === currentUserId);
        if (mine && mine.points > 0) {
          setTotalPoints((prev) => prev + mine.points);
          if (onPushAlert) {
            onPushAlert({
              id: `pred-${mine.id}`,
              kind: 'six',
              badge: `+${mine.points}`,
              title: 'Match Winner Pick Correct!',
              body: `You picked ${mine.predictedValue} and got +${mine.points} pts!`,
              time: 'Now',
            });
          }
        }
      }

      if (activeMatchId) {
        fetchLeaderboard(activeMatchId)
          .then(({ data }) => {
            if (Array.isArray(data?.leaderboard)) setLeaderboard(data.leaderboard);
          })
          .catch(() => { });
      }
    };

    socket.on('match_update', handleRealMatchUpdate);
    socket.on('prediction_settled', handlePredictionSettled);

    return () => {
      socket.off('match_update', handleRealMatchUpdate);
      socket.off('prediction_settled', handlePredictionSettled);
      socket.disconnect();
    };
  }, [activeMatchId, onPushAlert]);

  const handleSelectMatch = (matchId) => {
    setSelectedMatchId(matchId);
    setSearchParams({ match: matchId });
  };

  const view = useMemo(() => {
    if (!activeMatch) return null;
    return buildRealViewModel(activeMatch, storedCommentary);
  }, [activeMatch, storedCommentary]);

  const visibleTickerMatches = useMemo(() => {
    if (tickerCategory === 'all') return realMatches;
    return realMatches.filter((m) => m.category === tickerCategory);
  }, [realMatches, tickerCategory]);

  const tickerRef = useRef(null);
  const carouselRef = useRef(null);
  const scrollRow = (ref, dir) => {
    ref.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
      {/* Crisp MATCH TICKER Bar (matches Figma reference in Light & Dark modes) */}
      <section
        aria-label="Match ticker"
        className="flex items-center overflow-hidden rounded-2xl border border-navy-750 bg-navy-900 shadow-sm"
      >
        <div className="flex shrink-0 items-center gap-2 border-r border-navy-750 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.1em] text-live-500">
          <span className="h-2 w-2 rounded-full bg-live-500" />
          <span className="hidden sm:inline">Match Ticker</span>
        </div>

        {loading && visibleTickerMatches.length === 0 ? (
          <div className="flex flex-1 items-center gap-3 px-4 py-3">
            {[1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-5 w-32 shrink-0 animate-pulse rounded-full bg-navy-800"
              />
            ))}
          </div>
        ) : visibleTickerMatches.length === 0 ? (
          <p className="px-4 py-3 text-xs text-[#61746a]">
            No {showingFallbackStatus || 'live'} matches right now. Open{' '}
            <Link to="/matches" className="font-semibold text-live-500 hover:underline">
              Schedule
            </Link>
            .
          </p>
        ) : (
          <div
            ref={tickerRef}
            className="no-scrollbar flex flex-1 items-center divide-x divide-navy-750 overflow-x-auto"
          >
            {visibleTickerMatches.map((m) => {
              const isSelected = activeMatch?.matchId === m.matchId;
              const bat = m.battingTeam || { code: 'T1', name: 'Team 1' };
              const bowl = m.bowlingTeam || { code: 'T2', name: 'Team 2' };
              const inn2 = m.firstInningsSummary;
              return (
                <button
                  key={m.matchId}
                  type="button"
                  onClick={() => handleSelectMatch(m.matchId)}
                  className={`flex shrink-0 items-center gap-2.5 px-4 py-3 text-left transition-colors ${isSelected ? 'bg-navy-850' : 'hover:bg-navy-850/60'
                    }`}
                >
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${m.status === 'live'
                      ? 'bg-wicket-500/12 text-wicket-400'
                      : m.status === 'completed'
                        ? 'bg-amber-glow/12 text-amber-glow'
                        : 'bg-pitch-500/12 text-pitch-400'
                      }`}
                  >
                    {m.status === 'live' ? '● Live' : m.status === 'completed' ? 'Result' : 'Upcoming'}
                  </span>
                  <span className="font-stat whitespace-nowrap text-xs font-semibold text-ink">
                    {m.status === 'upcoming' ? (
                      <>
                        {bat.code} <span className="font-normal text-[#61746a]">vs</span> {bowl.code}
                      </>
                    ) : (
                      <>
                        {bat.code} {m.runs}/{m.wickets}
                        <span className="mx-1.5 text-[#9ca3a3]">·</span>
                        {bowl.code} {inn2 ? `${inn2.runs}/${inn2.wickets}` : '—'}
                      </>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Featured Match Cinematic Stadium Hero */}
      {view && (
        <ScoreboardHero
          match={view.matchView}
          onViewScorecard={() => {
            setActiveTab('scorecard');
            document.getElementById('match-center-tabs')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />
      )}

      {/* AROUND THE WORLD — Match Center Carousel (matches Figma reference) */}
      <section aria-label="Around the world match center" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-live-500">
              <Globe className="h-3.5 w-3.5" />
              Around the World
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Match Center
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="no-scrollbar hidden items-center gap-1.5 overflow-x-auto sm:flex">
              {[
                { id: 'all', label: 'All' },
                { id: 'india_intl', label: `India Intl (${counts?.india_intl?.all ?? 0})` },
                { id: 'international', label: `International (${counts?.international?.all ?? 0})` },
                { id: 'india_state', label: `India State (${counts?.india_state?.all ?? 0})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setTickerCategory(opt.id)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${tickerCategory === opt.id
                    ? 'border-live-500 bg-live-500 text-white'
                    : 'border-navy-750 bg-navy-900 text-[#3f5248] hover:border-navy-600 dark:text-[#a8b9ae]'
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => scrollRow(carouselRef, -1)}
              aria-label="Scroll matches left"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-navy-750 bg-navy-900 text-ink transition-colors hover:border-live-500"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(carouselRef, 1)}
              aria-label="Scroll matches right"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-navy-750 bg-navy-900 text-ink transition-colors hover:border-live-500"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div
          ref={carouselRef}
          className="no-scrollbar flex items-stretch gap-3 overflow-x-auto pb-1"
        >
          {visibleTickerMatches.map((m, idx) => {
            const isSelected = activeMatch?.matchId === m.matchId;
            const bat = m.battingTeam || { code: 'T1', name: 'Team 1' };
            const bowl = m.bowlingTeam || { code: 'T2', name: 'Team 2' };
            const inn2 = m.firstInningsSummary;
            return (
              <button
                key={`card-${m.matchId}`}
                type="button"
                style={{ animationDelay: `${Math.min(idx, 8) * 55}ms` }}
                onClick={() => handleSelectMatch(m.matchId)}
                className={`kb-stagger-item kb-card-hover kb-btn-press min-w-[260px] max-w-[290px] shrink-0 rounded-2xl border p-4 text-left shadow-sm ${isSelected
                  ? 'border-live-500 bg-navy-850 ring-1 ring-live-500/30'
                  : 'border-navy-750 bg-navy-900 hover:border-navy-600'
                  }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="truncate font-semibold uppercase tracking-wider text-[#61746a]">
                    {m.format} · {m.tournament}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-bold uppercase ${m.status === 'live'
                      ? 'bg-wicket-500/12 text-wicket-400'
                      : m.status === 'completed'
                        ? 'bg-amber-glow/12 text-amber-glow'
                        : 'bg-pitch-500/12 text-pitch-400'
                      }`}
                  >
                    {m.status === 'live' ? 'Live' : m.status === 'completed' ? 'Result' : 'Next'}
                  </span>
                </div>

                <div className="mt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={bat} size="sm" />
                      <span className="truncate text-sm font-bold text-ink">{bat.name}</span>
                    </span>
                    <span className="font-stat shrink-0 text-sm font-bold text-ink">
                      {m.status === 'upcoming' ? '—' : `${m.runs}/${m.wickets}`}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={bowl} size="sm" />
                      <span className="truncate text-sm font-medium text-[#3f5248] dark:text-[#a8b9ae]">{bowl.name}</span>
                    </span>
                    <span className="font-stat shrink-0 text-sm font-medium text-[#3f5248] dark:text-[#a8b9ae]">
                      {inn2 ? `${inn2.runs}/${inn2.wickets}` : '—'}
                    </span>
                  </div>
                </div>

                {m.statusText && (
                  <p className="mt-3 truncate border-t border-navy-800 pt-2 text-[11px] font-medium text-live-500">
                    {m.statusText}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Loading Skeleton */}
      {loading && !activeMatch && (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="h-56 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
            <div className="h-64 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
          </div>
          <div className="hidden space-y-4 lg:col-span-4 lg:block">
            <div className="h-64 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
            <div className="h-64 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
          </div>
        </div>
      )}

      {/* Error State */}
      {!loading && loadError && !activeMatch && (
        <div
          role="alert"
          className="rounded-xl border border-wicket-500/35 bg-wicket-500/10 p-6 text-center"
        >
          <p className="text-sm font-semibold text-rose-200">{loadError}</p>
          <Link
            to="/matches"
            className="mt-3 inline-flex rounded-md bg-navy-800 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-700"
          >
            Open Matches Overview
          </Link>
        </div>
      )}

      {/* Main Responsive Match Details Grid — Tabs & Equal-Height Live Rail */}
      {view && (
        <div id="match-center-tabs" className="grid gap-6 lg:grid-cols-12 lg:items-stretch lg:gap-0">
          {/* Left Primary Column */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-8 lg:pr-6">
            {/* Clean broadcast underline tabs */}
            <div
              role="tablist"
              aria-label="Match centre sections"
              className="no-scrollbar flex items-center gap-5 overflow-x-auto border-b border-navy-750"
            >
              {TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    aria-selected={isActive}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`shrink-0 border-b-2 pb-2.5 pt-1 text-xs font-semibold uppercase tracking-[0.08em] transition-colors ${tab.mobileOnly ? 'lg:hidden' : ''
                      } ${isActive
                        ? 'border-live-500 text-[#edece6]'
                        : 'border-transparent text-[#6b7475] hover:text-[#edece6]'
                      }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Panel (smooth animated transition on every tab switch) */}
            <div key={activeTab} role="tabpanel" className="kb-tab-in lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
              {activeTab === 'live' && (
                <div className="space-y-5 lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
                  <LiveTabView
                    match={view.matchView}
                    commentary={view.commentary}
                    overSummaries={view.overSummaries}
                  />
                  {(() => {
                    const m = String(activeMatch?.statusText || '').match(/need\s+(\d+)\s+runs?\s+in\s+(\d+)\s+balls?/i);
                    return (
                      <ChaseCalculator
                        initialRunsNeeded={m ? Number(m[1]) : 63}
                        initialBallsLeft={m ? Number(m[2]) : 66}
                        initialWicketsLeft={Math.max(1, 10 - Number(activeMatch?.wickets || 4))}
                        matchLabel={activeMatch ? `${activeMatch.battingTeam?.name} vs ${activeMatch.bowlingTeam?.name}` : ''}
                      />
                    );
                  })()}
                </div>
              )}

              {activeTab === 'squads' && (
                <SquadsTabView
                  liveMatch={activeMatch}
                  loadingDetails={detailsLoading}
                />
              )}

              {activeTab === 'scorecard' && (
                <ScorecardTabView
                  scorecard={view.scorecard}
                  squads={activeMatch?.squads || []}
                />
              )}

              {activeTab === 'fielding' && (
                <FieldingTabView
                  squads={activeMatch?.squads || []}
                  bowlingTeamName={activeMatch?.bowlingTeam?.name || ''}
                  fallbackPlayers={activeMatch?.allBowlers || []}
                />
              )}

              {activeTab === 'predictions' && (
                <div className="animate-slide-up grid gap-4 md:grid-cols-2 lg:grid-cols-1">
                  <PredictionCard
                    matchId={activeMatchId}
                    liveMatch={activeMatch}
                    summary={predSummary}
                    myPredictions={myPredictions}
                    totalPoints={totalPoints}
                    lastBallResult={lastBallResult}
                    onSubmitted={handlePredictionSubmitted}
                  />
                  <LeaderboardPanel entries={leaderboard} isLive={activeMatch?.status === 'live'} />
                </div>
              )}

              {activeTab === 'leaderboard' && (
                <div className="animate-slide-up">
                  <LeaderboardPanel entries={leaderboard} isLive={activeMatch?.status === 'live'} />
                </div>
              )}

              {activeTab === 'chat' && (
                <div className="animate-slide-up">
                  <FanChatPanel matchId={activeMatchId} initialMessages={[]} />
                </div>
              )}

              {activeTab === 'ask' && (
                <div className="animate-slide-up">
                  <AskMatchPanel matchId={activeMatchId} liveMatch={activeMatch} />
                </div>
              )}
            </div>
          </div>

          {/* Right Ruled Sidebar Rail (Desktop) — equal height, unified press-box rail */}
          <aside className="hidden min-h-0 flex-col gap-6 lg:col-span-4 lg:flex lg:border-l lg:border-navy-750 lg:pl-6">
            <PredictionCard
              matchId={activeMatchId}
              liveMatch={activeMatch}
              summary={predSummary}
              myPredictions={myPredictions}
              totalPoints={totalPoints}
              lastBallResult={lastBallResult}
              onSubmitted={handlePredictionSubmitted}
            />
            <LeaderboardPanel entries={leaderboard.slice(0, 5)} isLive={activeMatch?.status === 'live'} />
            <FanChatPanel matchId={activeMatchId} initialMessages={[]} />
            <AskMatchPanel matchId={activeMatchId} liveMatch={activeMatch} />
          </aside>
        </div>
      )}

    </div>
  );
}
