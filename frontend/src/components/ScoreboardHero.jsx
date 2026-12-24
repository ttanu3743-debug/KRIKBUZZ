import { Link } from 'react-router-dom';
import { BallBadge, TeamEmblem } from './MatchBadges.jsx';
import { CaptainAvatar } from './SquadsTabView.jsx';
import { TEAMS_META } from '../data/teamsData.js';

export default function ScoreboardHero({ match }) {
  const {
    teams,
    crr,
    rrr,
    target,
    chaseText,
    winProbability,
    lastEvent,
    thisOver,
    lastEightBalls,
    activeBatters = [],
    activeBowler,
  } = match;

  const batCapMeta = TEAMS_META[teams.batting.code];
  const bowlCapMeta = TEAMS_META[teams.bowling.code];

  const lastTagColor =
    lastEvent.kind === 'wicket'
      ? 'bg-wicket-500 text-white'
      : lastEvent.kind === 'six'
        ? 'bg-live-500 text-white'
        : lastEvent.kind === 'four'
          ? 'bg-pitch-500 text-white'
          : 'bg-navy-750 text-slate-200';

  return (
    <section
      aria-label="Live match scoreboard"
      className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900"
    >
      {/* Match context strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 px-4 py-2.5 text-xs">
        <div className="min-w-0 truncate text-slate-400">
          <span className="font-semibold text-slate-200">{match.series}</span>
          <span className="mx-1.5 hidden text-navy-600 sm:inline">·</span>
          <span className="hidden sm:inline">{match.venue}</span>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to="/matches"
            className="text-[11px] font-medium text-pitch-400 hover:underline"
          >
            All matches
          </Link>
          <span className="inline-flex items-center gap-1.5 font-semibold text-wicket-400">
            <span className="live-dot h-2 w-2 rounded-full bg-wicket-500" />
            {match.statusLabel === 'LIVE' ? 'LIVE' : 'PREVIEW'}
          </span>
        </div>
      </div>

      {/* Main broadcast score row */}
      <div className="px-4 py-4 sm:px-5 sm:py-5">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          {/* Batting team */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3.5">
            <TeamEmblem code={teams.batting.code} size="lg" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-200 sm:text-sm">
                  {teams.batting.name || teams.batting.code}
                </span>
                <span
                  className="h-1.5 w-1.5 rounded-full bg-live-500"
                  title="Currently batting"
                />
              </div>
              <p className="tabular-nums font-display text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                {teams.batting.score}
              </p>
              <p className="tabular-nums text-[11px] text-slate-400 sm:text-xs">
                {teams.batting.overs} overs
              </p>
            </div>
          </div>

          <span className="text-[11px] font-semibold uppercase text-slate-500">vs</span>

          {/* Bowling / 1st innings team */}
          <div className="flex min-w-0 items-center justify-end gap-2.5 text-right sm:gap-3.5">
            <div className="min-w-0">
              <span className="block truncate text-xs font-bold text-slate-300 sm:text-sm">
                {teams.bowling.name || teams.bowling.code}
              </span>
              <p className="tabular-nums font-display text-2xl font-extrabold leading-tight text-slate-300 sm:text-3xl">
                {teams.bowling.score}
              </p>
              <p className="tabular-nums text-[11px] text-slate-500 sm:text-xs">
                {teams.bowling.overs} overs
              </p>
            </div>
            <TeamEmblem code={teams.bowling.code} size="lg" />
          </div>
        </div>

        {/* Status / equation row */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-navy-800 pt-3 text-xs">
          <p className="font-medium text-amber-glow">{chaseText}</p>
          <div className="tabular-nums flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
            <span>
              CRR <strong className="ml-0.5 text-slate-100">{Number(crr || 0).toFixed(2)}</strong>
            </span>
            <span className="text-navy-700">|</span>
            <span>
              RRR <strong className="ml-0.5 text-slate-100">{Number(rrr || 0).toFixed(2)}</strong>
            </span>
            <span className="text-navy-700">|</span>
            <span>
              Target <strong className="ml-0.5 text-slate-100">{target}</strong>
            </span>
          </div>
        </div>

        {/* Flat last-ball strip */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-lg bg-navy-850 px-3 py-2">
          <p className="line-clamp-2 min-w-0 text-xs text-slate-200 sm:truncate">
            {lastEvent.subtitle}
          </p>
          <span
            className={`shrink-0 rounded px-2 py-0.5 text-[11px] font-bold uppercase ${lastTagColor}`}
          >
            {lastEvent.title}
          </span>
        </div>

        {/* Win probability meter */}
        <div className="mt-4">
          <div className="tabular-nums mb-1.5 flex items-center justify-between text-[11px] font-medium">
            <span className="text-pitch-400">
              {winProbability.battingTeam} {winProbability.battingPct}%
            </span>
            <span className="text-slate-500">Win probability</span>
            <span className="text-amber-glow">
              {winProbability.bowlingPct}% {winProbability.bowlingTeam}
            </span>
          </div>
          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-navy-800">
            <div
              className="h-full bg-pitch-500 transition-all duration-500"
              style={{ width: `${winProbability.battingPct}%` }}
            />
            <div
              className="h-full bg-amber-glow transition-all duration-500"
              style={{ width: `${winProbability.bowlingPct}%` }}
            />
          </div>
        </div>

        {/* This Over + Recent balls */}
        <div className="mt-4 grid gap-2 border-t border-navy-800 pt-3.5 md:grid-cols-2">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-navy-850 px-3 py-2">
            <span className="tabular-nums text-[11px] font-semibold text-slate-400">
              Over {thisOver.number}
            </span>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {thisOver.slots.map((slot, idx) =>
                slot ? (
                  <BallBadge key={idx} label={slot.label} kind={slot.kind} size="sm" />
                ) : (
                  <span
                    key={idx}
                    className="h-6 w-6 rounded-full border border-dashed border-navy-600"
                    aria-label="Upcoming ball"
                  />
                )
              )}
            </div>
            <span className="tabular-nums text-xs font-bold text-slate-200">
              {thisOver.runsSoFar} runs
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-lg bg-navy-850 px-3 py-2">
            <span className="shrink-0 text-[11px] font-semibold text-slate-400">
              Recent
            </span>
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {lastEightBalls.map((ball) => (
                <BallBadge key={ball.seq} label={ball.label} kind={ball.kind} size="sm" />
              ))}
            </div>
          </div>
        </div>

        {/* Team Captains & Playing Now Strip */}
        <div className="mt-3 grid gap-2 border-t border-navy-800 pt-3 sm:grid-cols-2">
          {/* Captains */}
          <div className="flex items-center justify-between gap-3 rounded-lg bg-navy-850 px-3 py-2">
            {batCapMeta && (
              <div className="flex min-w-0 items-center gap-2">
                <CaptainAvatar teamCode={teams.batting.code} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {batCapMeta.captain}
                  </p>
                  <p className="text-[10px] text-amber-glow">
                    {teams.batting.code} Captain
                  </p>
                </div>
              </div>
            )}
            <span className="h-6 w-px shrink-0 bg-navy-700" />
            {bowlCapMeta && (
              <div className="flex min-w-0 items-center justify-end gap-2 text-right">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-white">
                    {bowlCapMeta.captain}
                  </p>
                  <p className="text-[10px] text-amber-glow">
                    {teams.bowling.code} Captain
                  </p>
                </div>
                <CaptainAvatar teamCode={teams.bowling.code} size="sm" />
              </div>
            )}
          </div>

          {/* Currently Playing (At the Crease + Current Bowler) */}
          <div className="flex flex-col justify-center rounded-lg bg-navy-850 px-3 py-2 text-[11px]">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Playing now
            </span>
            <div className="tabular-nums mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-slate-200">
              {activeBatters.map((b) => (
                <span key={b.name} className="whitespace-nowrap">
                  <strong className="font-semibold text-white">
                    {b.name}
                    {b.onStrike && <span className="text-live-400">*</span>}
                  </strong>{' '}
                  <span className="text-slate-400">
                    {b.runs}({b.balls})
                  </span>
                </span>
              ))}
              {activeBowler?.name && (
                <span className="whitespace-nowrap text-pitch-400">
                  &middot; {activeBowler.name} {activeBowler.wickets}/{activeBowler.runs}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
