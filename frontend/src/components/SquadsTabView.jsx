import { useMemo, useState } from 'react';
import { Calendar, MapPin, RefreshCw, Trophy } from 'lucide-react';
import { TEAMS_META } from '../data/teamsData.js';
import { TeamLogo } from './MatchBadges.jsx';
import { usePlayerPhotos } from '../hooks/usePlayerPhotos.js';
import { fetchMatchById } from '../services/api.js';

const getInitials = (name = '') =>
  name
    .replace(/[^a-zA-Z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

const JERSEY_GRADIENTS = [
  'bg-gradient-to-br from-[#0f5c36] to-[#1d8550] text-white',
  'bg-gradient-to-br from-[#1d5d8c] to-[#2e7fb8] text-white',
  'bg-gradient-to-br from-[#8c5a13] to-[#c48221] text-white',
  'bg-gradient-to-br from-[#7c2626] to-[#b53a3a] text-white',
  'bg-gradient-to-br from-[#2d4356] to-[#466278] text-white',
];

const getJerseyColor = (name = '') => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % JERSEY_GRADIENTS.length;
  }
  return JERSEY_GRADIENTS[Math.abs(hash)];
};

const normalizeName = (name = '') =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function PlayerAvatar({ src, name = '', size = 'sm', ringClass = 'border-white/25' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const autoPhoto = usePlayerPhotos(src ? [] : [name])(name);
  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-[10px]'
      : size === 'lg'
        ? 'h-12 w-12 text-xs'
        : 'h-10 w-10 text-[11px]';

  const cleanSrc =
    src && !/icon512\.png$/i.test(src) ? src : autoPhoto || '';

  if (!cleanSrc || imgFailed) {
    return (
      <div
        className={`kb-keep-white flex shrink-0 items-center justify-center rounded-full border-2 font-display font-extrabold tracking-tight shadow-sm ${sizeClass} ${getJerseyColor(name)} ${ringClass}`}
        aria-label={name}
        title={name}
      >
        {getInitials(name) || 'PL'}
      </div>
    );
  }

  return (
    <img
      src={cleanSrc}
      alt={name}
      title={name}
      loading="lazy"
      onError={() => setImgFailed(true)}
      className={`shrink-0 rounded-full border-2 bg-navy-850 object-cover object-top shadow-sm ${sizeClass} ${ringClass}`}
    />
  );
}

export function CaptainAvatar({ teamCode, size = 'md' }) {
  const meta = TEAMS_META[teamCode];
  if (!meta) return null;
  const ringClass =
    teamCode === 'IND' ? 'border-[#3a7bd5]/70' : 'border-[#d9a520]/70';

  return (
    <PlayerAvatar
      src={meta.captainPhoto}
      name={meta.captain}
      size={size}
      ringClass={ringClass}
    />
  );
}

function getDemoPlayerStatus(player, teamCode, liveMatch) {
  if (!liveMatch) return { label: '', tone: '' };
  const isBattingTeam = liveMatch.battingTeam?.code === teamCode;
  const isBowlingTeam = liveMatch.bowlingTeam?.code === teamCode;

  if (isBattingTeam) {
    const active = (liveMatch.activeBatters || []).find((b) => b.name === player.name);
    if (active) {
      return {
        label: active.onStrike
          ? `Batting* ${active.runs}(${active.balls})`
          : `Batting ${active.runs}(${active.balls})`,
        tone: active.onStrike
          ? 'bg-live-500/15 text-live-400 border-live-500/35'
          : 'bg-pitch-500/15 text-pitch-400 border-pitch-500/35',
        isPlayingNow: true,
      };
    }

    const done = (liveMatch.allBatters || []).find((b) => b.name === player.name);
    if (done && done.isOut) {
      return {
        label: `Out ${done.runs}(${done.balls})`,
        tone: 'bg-navy-800 text-slate-400 border-navy-700',
      };
    }

    return {
      label: 'Yet to bat',
      tone: 'bg-navy-850 text-slate-500 border-navy-800',
    };
  }

  if (isBowlingTeam) {
    if (liveMatch.activeBowler?.name === player.name) {
      const bw = liveMatch.activeBowler;
      return {
        label: `Bowling ${bw.wickets}/${bw.runs} (${bw.overs})`,
        tone: 'bg-pitch-500/15 text-pitch-400 border-pitch-500/35',
        isPlayingNow: true,
      };
    }

    const bowled = (liveMatch.allBowlers || []).find((bw) => bw.name === player.name);
    if (bowled && bowled.legalBalls > 0) {
      return {
        label: `${bowled.wickets}/${bowled.runs} (${bowled.overs})`,
        tone: 'bg-navy-800 text-slate-300 border-navy-700',
      };
    }

    return {
      label: 'In field',
      tone: 'bg-navy-850 text-slate-500 border-navy-800',
    };
  }

  return { label: '', tone: '' };
}

function buildRealStatsIndex(liveMatch) {
  const batByName = new Map();
  const bowlByName = new Map();
  const imgByName = new Map();

  for (const team of liveMatch?.squads || []) {
    for (const p of team.players || []) {
      if (p.playerImg) {
        imgByName.set(normalizeName(p.name), p.playerImg);
      }
    }
  }

  for (const inn of liveMatch?.scorecardInnings || []) {
    for (const b of inn.batting || []) {
      batByName.set(normalizeName(b.name), b);
    }
    for (const bw of inn.bowling || []) {
      bowlByName.set(normalizeName(bw.name), bw);
    }
  }

  return { batByName, bowlByName, imgByName };
}

function getRealPlayerStatus(player, batByName, bowlByName) {
  const key = normalizeName(player.name);
  const bat = batByName.get(key);
  const bowl = bowlByName.get(key);

  if (bat && bat.isBatting && !bat.isOut) {
    return {
      label: `Batting ${bat.runs}(${bat.balls})`,
      tone: 'bg-live-500/15 text-live-400 border-live-500/35',
      isPlayingNow: true,
      subStat: `${bat.fours}×4 · ${bat.sixes}×6 · SR ${Number(bat.sr || 0).toFixed(0)}`,
    };
  }

  if (bat && bat.isOut) {
    return {
      label: `${bat.runs}(${bat.balls})`,
      tone: 'bg-navy-800 text-slate-300 border-navy-700',
      subStat: bowl ? `Bowl ${bowl.wickets}/${bowl.runs} (${bowl.overs})` : '',
    };
  }

  if (bowl) {
    return {
      label: `${bowl.wickets}/${bowl.runs} (${bowl.overs})`,
      tone: 'bg-pitch-500/15 text-pitch-400 border-pitch-500/35',
      isPlayingNow: false,
      subStat: `Econ ${Number(bowl.econ || 0).toFixed(1)}`,
    };
  }

  return { label: '', tone: '', subStat: '' };
}

function RealSquadsView({ liveMatch, loadingDetails }) {
  const [refreshedMatch, setRefreshedMatch] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkNote, setCheckNote] = useState('');
  const [selectedTeamIdx, setSelectedTeamIdx] = useState(0);

  const matchData =
    refreshedMatch && refreshedMatch.matchId === liveMatch?.matchId
      ? { ...liveMatch, ...refreshedMatch }
      : liveMatch;

  const squads = Array.isArray(matchData?.squads) ? matchData.squads : [];
  const activeBatters = Array.isArray(matchData?.activeBatters) ? matchData.activeBatters : [];
  const activeBowler = matchData?.activeBowler || null;
  const scorecardInnings = Array.isArray(matchData?.scorecardInnings) ? matchData.scorecardInnings : [];
  const latestInningLabel = scorecardInnings[scorecardInnings.length - 1]?.inning || '';

  const { batByName, bowlByName, imgByName } = useMemo(
    () => buildRealStatsIndex(matchData),
    [matchData]
  );

  // If CricketData gave scorecard batters/bowlers but no squad list yet, still build a players list
  const derivedHasPlayers =
    activeBatters.length > 0 ||
    (matchData?.allBatters?.length || 0) > 0 ||
    (matchData?.allBowlers?.length || 0) > 0;

  const handleCheckLineup = async () => {
    if (!matchData?.matchId || checking) return;
    setChecking(true);
    setCheckNote('');
    try {
      const { data } = await fetchMatchById(matchData.matchId);
      const next = data?.match;
      if (next) {
        setRefreshedMatch(next);
        const hasNow =
          (next.squads?.length || 0) > 0 ||
          (next.allBatters?.length || 0) > 0 ||
          (next.allBowlers?.length || 0) > 0;
        if (!hasNow) {
          setCheckNote('Lineup is not published yet. Check back closer to match time.');
        }
      }
    } catch {
      setCheckNote('Unable to check lineup right now. Please try again shortly.');
    } finally {
      setChecking(false);
    }
  };

  if (loadingDetails && squads.length === 0 && !derivedHasPlayers) {
    return (
      <div className="space-y-3">
        <div className="h-24 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
        <div className="grid gap-3 md:grid-cols-2">
          <div className="h-56 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
          <div className="h-56 animate-pulse rounded-xl border border-navy-800 bg-navy-900" />
        </div>
      </div>
    );
  }

  if (squads.length === 0 && !derivedHasPlayers) {
    const batTeam = matchData?.battingTeam || { code: 'T1', name: 'Team 1' };
    const bowlTeam = matchData?.bowlingTeam || { code: 'T2', name: 'Team 2' };
    const inn2 = matchData?.firstInningsSummary;
    const startLabel = matchData?.startTime
      ? new Date(matchData.startTime).toLocaleString('en-GB', {
          day: 'numeric',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <div className="animate-slide-up flex flex-col gap-4 lg:flex-1">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-3 rounded-xl border border-navy-750 bg-navy-900 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <TeamLogo team={batTeam} size="lg" className="!rounded-md" />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold tracking-wide text-ink">{batTeam.name}</p>
                <p className="font-stat text-[10px] uppercase tracking-wider text-[#61746a] dark:text-[#8ba094]">{batTeam.code}</p>
              </div>
            </div>
            <span className="font-score shrink-0 text-2xl font-extrabold text-ink">
              {matchData?.status === 'upcoming'
                ? '—'
                : `${matchData?.runs ?? 0}/${matchData?.wickets ?? 0}`}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-navy-750 bg-navy-900 p-4">
            <div className="flex min-w-0 items-center gap-3">
              <TeamLogo team={bowlTeam} size="lg" className="!rounded-md" />
              <div className="min-w-0">
                <p className="truncate font-display text-lg font-bold tracking-wide text-ink">{bowlTeam.name}</p>
                <p className="font-stat text-[10px] uppercase tracking-wider text-[#61746a] dark:text-[#8ba094]">{bowlTeam.code}</p>
              </div>
            </div>
            <span className="font-score shrink-0 text-2xl font-extrabold text-[#3f5248] dark:text-[#c6cccc]">
              {inn2 && (inn2.runs > 0 || inn2.wickets > 0)
                ? `${inn2.runs}/${inn2.wickets}`
                : 'Yet to bat'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-navy-750 bg-navy-900 p-5 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-display text-base font-bold text-ink">
                Official playing XI not available yet
              </p>
              <p className="mt-1 max-w-md text-xs text-[#61746a] dark:text-[#8ba094]">
                {matchData?.status === 'upcoming'
                  ? 'Team sheets are usually released after the toss.'
                  : 'Player-by-player sheet has not been supplied for this fixture yet.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCheckLineup}
              disabled={checking}
              className="kb-btn-press inline-flex items-center gap-1.5 rounded-xl border border-navy-700 bg-navy-850 px-3 py-2 text-xs font-semibold text-ink transition-colors hover:border-live-500 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Checking…' : 'Check lineup'}
            </button>
          </div>

          {checkNote && (
            <p className="mt-3 rounded-lg border border-navy-800 bg-navy-850/70 px-3 py-2 text-[11px] text-[#61746a] dark:text-[#9db0a5]">
              {checkNote}
            </p>
          )}

          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-navy-800 pt-3 text-xs text-[#61746a] dark:text-[#9db0a5]">
            {(matchData?.tournament || matchData?.series) && (
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5 text-amber-glow" />
                {matchData.tournament || matchData.series}
              </span>
            )}
            {matchData?.venue && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5" />
                {matchData.venue}
              </span>
            )}
            {startLabel && (
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-3.5 w-3.5" />
                {startLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="animate-slide-up flex flex-col gap-4 lg:min-h-0 lg:flex-1">

      {/* Currently Playing Now (at the crease + current bowler) */}
      {(activeBatters.length > 0 || activeBowler?.name) && (
        <section className="border border-navy-750 bg-navy-900">
          <div className="flex items-center justify-between border-b border-navy-800 bg-navy-850 px-4 py-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-white">
              Playing Right Now
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-live-400">
              <span className="live-dot h-1.5 w-1.5 rounded-full bg-live-500" />
              On Field
            </span>
          </div>

          <div className="grid gap-3 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {activeBatters.map((b) => (
              <div
                key={b.name}
                className="flex items-center justify-between gap-2.5 rounded-lg border border-live-500/30 bg-live-500/5 p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <PlayerAvatar
                    src={imgByName.get(normalizeName(b.name))}
                    name={b.name}
                    size="md"
                    ringClass="border-live-500/60"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {b.name}
                      {b.onStrike && <span className="ml-0.5 text-live-400">*</span>}
                    </p>
                    <p className="text-[10px] text-live-400">Batting now</p>
                  </div>
                </div>
                <div className="tabular-nums shrink-0 text-right">
                  <p className="text-sm font-extrabold text-white">
                    {b.runs}
                    <span className="ml-0.5 text-[11px] font-normal text-slate-400">
                      ({b.balls})
                    </span>
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {b.fours}×4 · {b.sixes}×6
                  </p>
                </div>
              </div>
            ))}

            {activeBowler?.name && (
              <div className="flex items-center justify-between gap-2.5 rounded-lg border border-pitch-500/30 bg-pitch-500/5 p-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <PlayerAvatar
                    src={imgByName.get(normalizeName(activeBowler.name))}
                    name={activeBowler.name}
                    size="md"
                    ringClass="border-pitch-500/60"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-white">
                      {activeBowler.name}
                    </p>
                    <p className="text-[10px] text-pitch-400">Bowling</p>
                  </div>
                </div>
                <div className="tabular-nums shrink-0 text-right">
                  <p className="text-sm font-extrabold text-white">
                    {activeBowler.wickets}/{activeBowler.runs}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {activeBowler.overs} ov
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Both Teams Full Squads with Photos & Live Runs */}
      {squads.length === 0 && derivedHasPlayers && (
        <div className="grid gap-4 md:grid-cols-2 lg:min-h-0 lg:flex-1">
          <section className="flex flex-col border border-navy-750 bg-navy-900">
            <div className="flex items-center justify-between border-b border-navy-800 bg-navy-850 px-4 py-2.5">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                {latestInningLabel ? `${latestInningLabel} · Batting` : 'Batters Featured'}
              </h2>
              <span className="font-stat text-[10px] text-[#61746a] dark:text-[#8b9494]">
                {matchData?.allBatters?.length || 0} players
              </span>
            </div>
            <div className="divide-y divide-navy-800">
              {(matchData?.allBatters || []).map((b) => {
                const isNotOut = !b.isOut;
                return (
                  <div
                    key={b.name}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                      isNotOut ? 'bg-live-500/5' : ''
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar
                        name={b.name}
                        size="sm"
                        ringClass={isNotOut ? 'border-live-500/70' : 'border-navy-700'}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">
                          {b.name}
                          {isNotOut && <span className="ml-1 text-live-500">*</span>}
                        </p>
                        <p className="truncate text-[10px] text-[#61746a] dark:text-[#8b9494]">
                          {b.dismissal || (isNotOut ? 'batting' : 'out')}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <span
                        className={`font-stat inline-block rounded px-2 py-0.5 text-[10px] font-semibold ${
                          isNotOut
                            ? 'border border-live-500/35 bg-live-500/15 text-live-500'
                            : 'bg-navy-800 text-[#3f5248] dark:text-[#c6cccc]'
                        }`}
                      >
                        {b.runs}({b.balls})
                      </span>
                      <p className="font-stat mt-0.5 text-[9px] text-[#61746a] dark:text-[#6b7475]">
                        {b.fours}×4 · {b.sixes}×6 · SR {Number(b.sr || 0).toFixed(0)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="flex flex-col border border-navy-750 bg-navy-900">
            <div className="flex items-center justify-between border-b border-navy-800 bg-navy-850 px-4 py-2.5">
              <h2 className="font-display text-sm font-bold uppercase tracking-wider text-ink">
                {latestInningLabel ? `${latestInningLabel} · Bowling` : 'Bowlers Featured'}
              </h2>
              <span className="font-stat text-[10px] text-[#61746a] dark:text-[#8b9494]">
                {matchData?.allBowlers?.length || 0} players
              </span>
            </div>
            <div className="divide-y divide-navy-800">
              {(matchData?.allBowlers || []).map((bw) => (
                <div
                  key={bw.name}
                  className="flex items-center justify-between gap-2 px-3.5 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar name={bw.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-ink">
                        {bw.name}
                      </p>
                      <p className="font-stat text-[10px] text-[#61746a] dark:text-[#8b9494]">
                        {bw.overs} ov · {bw.maidens} m
                      </p>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-stat inline-block rounded border border-pitch-500/35 bg-pitch-500/15 px-2 py-0.5 text-[10px] font-semibold text-pitch-400">
                      {bw.wickets}/{bw.runs}
                    </span>
                    <p className="font-stat mt-0.5 text-[9px] text-[#61746a] dark:text-[#6b7475]">
                      Econ {Number(bw.econ || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {squads.length > 0 && (
        <>
          <div className="grid grid-cols-2 gap-2 md:hidden">
            {squads.slice(0, 2).map((team, idx) => (
              <button
                key={team.teamName || idx}
                type="button"
                onClick={() => setSelectedTeamIdx(idx)}
                className={`truncate rounded-lg border px-2 py-2 text-xs font-semibold transition-colors ${
                  selectedTeamIdx === idx
                    ? 'border-live-500 bg-navy-850 text-white'
                    : 'border-navy-750 bg-navy-900 text-slate-400'
                }`}
              >
                {team.shortname || team.teamName} ({team.players?.length || 0})
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:min-h-0 lg:flex-1">
            {squads.map((team, idx) => {
              const isVisibleMobile = selectedTeamIdx === idx;
              return (
                <section
                  key={team.teamName || idx}
                  className={`flex flex-col border border-navy-750 bg-navy-900 ${
                    isVisibleMobile ? 'block' : 'hidden md:flex'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 border-b border-navy-800 bg-navy-850 px-4 py-2.5">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamLogo
                        team={{
                          code: team.shortname || 'T',
                          name: team.teamName,
                          logoUrl: team.img,
                        }}
                        size="sm"
                      />
                      <h2 className="truncate text-xs font-bold uppercase tracking-wider text-white">
                        {team.teamName}
                      </h2>
                    </div>
                    <span className="tabular-nums shrink-0 text-[11px] text-slate-400">
                      {team.players?.length || 0} players
                    </span>
                  </div>

                  <div className="divide-y divide-navy-800">
                    {(team.players || []).map((player, pIdx) => {
                      const status = getRealPlayerStatus(player, batByName, bowlByName);
                      return (
                        <div
                          key={player.id || `${player.name}-${pIdx}`}
                          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                            status.isPlayingNow ? 'bg-live-500/5' : ''
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <PlayerAvatar
                              src={player.playerImg}
                              name={player.name}
                              size="sm"
                              ringClass={
                                status.isPlayingNow
                                  ? 'border-live-500/70'
                                  : 'border-navy-700'
                              }
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-slate-100">
                                {player.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {[player.role, player.battingStyle]
                                  .filter(Boolean)
                                  .join(' · ') || 'Player'}
                              </p>
                            </div>
                          </div>

                          {status.label && (
                            <div className="shrink-0 text-right">
                              <span
                                className={`tabular-nums inline-block rounded border px-2 py-0.5 text-[10px] font-semibold ${status.tone}`}
                              >
                                {status.label}
                              </span>
                              {status.subStat && (
                                <p className="tabular-nums mt-0.5 text-[9px] text-slate-500">
                                  {status.subStat}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default function SquadsTabView({ liveMatch, loadingDetails = false }) {
  const [selectedTeam, setSelectedTeam] = useState('IND');

  if (liveMatch && !liveMatch.isDemo) {
    return (
      <RealSquadsView
        liveMatch={liveMatch}
        loadingDetails={loadingDetails}
      />
    );
  }

  const teamCodes = ['IND', 'AUS'];

  return (
    <div className="animate-slide-up flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      {/* Captain Comparison Header */}
      <div className="grid grid-cols-2 gap-3">
        {teamCodes.map((code) => {
          const meta = TEAMS_META[code];
          const isBatting = liveMatch?.battingTeam?.code === code;
          return (
            <div
              key={code}
              className="flex items-center gap-3 border border-navy-750 bg-navy-900 p-3"
            >
              <CaptainAvatar teamCode={code} size="lg" />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase text-slate-400">
                    {code}
                  </span>
                  {isBatting && (
                    <span className="h-1.5 w-1.5 rounded-full bg-live-500" title="Batting" />
                  )}
                </div>
                <p className="truncate text-sm font-bold text-white">{meta.captain}</p>
                <p className="text-[11px] text-amber-glow">Captain (C)</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile team toggle */}
      <div className="grid grid-cols-2 gap-2 md:hidden">
        {teamCodes.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => setSelectedTeam(code)}
            className={`rounded-lg border py-2 text-xs font-semibold transition-colors ${
              selectedTeam === code
                ? 'border-live-500 bg-navy-850 text-white'
                : 'border-navy-750 bg-navy-900 text-slate-400'
            }`}
          >
            {TEAMS_META[code].name} XI
          </button>
        ))}
      </div>

      {/* Playing XI Lists (side-by-side on tablet/desktop, toggled on phone) */}
      <div className="grid gap-4 md:grid-cols-2 lg:min-h-0 lg:flex-1">
        {teamCodes.map((code) => {
          const meta = TEAMS_META[code];
          const isVisibleMobile = selectedTeam === code;
          return (
            <section
              key={code}
              className={`flex flex-col border border-navy-750 bg-navy-900 ${
                isVisibleMobile ? 'block' : 'hidden md:flex'
              }`}
            >
              <div className="flex items-center justify-between border-b border-navy-800 bg-navy-850 px-4 py-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-white">
                  {meta.name} Playing XI
                </h2>
                <span className="text-[11px] text-slate-400">
                  {liveMatch?.battingTeam?.code === code ? 'Batting' : 'Bowling'}
                </span>
              </div>

              <div className="divide-y divide-navy-800">
                {meta.players.map((player) => {
                  const status = getDemoPlayerStatus(player, code, liveMatch);
                  return (
                    <div
                      key={player.name}
                      className={`flex items-center justify-between gap-2 px-3.5 py-2.5 ${
                        status.isPlayingNow ? 'bg-navy-850/90' : ''
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {player.isCaptain ? (
                          <CaptainAvatar teamCode={code} size="sm" />
                        ) : (
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-800 text-[10px] font-bold text-slate-300">
                            {getInitials(player.name)}
                          </span>
                        )}
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-100">
                            {player.name}
                            {player.isCaptain && (
                              <span className="ml-1 text-[10px] font-bold text-amber-glow">
                                (C)
                              </span>
                            )}
                            {player.isWK && (
                              <span className="ml-1 text-[10px] text-slate-400">
                                (WK)
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-slate-500">{player.role}</p>
                        </div>
                      </div>

                      {status.label && (
                        <span
                          className={`tabular-nums shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold ${status.tone}`}
                        >
                          {status.label}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
