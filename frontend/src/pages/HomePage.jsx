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
  { id: 'simulator', label: 'Simulator' },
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

  const latestBall = storedBalls[0] || null;
  const lastEightBalls = storedBalls
    .slice(0, 8)
    .reverse()
    .map((b) => ({
      seq: b.seq,
      label: b.outcome,
      kind: inferBallKind(b.outcome),
    }));
  const currentOverNum = latestBall ? latestBall.over : null;
  const currentOverBalls =
    currentOverNum !== null
      ? storedBalls.filter((b) => b.over === currentOverNum).reverse()
      : [];
  const thisOver =
    currentOverBalls.length > 0
      ? {
        number: currentOverNum + 1,
        slots: Array.from({ length: 6 }, (_, i) => {
          const b = currentOverBalls[i];
          return b ? { label: b.outcome, kind: inferBallKind(b.outcome) } : null;
        }),
      }
      : null;
  const lastEvent = latestBall
    ? {
      title: latestBall.outcome === 'W' ? 'WICKET!' : latestBall.outcome === '6' ? 'SIX!' : latestBall.outcome === '4' ? 'FOUR!' : `${latestBall.outcome}`,
      subtitle: latestBall.commentary || `${latestBall.bowler} to ${latestBall.batter}`,
    }
    : null;

  const matchView = {
    id: realMatch.matchId,
    isDemo: Boolean(realMatch.isDemo),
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
    lastEvent,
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
    thisOver,
    lastEightBalls,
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

  // Load ONLY real live & upcoming matches (no past results or TBC placeholders on the Live Scores page)
  useEffect(() => {
    let active = true;
    const loadWorldMatches = async () => {
      if (cachedHomeMatches.length === 0) setLoading(true);
      setLoadError('');
      try {
        const [{ data: liveResp }, { data: upcomingResp }] = await Promise.all([
          fetchMatches({ status: 'live', limit: 25 }),
          fetchMatches({ status: 'upcoming', limit: 60 }),
        ]);
        if (!active) return;

        const isNamed = (m) => {
          const a = String(m?.battingTeam?.name || m?.battingTeam?.code || '').trim().toLowerCase();
          const b = String(m?.bowlingTeam?.name || m?.bowlingTeam?.code || '').trim().toLowerCase();
          return Boolean(a && b && a !== 'tbc' && b !== 'tbc' && a !== b);
        };

        const isStaleLive = (m) => {
          if (!m || m.status !== 'live') return false;
          const nowTs = Date.now();
          const syncedTs = m.rawSyncedAt ? new Date(m.rawSyncedAt).getTime() : 0;
          const startTs = m.startTime ? new Date(m.startTime).getTime() : 0;
          if (syncedTs && nowTs - syncedTs <= 2 * 60 * 60_000) return false;
          const fmt = String(m.format || '').toUpperCase();
          if (fmt === 'T20' && startTs && nowTs - startTs > 4 * 60 * 60_000) return true;
          if (fmt === 'ODI' && startTs && nowTs - startTs > 9 * 60 * 60_000) return true;
          return Boolean(syncedTs && nowTs - syncedTs > 6 * 60 * 60_000);
        };

        const liveList = (Array.isArray(liveResp?.matches) ? liveResp.matches : []).filter(
          (m) => isNamed(m) && !isStaleLive(m)
        );
        const upcomingList = (Array.isArray(upcomingResp?.matches) ? upcomingResp.matches : []).filter(isNamed);
        const now = Date.now();

        // Always include the live DEMO match (IND vs AUS) clearly badged as DEMO
        // so every live feature works 24/7 right alongside real live matches.
        let demoMatch = null;
        try {
          const { data: demoData } = await fetchMatchById('demo');
          if (demoData?.match) {
            demoMatch = { ...demoData.match, isDemo: true, status: 'live' };
          }
        } catch {
          // Demo unavailable — continue cleanly with real matches
        }

        const catRank = (c) => (c === 'india_intl' ? 0 : c === 'international' ? 1 : 2);
        const mergedMap = new Map();
        if (demoMatch) {
          mergedMap.set(demoMatch.matchId, demoMatch);
        }
        for (const m of [...liveList, ...upcomingList]) {
          if (m?.matchId) mergedMap.set(m.matchId, m);
        }
        const list = [...mergedMap.values()].sort((a, b) => {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (b.status === 'live' && a.status !== 'live') return 1;
          if (a.status === 'live' && b.status === 'live') {
            return Number(Boolean(a.isDemo)) - Number(Boolean(b.isDemo));
          }
          const ta = a.startTime ? new Date(a.startTime).getTime() : Infinity;
          const tb = b.startTime ? new Date(b.startTime).getTime() : Infinity;
          const aFuture = ta >= now - 15 * 60_000;
          const bFuture = tb >= now - 15 * 60_000;
          if (aFuture !== bFuture) return aFuture ? -1 : 1;
          if (aFuture && bFuture && ta !== tb) return ta - tb;
          return catRank(a.category) - catRank(b.category);
        });

        const nextFallback = liveList.length === 0 ? 'upcoming' : '';
        const nextCounts = upcomingResp?.counts || liveResp?.counts || null;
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
              : liveList[0]?.matchId || demoMatch?.matchId || list[0]?.matchId || '';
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
      const isNowLive = updated.status === 'live';

      setRealMatches((prev) => {
        const exists = prev.some((m) => m.matchId === updated.matchId);
        const nextList = exists
          ? prev.map((m) =>
            m.matchId === updated.matchId ? { ...m, ...updated } : m
          )
          : [updated, ...prev];
        return [...nextList].sort((a, b) => {
          if (a.status === 'live' && b.status !== 'live') return -1;
          if (b.status === 'live' && a.status !== 'live') return 1;
          if (a.status === 'live' && b.status === 'live') {
            return Number(Boolean(a.isDemo)) - Number(Boolean(b.isDemo));
          }
          return 0;
        });
      });

      // Auto-switch from DEMO (or when a real match just went LIVE) straight into Live Commentary
      if (
        isNowLive &&
        urlMatchId !== 'demo' &&
        (payload?.wentLive || activeMatchId === 'demo' || !activeMatchId)
      ) {
        setSelectedMatchId(updated.matchId);
        setActiveTab('live');
        setSearchParams({ match: updated.matchId });
        if (onPushAlert) {
          const bat = updated.battingTeam?.name || updated.battingTeam?.code || 'Match';
          const bowl = updated.bowlingTeam?.name || updated.bowlingTeam?.code || '';
          onPushAlert({
            id: `live-${updated.matchId}`,
            kind: 'four',
            badge: 'LIVE',
            title: bowl ? `${bat} vs ${bowl} is LIVE!` : `${bat} is LIVE!`,
            body: updated.statusText || 'Switched automatically to live score & commentary.',
            time: 'Now',
          });
        }
      }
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

    const handleLiveBall = (payload) => {
      if (!payload || payload.type !== 'ball') return;
      if (payload.matchId && payload.matchId !== activeMatchId) return;
      if (payload.match?.matchId) {
        setRealMatches((prev) => {
          const exists = prev.some((m) => m.matchId === payload.match.matchId);
          if (exists) {
            return prev.map((m) =>
              m.matchId === payload.match.matchId ? { ...m, ...payload.match } : m
            );
          }
          return [payload.match, ...prev];
        });
      }
      setStoredCommentary((prev) => {
        if (prev.some((b) => b.seq === payload.seq)) return prev;
        return [payload, ...prev].slice(0, 60);
      });
    };

    const handleBallCommentary = (payload) => {
      if (!payload || !payload.seq) return;
      setStoredCommentary((prev) =>
        prev.map((b) =>
          b.seq === payload.seq
            ? {
              ...b,
              commentary: payload.commentary,
              commentaryProvider: payload.commentaryProvider || payload.provider || 'gemini',
            }
            : b
        )
      );
    };

    socket.on('match_update', handleRealMatchUpdate);
    socket.on('ball', handleLiveBall);
    socket.on('commentary', handleBallCommentary);
    socket.on('prediction_settled', handlePredictionSettled);

    return () => {
      socket.off('match_update', handleRealMatchUpdate);
      socket.off('ball', handleLiveBall);
      socket.off('commentary', handleBallCommentary);
      socket.off('prediction_settled', handlePredictionSettled);
      socket.disconnect();
    };
  }, [activeMatchId, onPushAlert, urlMatchId, setSearchParams]);

  // Lightweight 60s MongoDB check while watching DEMO so any newly started real live match
  // automatically moves to the top slot & opens Live Commentary even if a socket event was missed.
  useEffect(() => {
    if (urlMatchId === 'demo') return undefined;
    const isViewingDemo = activeMatch?.isDemo;
    if (!isViewingDemo) return undefined;

    const timer = setInterval(async () => {
      try {
        const { data } = await fetchMatches({ status: 'live', limit: 10 });
        const liveMatches = Array.isArray(data?.matches) ? data.matches : [];
        const firstRealLive = liveMatches.find((m) => m && !m.isDemo && m.status === 'live');
        if (!firstRealLive) return;

        setRealMatches((prev) => {
          const withoutDemo = prev.filter((m) => !m.isDemo);
          const merged = new Map(withoutDemo.map((m) => [m.matchId, m]));
          for (const m of liveMatches) {
            if (m?.matchId) merged.set(m.matchId, m);
          }
          return [...merged.values()].sort((a, b) => {
            if (a.status === 'live' && b.status !== 'live') return -1;
            if (b.status === 'live' && a.status !== 'live') return 1;
            return 0;
          });
        });
        setSelectedMatchId(firstRealLive.matchId);
        setActiveTab('live');
        setSearchParams({ match: firstRealLive.matchId });
        if (onPushAlert) {
          onPushAlert({
            id: `live-${firstRealLive.matchId}`,
            kind: 'four',
            badge: 'LIVE',
            title: `${firstRealLive.battingTeam?.name || 'Live'} vs ${firstRealLive.bowlingTeam?.name || ''} is LIVE!`,
            body: firstRealLive.statusText || 'Switched automatically to live score & commentary.',
            time: 'Now',
          });
        }
      } catch {
        // Ignore transient poll error
      }
    }, 60_000);

    return () => clearInterval(timer);
  }, [activeMatch?.isDemo, urlMatchId, onPushAlert, setSearchParams]);

  const handleSelectMatch = (matchId) => {
    setSelectedMatchId(matchId);
    setSearchParams({ match: matchId });
  };

  const view = useMemo(() => {
    if (!activeMatch) return null;
    return buildRealViewModel(activeMatch, storedCommentary);
  }, [activeMatch, storedCommentary]);

  // Around the World shows strictly LIVE matches, with the DEMO live card placed FIRST
  // so every live feature can be tested in 1 click without scrolling past 20+ matches.
  const liveMatchesOnly = useMemo(() => {
    const live = realMatches.filter((m) => m.status === 'live');
    return [...live].sort((a, b) => Number(Boolean(b.isDemo)) - Number(Boolean(a.isDemo)));
  }, [realMatches]);

  const visibleTickerMatches = useMemo(() => {
    if (tickerCategory === 'all') return liveMatchesOnly;
    if (tickerCategory === 'demo') return liveMatchesOnly.filter((m) => m.isDemo);
    return liveMatchesOnly.filter((m) => m.category === tickerCategory);
  }, [liveMatchesOnly, tickerCategory]);

  const carouselRef = useRef(null);
  const scrollRow = (ref, dir) => {
    ref.current?.scrollBy({ left: dir * 320, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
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
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                Match Center
              </h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-live-500/35 bg-live-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-live-500 dark:text-live-400">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-live-500" />
                Live Matches Only
              </span>
            </div>
            <p className="mt-1 text-xs text-[#61746a] dark:text-[#8ba094]">
              Showing matches currently in play ·{' '}
              <Link to="/matches" className="font-semibold text-live-500 hover:underline dark:text-live-400">
                Upcoming &amp; past results
              </Link>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="no-scrollbar hidden items-center gap-1.5 overflow-x-auto sm:flex">
              {[
                { id: 'all', label: `All (${liveMatchesOnly.length})` },
                { id: 'demo', label: 'Demo Live' },
                { id: 'india_intl', label: `India Intl (${liveMatchesOnly.filter((m) => m.category === 'india_intl').length})` },
                { id: 'international', label: `International (${liveMatchesOnly.filter((m) => m.category === 'international').length})` },
                { id: 'india_state', label: `India State (${liveMatchesOnly.filter((m) => m.category === 'india_state').length})` },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTickerCategory(opt.id);
                    if (opt.id === 'demo') {
                      const demoItem = liveMatchesOnly.find((m) => m.isDemo);
                      if (demoItem) handleSelectMatch(demoItem.matchId);
                    }
                  }}
                  className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${tickerCategory === opt.id
                    ? opt.id === 'demo'
                      ? 'border-amber-glow bg-amber-glow text-[#0e1111]'
                      : 'border-live-500 bg-live-500 text-white'
                    : opt.id === 'demo'
                      ? 'border-amber-glow/50 bg-amber-glow/10 text-amber-glow hover:bg-amber-glow/20'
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
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-navy-750 bg-navy-900 text-ink transition-colors hover:border-live-500 sm:h-9 sm:w-9"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollRow(carouselRef, 1)}
              aria-label="Scroll matches right"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-navy-750 bg-navy-900 text-ink transition-colors hover:border-live-500 sm:h-9 sm:w-9"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile Category Filter Chips */}
        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:hidden">
          {[
            { id: 'all', label: `All (${liveMatchesOnly.length})` },
            { id: 'demo', label: 'Demo Live' },
            { id: 'india_intl', label: `India Intl (${liveMatchesOnly.filter((m) => m.category === 'india_intl').length})` },
            { id: 'international', label: `International (${liveMatchesOnly.filter((m) => m.category === 'international').length})` },
            { id: 'india_state', label: `India State (${liveMatchesOnly.filter((m) => m.category === 'india_state').length})` },
          ].map((opt) => (
            <button
              key={`mob-${opt.id}`}
              type="button"
              onClick={() => {
                setTickerCategory(opt.id);
                if (opt.id === 'demo') {
                  const demoItem = liveMatchesOnly.find((m) => m.isDemo);
                  if (demoItem) handleSelectMatch(demoItem.matchId);
                }
              }}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-[11px] font-semibold transition-colors ${tickerCategory === opt.id
                ? opt.id === 'demo'
                  ? 'border-amber-glow bg-amber-glow text-[#0e1111]'
                  : 'border-live-500 bg-live-500 text-white'
                : opt.id === 'demo'
                  ? 'border-amber-glow/50 bg-amber-glow/10 text-amber-glow'
                  : 'border-navy-750 bg-navy-900 text-[#3f5248] dark:text-[#a8b9ae]'
                }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div
          ref={carouselRef}
          className="no-scrollbar flex items-stretch gap-2.5 overflow-x-auto pb-1 sm:gap-3"
        >
          {visibleTickerMatches.length === 0 && !loading ? (
            <div className="w-full rounded-2xl border border-dashed border-navy-750 bg-navy-900 px-4 py-6 text-center text-xs text-[#61746a] dark:text-[#8ba094]">
              No live matches in this category right now. View upcoming fixtures in{' '}
              <Link to="/matches" className="font-semibold text-live-500 hover:underline">
                Schedule
              </Link>
              .
            </div>
          ) : null}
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
                className={`kb-stagger-item kb-card-hover kb-btn-press min-w-[235px] max-w-[82vw] shrink-0 rounded-2xl border p-3.5 text-left shadow-sm sm:min-w-[260px] sm:max-w-[290px] sm:p-4 ${isSelected
                  ? 'border-live-500 bg-navy-850 ring-1 ring-live-500/30'
                  : 'border-navy-750 bg-navy-900 hover:border-navy-600'
                  }`}
              >
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="truncate font-semibold uppercase tracking-wider text-[#61746a]">
                    {m.format} · {m.tournament}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 font-bold uppercase ${m.isDemo
                      ? 'bg-amber-glow/15 text-amber-glow'
                      : m.status === 'live'
                        ? 'bg-wicket-500/12 text-wicket-400'
                        : m.status === 'completed'
                          ? 'bg-amber-glow/12 text-amber-glow'
                          : 'bg-pitch-500/12 text-pitch-400'
                      }`}
                  >
                    {m.isDemo ? 'Demo' : m.status === 'live' ? 'Live' : m.status === 'completed' ? 'Result' : 'Next'}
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

                {Array.isArray(m.activeBatters) && m.activeBatters.length > 0 && (
                  <p className="mt-2.5 truncate text-[10px] font-medium text-[#3f5248] dark:text-[#b7c9be]">
                    {m.activeBatters
                      .slice(0, 2)
                      .map((b) => `${b.name}${b.onStrike ? '*' : ''} ${b.runs}(${b.balls})`)
                      .join(' · ')}
                  </p>
                )}

                {m.statusText && (
                  <p className="mt-2.5 truncate border-t border-navy-800 pt-2 text-[11px] font-medium text-live-500">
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
        <div id="match-center-tabs" className="grid gap-6 lg:grid-cols-12 lg:items-start lg:gap-0">
          {/* Left Primary Column */}
          <div className="flex min-w-0 flex-col gap-5 lg:col-span-8 lg:pr-6">
            {/* Clean broadcast pill tabs */}
            <div
              role="tablist"
              aria-label="Match centre sections"
              className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl border border-navy-750 bg-navy-900 p-1.5 shadow-sm"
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
                    className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold uppercase tracking-[0.06em] transition-all ${tab.mobileOnly ? 'lg:hidden' : ''
                      } ${isActive
                        ? 'kb-keep-white bg-live-500 text-white shadow-sm'
                        : 'text-[#3f5248] hover:bg-navy-850 hover:text-ink dark:text-[#9cb2a4] dark:hover:text-white'
                      }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Active Tab Panel (smooth animated transition on every tab switch) */}
            <div key={activeTab} role="tabpanel" className="kb-tab-in min-w-0">
              {activeTab === 'live' && (
                <div className="space-y-5">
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

              {activeTab === 'simulator' && (() => {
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

          {/* Right Elevated Card Rail (Desktop) */}
          <aside className="hidden flex-col gap-4 lg:col-span-4 lg:flex">
            <div className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm">
              <PredictionCard
                matchId={activeMatchId}
                liveMatch={activeMatch}
                summary={predSummary}
                myPredictions={myPredictions}
                totalPoints={totalPoints}
                lastBallResult={lastBallResult}
                onSubmitted={handlePredictionSubmitted}
              />
            </div>
            <div className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm">
              <LeaderboardPanel entries={leaderboard.slice(0, 5)} isLive={activeMatch?.status === 'live'} />
            </div>
            <div className="flex flex-col rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm">
              <FanChatPanel matchId={activeMatchId} initialMessages={[]} />
            </div>
            <div className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm">
              <AskMatchPanel matchId={activeMatchId} liveMatch={activeMatch} />
            </div>
          </aside>
        </div>
      )}

    </div>
  );
}
