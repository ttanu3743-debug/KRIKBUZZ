import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  MessageSquare,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import ScoreboardHero from '../components/ScoreboardHero.jsx';
import LiveTabView from '../components/LiveTabView.jsx';
import { FieldingTabView, ScorecardTabView } from '../components/ScorecardAndFielding.jsx';
import SquadsTabView from '../components/SquadsTabView.jsx';
import PredictionCard from '../components/PredictionCard.jsx';
import LeaderboardPanel from '../components/LeaderboardPanel.jsx';
import { AskMatchPanel, FanChatPanel } from '../components/FanChatAndAI.jsx';
import { inferBallKind } from '../components/MatchBadges.jsx';
import {
  fetchLeaderboard,
  fetchMatchBalls,
  fetchMatches,
  fetchMyPredictions,
  fetchPredictionSummary,
} from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';
import { useAuth } from '../context/AuthContext.jsx';
import {
  PREVIEW_CHAT,
  PREVIEW_COMMENTARY,
  PREVIEW_FIELDERS,
  PREVIEW_MATCH,
  PREVIEW_OVER_SUMMARIES,
  PREVIEW_SCORECARD,
} from '../data/previewMatchData.js';

const TABS = [
  { id: 'live', label: 'Commentary' },
  { id: 'scorecard', label: 'Scorecard' },
  { id: 'squads', label: 'Squads' },
  { id: 'fielding', label: 'Fielding' },
  { id: 'predictions', label: 'Predictions', mobileOnly: true },
  { id: 'leaderboard', label: 'Leaderboard', mobileOnly: true },
  { id: 'chat', label: 'Chat', mobileOnly: true },
  { id: 'ask', label: 'Ask Match', mobileOnly: true },
];

