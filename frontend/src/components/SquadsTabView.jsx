import { useState } from 'react';
import { TEAMS_META } from '../data/teamsData.js';

const getInitials = (name = '') =>
  name
    .replace(/[^a-zA-Z\s]/g, '')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export function CaptainAvatar({ teamCode, size = 'md' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = TEAMS_META[teamCode];
  if (!meta) return null;

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8'
      : size === 'lg'
        ? 'h-12 w-12'
        : 'h-10 w-10';

  const ringClass =
    teamCode === 'IND' ? 'border-[#3a7bd5]/70' : 'border-[#d9a520]/70';

  if (imgFailed) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-full border-2 bg-navy-750 text-[11px] font-bold text-white ${sizeClass} ${ringClass}`}
      >
        {getInitials(meta.captain)}
      </div>
    );
  }

  return (
    <img
      src={meta.captainPhoto}
      alt={`${meta.name} captain ${meta.captain}`}
      onError={() => setImgFailed(true)}
      className={`shrink-0 rounded-full border-2 bg-navy-850 object-cover object-top ${sizeClass} ${ringClass}`}
    />
  );
}

function getLivePlayerStatus(player, teamCode, liveMatch) {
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

export default function SquadsTabView({ liveMatch }) {
  const [selectedTeam, setSelectedTeam] = useState('IND');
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
              className="flex items-center gap-3 rounded-xl border border-navy-750 bg-navy-900 p-3"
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
              className={`flex flex-col overflow-hidden rounded-xl border border-navy-750 bg-navy-900 ${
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
                  const status = getLivePlayerStatus(player, code, liveMatch);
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
