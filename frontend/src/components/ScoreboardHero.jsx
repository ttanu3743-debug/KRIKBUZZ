import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock } from 'lucide-react';
import { BallBadge, TeamLogo } from './MatchBadges.jsx';
import { PlayerAvatar } from './SquadsTabView.jsx';

const pickKeyPlayer = (squads, team) => {
  if (!Array.isArray(squads) || squads.length === 0) return null;
  const targetName = String(team?.name || '').toLowerCase();
  const targetCode = String(team?.code || '').toLowerCase();
  const sq =
    squads.find(
      (s) =>
        (s.teamName && s.teamName.toLowerCase() === targetName) ||
        (s.shortname && s.shortname.toLowerCase() === targetCode)
    ) || squads.find((s) => s.teamName?.toLowerCase().includes(targetName) && targetName);
  const players = Array.isArray(sq?.players) ? sq.players : [];
  if (players.length === 0) return null;
  const captain = players.find((p) => /\(c\)|captain/i.test(`${p.name} ${p.role}`));
  return captain || players[0];
};

const pad2 = (n) => String(Math.max(0, Math.floor(n))).padStart(2, '0');

const formatDuration = (ms) => {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return h > 0 ? `${h}h ${pad2(m)}m ${pad2(s)}s` : `${pad2(m)}:${pad2(s)}`;
};

const getMatchTimingLabel = (match, nowMs) => {
  const startMs = match.startTime ? new Date(match.startTime).getTime() : NaN;
  const hasStart = !Number.isNaN(startMs);
  const startStr = hasStart
    ? new Date(startMs).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    : '';
  const startClockOnly = hasStart
    ? new Date(startMs).toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    })
    : '';

  if (match.statusLabel === 'LIVE') {
    if (hasStart && nowMs >= startMs) {
      return `Started ${startClockOnly} · ${formatDuration(nowMs - startMs)} elapsed`;
    }
    return hasStart ? `Match time ${startStr}` : 'Match in progress';
  }
  if (match.statusLabel === 'UPCOMING') {
    if (hasStart && startMs > nowMs) {
      return `Starts ${startStr} · in ${formatDuration(startMs - nowMs)}`;
    }
    return hasStart ? `Scheduled ${startStr}` : 'Start time TBC';
  }
  return hasStart ? `Played ${startStr}` : '';
};