const MOBILE_BOTTOM_NAV = [
  { id: 'live', label: 'Live', icon: Activity },
  { id: 'predictions', label: 'Predict', icon: Zap },
  { id: 'leaderboard', label: 'Ranks', icon: Trophy },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

const describeOutcome = (outcome, runs) => {
  if (outcome === '4') return 'FOUR!';
  if (outcome === '6') return 'SIX!';
  if (outcome === 'W') return 'OUT!';
  if (outcome === 'Wd') return 'WIDE';
  if (outcome === 'Nb') return 'NO BALL';
  if (outcome === '0') return 'no run';
  return `${runs} run${runs === 1 ? '' : 's'}`;
};

const formatBallTime = (value) => {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const buildLiveViewModel = (liveMatch, liveBalls) => {
  const sortedAsc = [...liveBalls].sort((a, b) => a.seq - b.seq);
  const currentInningsBalls = sortedAsc.filter(
    (b) => b.innings === liveMatch.innings && b.battingTeam === liveMatch.battingTeam?.code
  );
  const latestBall = sortedAsc[sortedAsc.length - 1] || null;

  // This over 6-slot tracker
  const currentOverNum = Math.floor((liveMatch.legalBalls || 0) / 6);
  const thisOverDeliveries = currentInningsBalls.filter((b) => b.over === currentOverNum);
  const legalSlots = thisOverDeliveries.map((b) => ({
    label: b.outcome,
    kind: inferBallKind(b.outcome),
  }));
  const slots = [...legalSlots.slice(-6)];
  while (slots.length < 6) slots.push(null);
  const thisOverRuns = thisOverDeliveries.reduce((sum, b) => sum + (b.runs || 0), 0);

  // Last 8 balls ribbon
  const lastEightBalls = sortedAsc.slice(-8).map((b) => ({
    seq: b.seq,
    label: b.outcome,
    kind: inferBallKind(b.outcome),
  }));

  // Simple dynamic win probability estimate
  let batPct = 50;
  if (liveMatch.innings === 2 && liveMatch.target) {
    const crr = liveMatch.runRate || 0;
    const rrr = liveMatch.requiredRunRate || 0;
    const wicketsInHand = Math.max(0, 10 - (liveMatch.wickets || 0));
    batPct = Math.round(
      Math.min(92, Math.max(8, 50 + (crr - rrr) * 6 + (wicketsInHand - 5) * 3))
    );
  } else {
    batPct = Math.round(
      Math.min(78, Math.max(22, 50 + ((liveMatch.runRate || 7.5) - 7.5) * 4 - (liveMatch.wickets || 0) * 2))
    );
  }

  const chaseText =
    liveMatch.innings === 2 && liveMatch.target
      ? `${liveMatch.battingTeam.code} need ${liveMatch.runsRequired} runs in ${liveMatch.ballsRemaining} balls`
      : liveMatch.lastResult
        ? `Last match: ${liveMatch.lastResult} · Innings 1 underway`
        : `${liveMatch.battingTeam.code} batting first · Innings ${liveMatch.innings}`;

  const lastEventKind = latestBall
    ? latestBall.outcome === 'W'
      ? 'wicket'
      : latestBall.outcome === '6'
        ? 'six'
        : latestBall.outcome === '4'
          ? 'four'
          : 'normal'
    : 'normal';

  const matchView = {
    id: liveMatch.matchId,
    series: liveMatch.series,
    venue: liveMatch.venue,
    statusLabel: 'LIVE',
    chaseText,
    target: liveMatch.target ?? '1st Inn',
    crr: liveMatch.runRate || 0,
    rrr: liveMatch.requiredRunRate || 0,
    partnership: liveMatch.partnership || { runs: 0, balls: 0 },
    lastEvent: latestBall
      ? {
        kind: lastEventKind,
        title:
          latestBall.outcome === '4'
            ? 'FOUR'
            : latestBall.outcome === '6'
              ? 'SIX'
              : latestBall.outcome === 'W'
                ? 'WICKET'
                : latestBall.outcome === 'Wd'
                  ? 'WIDE'
                  : latestBall.outcome === 'Nb'
                    ? 'NO BALL'
                    : `${latestBall.runs} RUN${latestBall.runs === 1 ? '' : 'S'}`,
        subtitle:
          latestBall.commentary ||
          `${latestBall.bowler} to ${latestBall.batter} — ${latestBall.scoreAfter} (${latestBall.oversAfter})`,
        score: latestBall.scoreAfter,
        overs: latestBall.oversAfter,
      }
      : {
        kind: 'normal',
        title: 'LIVE',
        subtitle: 'Waiting for first ball…',
        score: `${liveMatch.runs}/${liveMatch.wickets}`,
        overs: liveMatch.overs,
      },
    winProbability: {
      battingTeam: liveMatch.battingTeam.code,
      bowlingTeam: liveMatch.bowlingTeam.code,
      battingPct: batPct,
      bowlingPct: 100 - batPct,
    },
    teams: {
      batting: {
        code: liveMatch.battingTeam.code,
        name: liveMatch.battingTeam.name,
        score: `${liveMatch.runs}/${liveMatch.wickets}`,
        overs: liveMatch.overs,
      },
      bowling: {
        code: liveMatch.bowlingTeam.code,
        name: liveMatch.bowlingTeam.name,
        score: liveMatch.firstInningsSummary
          ? `${liveMatch.firstInningsSummary.runs}/${liveMatch.firstInningsSummary.wickets}`
          : 'Yet to bat',
        overs: liveMatch.firstInningsSummary
          ? liveMatch.firstInningsSummary.overs
          : '0.0',
      },
    },
    thisOver: {
      number: currentOverNum + 1,
      runsSoFar: thisOverRuns,
      slots,
    },
    lastEightBalls,
    activeBatters: liveMatch.activeBatters || [],
    activeBowler: liveMatch.activeBowler || {
      name: 'Bowler',
      overs: '0.0',
      maidens: 0,
      runs: 0,
      wickets: 0,
      econ: 0,
    },
  };

  // Commentary list (newest first, up to 24 balls)
  const commentary = [...sortedAsc]
    .reverse()
    .slice(0, 24)
    .map((b, idx) => ({
      seq: b.seq,
      overBall: b.overBall,
      over: b.over,
      badge: b.outcome,
      kind: inferBallKind(b.outcome),
      isLatest: idx === 0,
      timestamp: formatBallTime(b.createdAt),
      scoreAfter: b.scoreAfter,
      headline: `${b.bowler} to ${b.batter}, ${describeOutcome(b.outcome, b.runs)}`,
      text: b.commentary || 'Generating live AI commentary…',
      aiTag: b.commentaryProvider === 'gemini',
    }));

  // End-of-over summaries
  const overSummaries = {};
  for (const b of currentInningsBalls) {
    if (!overSummaries[b.over]) {
      overSummaries[b.over] = {
        over: b.over + 1,
        runs: 0,
        scoreAfter: b.scoreAfter,
        crr: String(liveMatch.runRate ?? 0),
        balls: [],
        batters: (liveMatch.activeBatters || [])
          .map((bt) => `${bt.name} ${bt.runs}(${bt.balls})`)
          .join(' · '),
        bowler: b.bowler,
      };
    }
    overSummaries[b.over].runs += b.runs || 0;
    overSummaries[b.over].scoreAfter = b.scoreAfter;
    overSummaries[b.over].balls.push(b.outcome);
  }

  const scorecard = {
    batting: (liveMatch.allBatters || []).map((b) => ({
      name: b.name,
      status: b.isOut ? b.dismissal || 'out' : 'batting',
      r: b.runs,
      b: b.balls,
      f: b.fours,
      s: b.sixes,
      sr: b.sr,
      notOut: !b.isOut,
    })),
    bowling: (liveMatch.allBowlers || []).map((bw) => ({
      name: bw.name,
      o: bw.overs,
      m: bw.maidens,
      r: bw.runs,
      w: bw.wickets,
      econ: Number(bw.econ || 0).toFixed(2),
    })),
    extras: `Extras: ${liveMatch.extras || 0} (w ${liveMatch.wides || 0}, nb ${liveMatch.noBalls || 0})`,
  };

  return { matchView, commentary, overSummaries, scorecard };
};

export default function HomePage({ onPushAlert }) {
  const { user, isAuthenticated } = useAuth();
  const [activeTab, setActiveTab] = useState('live');
  const [liveMatch, setLiveMatch] = useState(null);
  const [liveBalls, setLiveBalls] = useState([]);
  const [predSummary, setPredSummary] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [totalPoints, setTotalPoints] = useState(0);
  const [leaderboard, setLeaderboard] = useState([]);
  const [lastBallResult, setLastBallResult] = useState(null);
  const lastSeqRef = useRef(0);
  const userIdRef = useRef(null);

  useEffect(() => {
    userIdRef.current = user?.id || null;
  }, [user?.id]);

  // Hydrate live match + ball history + predictions + leaderboard from MongoDB REST endpoints
  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [
          { data: matchResp },
          { data: ballsResp },
          { data: summaryResp },
          { data: lbResp },
        ] = await Promise.all([
          fetchMatches({ status: 'live' }),
          fetchMatchBalls('demo', 0),
          fetchPredictionSummary('demo').catch(() => ({ data: null })),
          fetchLeaderboard('demo').catch(() => ({ data: null })),
        ]);
        if (!active) return;

        const demoMatch = (matchResp?.matches || []).find((m) => m.matchId === 'demo')
          || matchResp?.matches?.[0]
          || null;
        if (demoMatch) {
          setLiveMatch(demoMatch);
        }

        const balls = Array.isArray(ballsResp?.balls) ? ballsResp.balls : [];
        if (balls.length > 0) {
          lastSeqRef.current = balls[balls.length - 1].seq;
          setLiveBalls(balls.slice(-60));
        }

        if (summaryResp?.summary) setPredSummary(summaryResp.summary);
        if (Array.isArray(lbResp?.leaderboard)) setLeaderboard(lbResp.leaderboard);
      } catch {
        // Gracefully stay on preview view if MongoDB is offline
      }
    };

    loadInitial();

    return () => {
      active = false;
    };
  }, []);

  // Load authenticated user's predictions & total points
  useEffect(() => {
    if (!isAuthenticated) {
      setMyPredictions([]);
      setTotalPoints(0);
      setLastBallResult(null);
      return;
    }

    let active = true;
    const loadMine = async () => {
      try {
        const { data } = await fetchMyPredictions('demo');
        if (!active) return;
        if (Array.isArray(data?.predictions)) setMyPredictions(data.predictions);
        if (typeof data?.totalPoints === 'number') setTotalPoints(data.totalPoints);
      } catch {
        // Ignore transient errors
      }
    };
    loadMine();
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handlePredictionSubmitted = (created, nextSummary) => {
    if (created) {
      setMyPredictions((prev) => [
        created,
        ...prev.filter((p) => p.id !== created.id),
      ]);
    }
    if (nextSummary) {
      setPredSummary(nextSummary);
    }
    fetchLeaderboard('demo')
      .then(({ data }) => {
        if (Array.isArray(data?.leaderboard)) setLeaderboard(data.leaderboard);
      })
      .catch(() => { });
  };

  // Subscribe to real-time Socket.IO /ws ball & async commentary updates
  useEffect(() => {
    const socket = createMatchSocket('demo', lastSeqRef.current);

    const handleBall = (payload) => {
      if (!payload || payload.type !== 'ball' || typeof payload.seq !== 'number') {
        return;
      }

      if (payload.match) {
        setLiveMatch(payload.match);
      }

      if (payload.seq > lastSeqRef.current) {
        lastSeqRef.current = payload.seq;
      }

      setLiveBalls((prev) => {
        if (prev.some((b) => b.seq === payload.seq)) {
          return prev;
        }
        return [...prev, payload].slice(-60);
      });

      // Push real-time alerts for boundaries, sixes, and wickets
      if (
        onPushAlert &&
        (payload.outcome === '4' || payload.outcome === '6' || payload.outcome === 'W')
      ) {
        const isWicket = payload.outcome === 'W';
        const isSix = payload.outcome === '6';
        onPushAlert({
          id: `ball-${payload.seq}`,
          kind: isWicket ? 'wicket' : isSix ? 'six' : 'four',
          badge: payload.outcome,
          title: isWicket
            ? `WICKET! ${payload.batter} out`
            : isSix
              ? `SIX by ${payload.batter}!`
              : `FOUR by ${payload.batter}!`,
          body: `${payload.overBall} · ${payload.bowler} to ${payload.batter} (${payload.scoreAfter})`,
          time: formatBallTime(payload.createdAt) || 'Live',
        });
      }
    };

    const handleCommentary = (payload) => {
      if (!payload || typeof payload.seq !== 'number' || !payload.commentary) {
        return;
      }
      setLiveBalls((prev) =>
        prev.map((b) =>
          b.seq === payload.seq
            ? {
              ...b,
              commentary: payload.commentary,
              commentaryProvider: payload.commentaryProvider || '',
            }
            : b
        )
      );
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
        if (mine) {
          if (mine.predictionType === 'next_ball') {
            setLastBallResult(mine);
          }
          if (mine.points > 0) {
            setTotalPoints((prev) => prev + mine.points);
            if (onPushAlert) {
              onPushAlert({
                id: `pred-${mine.id}`,
                kind: 'six',
                badge: `+${mine.points}`,
                title:
                  mine.predictionType === 'match_winner'
                    ? `Match Winner Pick Correct!`
                    : `Ball #${mine.targetSeq} Prediction Won!`,
                body: `You picked ${mine.predictedValue} and got +${mine.points} pts!`,
                time: 'Now',
              });
            }
          }
        }
      }

      fetchLeaderboard('demo')
        .then(({ data }) => {
          if (Array.isArray(data?.leaderboard)) setLeaderboard(data.leaderboard);
        })
        .catch(() => { });
    };

    socket.on('ball', handleBall);
    socket.on('commentary', handleCommentary);
    socket.on('prediction_settled', handlePredictionSettled);

    return () => {
      socket.off('ball', handleBall);
      socket.off('commentary', handleCommentary);
      socket.off('prediction_settled', handlePredictionSettled);
      socket.disconnect();
    };
  }, [onPushAlert]);

  const isLive = Boolean(liveMatch);

  const view = useMemo(() => {
    if (!liveMatch) {
      return {
        matchView: PREVIEW_MATCH,
        commentary: PREVIEW_COMMENTARY,
        overSummaries: PREVIEW_OVER_SUMMARIES,
        scorecard: PREVIEW_SCORECARD,
      };
    }
    return buildLiveViewModel(liveMatch, liveBalls);
  }, [liveMatch, liveBalls]);

  return (
    <div className="space-y-4">
      {/* Main Responsive Grid — equal height columns on desktop */}
      <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
        {/* Left Primary Column */}
        <div className="flex min-w-0 flex-col gap-4 lg:col-span-8">
          <ScoreboardHero match={view.matchView} />

          {/* Clean sports-broadcast underline tabs */}
          <div
            role="tablist"
            aria-label="Match centre sections"
            className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-navy-800"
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
                  className={`shrink-0 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors sm:px-4 sm:text-sm ${tab.mobileOnly ? 'lg:hidden' : ''
                    } ${isActive
                      ? 'border-live-500 text-white'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Active Tab Panel */}
          <div role="tabpanel" className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
            {activeTab === 'live' && (
              <LiveTabView
                match={view.matchView}
                commentary={view.commentary}
                overSummaries={view.overSummaries}
              />
            )}

            {activeTab === 'scorecard' && (
              <ScorecardTabView scorecard={view.scorecard} />
            )}

            {activeTab === 'squads' && (
              <SquadsTabView liveMatch={liveMatch} />
            )}

            {activeTab === 'fielding' && (
              <FieldingTabView fielders={PREVIEW_FIELDERS} />
            )}

            {activeTab === 'predictions' && (
              <div className="animate-slide-up grid gap-4 md:grid-cols-2 lg:grid-cols-1">
                <PredictionCard
                  matchId="demo"
                  liveMatch={liveMatch}
                  summary={predSummary}
                  myPredictions={myPredictions}
                  totalPoints={totalPoints}
                  lastBallResult={lastBallResult}
                  onSubmitted={handlePredictionSubmitted}
                />
                <LeaderboardPanel entries={leaderboard} isLive={isLive} />
              </div>
            )}

            {activeTab === 'leaderboard' && (
              <div className="animate-slide-up">
                <LeaderboardPanel entries={leaderboard} isLive={isLive} />
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="animate-slide-up">
                <FanChatPanel matchId="demo" initialMessages={PREVIEW_CHAT} />
              </div>
            )}

            {activeTab === 'ask' && (
              <div className="animate-slide-up">
                <AskMatchPanel matchId="demo" />
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar (Desktop) — exact equal height with left column */}
        <aside className="hidden min-h-0 flex-col gap-4 lg:col-span-4 lg:flex">
          <PredictionCard
            matchId="demo"
            liveMatch={liveMatch}
            summary={predSummary}
            myPredictions={myPredictions}
            totalPoints={totalPoints}
            lastBallResult={lastBallResult}
            onSubmitted={handlePredictionSubmitted}
          />
          <LeaderboardPanel entries={leaderboard.slice(0, 5)} isLive={isLive} />
          <FanChatPanel matchId="demo" initialMessages={PREVIEW_CHAT} />
          <AskMatchPanel matchId="demo" />
        </aside>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile match navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-navy-800 bg-[#0e141d] px-2 pb-[env(safe-area-inset-bottom)] pt-1 lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1">
          {MOBILE_BOTTOM_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`flex flex-col items-center gap-0.5 rounded-md py-1.5 text-[10px] font-medium transition-colors ${isActive ? 'text-live-400' : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