export default function ScoreboardHero({ match, onViewScorecard }) {
  const {
    teams,
    crr,
    rrr,
    target,
    chaseText,
    lastEvent,
    thisOver,
    lastEightBalls = [],
    activeBatters = [],
    activeBowler,
    hasBallStream = false,
    format,
    squads = [],
    winnerTeam,
    winMargin,
  } = match;

  const keyBatPlayer = pickKeyPlayer(squads, teams.batting);
  const keyBowlPlayer = pickKeyPlayer(squads, teams.bowling);
  const showCaptainsStrip = Boolean(keyBatPlayer) || Boolean(keyBowlPlayer);
  const showPlayingNow = activeBatters.length > 0 || Boolean(activeBowler?.name);

  // Real 1-second ticking clock for live match timing & countdowns
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const liveClockStr = new Date(nowMs).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const matchTimingLabel = getMatchTimingLabel(match, nowMs);
  const compactScore =
    teams.batting.score && teams.batting.score !== '—'
      ? `${teams.batting.code} ${teams.batting.score}${teams.batting.overs && teams.batting.overs !== '0.0'
        ? ` (${teams.batting.overs} ov)`
        : ''
      }`
      : '';

  // Subtle flip-flash when live score changes
  const prevScoreRef = useRef(teams.batting.score);
  const [flashKey, setFlashKey] = useState(0);
  useEffect(() => {
    if (prevScoreRef.current && prevScoreRef.current !== teams.batting.score) {
      setFlashKey((k) => k + 1);
    }
    prevScoreRef.current = teams.batting.score;
  }, [teams.batting.score]);

  const crrVal = Number(crr || 0);
  const rrrVal = Number(rrr || 0);

  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  const handleHeroMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * -14;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * -10;
    setParallax({ x, y });
  };

  const resetHeroMove = () => setParallax({ x: 0, y: 0 });

  return (
    <section aria-label="Featured live match scoreboard" className="kb-reveal space-y-4">
      {/* Cinematic Dark Forest-Green Stadium Hero Banner with Interactive Parallax */}
      <div
        onMouseMove={handleHeroMove}
        onMouseLeave={resetHeroMove}
        className="kb-keep-white relative overflow-hidden rounded-2xl bg-[#0b2217] shadow-lg shadow-[#071910]/20"
      >
        {/* Subtle sweeping top emerald light beam */}
        <span className="kb-hero-border-sweep pointer-events-none absolute left-0 right-0 top-0 z-20 h-[2px]" />

        {/* Atmospheric Cricket Stadium Photo */}
        <img
          src="/hero-stadium.jpg"
          alt="Floodlit cricket stadium at night"
          style={{
            transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0) scale(1.06)`,
            transition: 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
          }}
          className="kb-hero-breathe pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-85"
        />

        {/* Forest-green gradient veil for razor-sharp left-side typography */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, #0a2016 0%, #0a2016 42%, rgba(10, 32, 22, 0.72) 66%, rgba(10, 32, 22, 0.22) 100%)',
          }}
        />

        <div className="relative z-10 px-4 py-5 sm:px-9 sm:py-9">
          {/* Status Pills Row */}
          <div className="flex flex-wrap items-center gap-2.5 text-[11px] font-semibold">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-bold uppercase tracking-wider ${match.statusLabel === 'LIVE'
                ? 'kb-live-ring bg-[#c92a2a] text-white'
                : match.statusLabel === 'FINISHED'
                  ? 'bg-[#b37412] text-white'
                  : 'bg-[#1a5178] text-white'
                }`}
            >
              {match.statusLabel === 'LIVE' && (
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-white" />
              )}
              {match.statusLabel || 'LIVE'}
            </span>
            <span className="uppercase tracking-[0.14em] text-[#b9cfc3]">
              {match.isDemo ? 'Live Demo' : 'Featured Match'}
            </span>
            {match.isDemo && (
              <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-200">
                Demo
              </span>
            )}
            {format && (
              <span className="rounded-full border border-white/25 bg-black/25 px-2.5 py-0.5 text-[10px] font-medium text-[#d7e5dd]">
                {format}
              </span>
            )}
            <span className="font-stat inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-black/25 px-2.5 py-0.5 text-[10px] font-medium text-[#d7f5e4]">
              <Clock className="h-3 w-3 text-[#7ae5a8]" />
              {liveClockStr}
            </span>
            {compactScore && (
              <span className="font-stat rounded-full border border-white/25 bg-black/35 px-2.5 py-0.5 text-[10px] font-bold text-white">
                {compactScore}
              </span>
            )}
          </div>

          {/* Big Match Title */}
          <h1 className="mt-3.5 max-w-2xl break-words font-display text-2xl font-extrabold leading-tight tracking-tight text-white sm:mt-4 sm:text-5xl">
            <span>{teams.batting.name || teams.batting.code}</span>{' '}
            <span className="font-semibold text-[#7da38e]">vs</span>{' '}
            <span>{teams.bowling.name || teams.bowling.code}</span>
          </h1>

          {/* Tournament & Venue */}
          <p className="mt-2 max-w-xl text-xs text-[#b5cbbc] sm:text-sm">
            {match.series}
            {match.venue && match.venue !== match.series ? ` · ${match.venue}` : ''}
          </p>
          {matchTimingLabel && (
            <p className="font-stat mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#8ee6b4]">
              <Clock className="h-3 w-3" />
              <span>{matchTimingLabel}</span>
            </p>
          )}

          {/* Side-by-Side Scores Row */}
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4 sm:mt-6 sm:gap-9">
            {/* Primary Team */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
              <TeamLogo
                team={teams.batting}
                size="lg"
                className="!h-10 !w-10 !border-white/25 !bg-white/10 sm:!h-12 sm:!w-12"
              />
              <div>
                <p className="font-stat text-[11px] font-medium text-[#b5cbbc]">
                  {teams.batting.code}{' '}
                  {teams.batting.overs && teams.batting.overs !== '0.0'
                    ? `(${teams.batting.overs} ov)`
                    : ''}
                </p>
                <p
                  key={flashKey}
                  className={`font-score text-2xl font-extrabold leading-tight text-white sm:text-4xl ${flashKey > 0 ? 'score-flash' : ''
                    }`}
                >
                  {teams.batting.score}
                </p>
              </div>
            </div>

            {/* Second Team */}
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
              <TeamLogo
                team={teams.bowling}
                size="lg"
                className="!h-10 !w-10 !border-white/25 !bg-white/10 sm:!h-12 sm:!w-12"
              />
              <div>
                <p className="font-stat text-[11px] font-medium text-[#b5cbbc]">
                  {teams.bowling.code}{' '}
                  {teams.bowling.overs && teams.bowling.overs !== '0.0'
                    ? `(${teams.bowling.overs} ov)`
                    : ''}
                </p>
                <p className="font-score text-2xl font-extrabold leading-tight text-[#e3ede7] sm:text-4xl">
                  {teams.bowling.score}
                </p>
              </div>
            </div>
          </div>

          {/* Chase Equation + White "View scorecard →" CTA */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <p className="text-xs font-semibold text-[#7ae5a8] sm:text-sm">
              {winnerTeam && winMargin ? `${winnerTeam} won by ${winMargin}` : chaseText}
            </p>
            {onViewScorecard && (
              <button
                type="button"
                onClick={onViewScorecard}
                className="kb-sheen-btn kb-btn-press group inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-[#0b2217] shadow-sm hover:bg-[#edf5f0] sm:text-sm"
              >
                <span>View scorecard</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clean Compact Telemetry Strip below Hero (Adapts automatically to Light & Dark modes) */}
      {(crrVal > 0 || rrrVal > 0 || target || showCaptainsStrip || showPlayingNow) && (
        <div className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-stretch gap-3 sm:gap-5">
              {crrVal > 0 && (
                <div className="min-w-[74px] rounded-xl border border-navy-800 bg-navy-850/70 px-3 py-2">
                  <p className="font-stat text-[10px] font-semibold uppercase tracking-[0.12em] text-[#61746a] dark:text-[#8ba094]">
                    CRR
                  </p>
                  <p className="font-score text-lg font-extrabold leading-tight text-live-500 dark:text-live-400">
                    {crrVal.toFixed(2)}
                  </p>
                </div>
              )}
              {rrrVal > 0 && (
                <div className="min-w-[74px] rounded-xl border border-navy-800 bg-navy-850/70 px-3 py-2">
                  <p className="font-stat text-[10px] font-semibold uppercase tracking-[0.12em] text-[#61746a] dark:text-[#8ba094]">
                    RRR
                  </p>
                  <p className="font-score text-lg font-extrabold leading-tight text-amber-glow">
                    {rrrVal.toFixed(2)}
                  </p>
                </div>
              )}
              {target && (
                <div className="min-w-[74px] rounded-xl border border-navy-800 bg-navy-850/70 px-3 py-2">
                  <p className="font-stat text-[10px] font-semibold uppercase tracking-[0.12em] text-[#61746a] dark:text-[#8ba094]">
                    Target
                  </p>
                  <p className="font-score text-lg font-extrabold leading-tight text-ink">
                    {target}
                  </p>
                </div>
              )}
            </div>

            {showPlayingNow && (
              <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs">
                <span className="font-stat text-[10px] font-semibold uppercase tracking-wider text-live-500">
                  At crease
                </span>
                {activeBatters.map((b) => (
                  <span key={b.name} className="inline-flex items-center gap-1.5 whitespace-nowrap text-[#3f5248] dark:text-[#c7d6cc]">
                    <PlayerAvatar name={b.name} size="sm" ringClass="border-live-500/60" />
                    <span className="font-stat">
                      <strong className="font-sans font-semibold text-ink">
                        {b.name}
                        {b.onStrike && <span className="text-live-500">*</span>}
                      </strong>{' '}
                      {b.runs}({b.balls})
                    </span>
                  </span>
                ))}
                {activeBowler?.name && (
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-amber-glow">
                    <PlayerAvatar name={activeBowler.name} size="sm" ringClass="border-amber-glow/60" />
                    <span className="font-stat">
                      {activeBowler.name} {activeBowler.wickets}/{activeBowler.runs}
                    </span>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Key Players Row */}
          {showCaptainsStrip && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-navy-800 pt-3">
              {keyBatPlayer && (
                <div className="flex items-center gap-2.5">
                  <PlayerAvatar src={keyBatPlayer.playerImg} name={keyBatPlayer.name} size="sm" />
                  <div>
                    <p className="text-xs font-semibold text-ink">{keyBatPlayer.name}</p>
                    <p className="text-[10px] text-[#61746a]">{teams.batting.code} · {keyBatPlayer.role || 'Key Player'}</p>
                  </div>
                </div>
              )}
              {keyBowlPlayer && (
                <div className="flex items-center gap-2.5 text-right">
                  <div>
                    <p className="text-xs font-semibold text-ink">{keyBowlPlayer.name}</p>
                    <p className="text-[10px] text-[#61746a]">{teams.bowling.code} · {keyBowlPlayer.role || 'Key Player'}</p>
                  </div>
                  <PlayerAvatar src={keyBowlPlayer.playerImg} name={keyBowlPlayer.name} size="sm" />
                </div>
              )}
            </div>
          )}

          {hasBallStream && lastEvent && (
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-navy-800 pt-3 text-xs">
              <p className="truncate text-[#3f5248] dark:text-[#b5cbbc]">{lastEvent.subtitle}</p>
              <span className="font-stat shrink-0 font-bold text-amber-glow">{lastEvent.title}</span>
            </div>
          )}

          {hasBallStream && thisOver && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-navy-800 pt-3">
              <div className="flex items-center gap-1.5">
                <span className="font-stat mr-1 text-[11px] text-[#61746a]">OV {thisOver.number}</span>
                {thisOver.slots.map((slot, idx) =>
                  slot ? (
                    <BallBadge key={idx} label={slot.label} kind={slot.kind} size="sm" />
                  ) : (
                    <span key={idx} className="h-6 w-6 rounded-full border border-dashed border-navy-700" />
                  )
                )}
              </div>
              <div className="flex items-center gap-1">
                {lastEightBalls.map((ball) => (
                  <BallBadge key={ball.seq} label={ball.label} kind={ball.kind} size="sm" />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
