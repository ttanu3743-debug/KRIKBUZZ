import { useMemo, useState } from 'react';
import { PlayerAvatar } from './SquadsTabView.jsx';

const normalizeName = (name = '') =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export function ScorecardTabView({ scorecard, squads = [] }) {
  const scorecardInnings = Array.isArray(scorecard?.scorecardInnings)
    ? scorecard.scorecardInnings
    : [];
  const [selectedInnIdx, setSelectedInnIdx] = useState(
    scorecardInnings.length > 0 ? scorecardInnings.length - 1 : 0
  );

  const imgByName = useMemo(() => {
    const map = new Map();
    for (const team of squads || []) {
      for (const p of team.players || []) {
        if (p.playerImg) map.set(normalizeName(p.name), p.playerImg);
      }
    }
    return map;
  }, [squads]);

  const activeInning =
    scorecardInnings.length > 0
      ? scorecardInnings[Math.min(selectedInnIdx, scorecardInnings.length - 1)]
      : null;

  const batting = activeInning
    ? (activeInning.batting || []).map((b) => ({
        name: b.name,
        status: b.dismissal || (b.isOut ? 'out' : 'batting'),
        r: b.runs,
        b: b.balls,
        f: b.fours,
        s: b.sixes,
        sr: b.sr,
        notOut: !b.isOut,
      }))
    : scorecard?.batting || [];

  const bowling = activeInning
    ? (activeInning.bowling || []).map((bw) => ({
        name: bw.name,
        o: bw.overs,
        m: bw.maidens,
        r: bw.runs,
        w: bw.wickets,
        econ: Number(bw.econ || 0).toFixed(2),
      }))
    : scorecard?.bowling || [];

  const extrasText = activeInning
    ? `Extras: ${activeInning.extras?.total || 0} (b ${activeInning.extras?.b || 0}, lb ${activeInning.extras?.lb || 0}, w ${activeInning.extras?.w || 0}, nb ${activeInning.extras?.nb || 0}, p ${activeInning.extras?.p || 0})`
    : scorecard?.extras || '';

  const totalText = activeInning?.totals
    ? `${activeInning.totals.r}/${activeInning.totals.w} (${activeInning.totals.o} ov)`
    : '';

  const inningsSummaries = scorecard?.inningsSummaries || [];

  if (batting.length === 0 && bowling.length === 0) {
    if (inningsSummaries.length > 0) {
      return (
        <div className="animate-slide-up border border-navy-750 bg-navy-900 lg:flex-1">
          <div className="border-b border-navy-800 px-4 py-2.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Innings Summary
            </h2>
          </div>
          <div className="divide-y divide-navy-800">
            {inningsSummaries.map((inn, i) => (
              <div
                key={`${inn.name}-${i}`}
                className="flex items-center justify-between gap-3 px-4 py-3 text-xs"
              >
                <span className="truncate font-semibold text-slate-100">
                  {inn.name || `Innings ${i + 1}`}
                </span>
                <span className="tabular-nums shrink-0 font-bold text-white">
                  {inn.runs}/{inn.wickets}{' '}
                  <span className="font-normal text-slate-400">({inn.overs} ov)</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    return (
      <div className="animate-slide-up border border-dashed border-navy-750 p-6 text-center text-xs text-[#6b7475] lg:flex-1">
        Detailed player scorecard is not supplied by the data feed for this match yet.
      </div>
    );
  }

  return (
    <div className="animate-slide-up flex min-w-0 flex-col gap-4 lg:flex-1">
      {scorecardInnings.length > 1 && (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          {scorecardInnings.map((inn, idx) => (
            <button
              key={`${inn.inning}-${idx}`}
              type="button"
              onClick={() => setSelectedInnIdx(idx)}
              className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                Math.min(selectedInnIdx, scorecardInnings.length - 1) === idx
                  ? 'border-live-500 bg-live-500/15 text-live-400'
                  : 'border-navy-750 bg-navy-900 text-slate-300 hover:border-navy-600'
              }`}
            >
              {inn.inning || `Innings ${idx + 1}`}
            </button>
          ))}
        </div>
      )}

      {/* Batting Table */}
      <div className="min-w-0 overflow-hidden border border-navy-750 bg-navy-900">
        <div className="flex items-center justify-between gap-2 border-b border-navy-800 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Batting {activeInning?.inning ? `· ${activeInning.inning}` : ''}
          </h2>
          {totalText && (
            <span className="tabular-nums text-xs font-bold text-white">{totalText}</span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-navy-800 bg-navy-850 text-[11px] font-medium text-slate-400">
                <th className="px-3 py-2 sm:px-4">Batter</th>
                <th className="px-2 py-2 text-right">R</th>
                <th className="px-2 py-2 text-right">B</th>
                <th className="px-2 py-2 text-right">4s</th>
                <th className="px-2 py-2 text-right">6s</th>
                <th className="px-3 py-2 text-right sm:px-4">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800">
              {batting.map((row) => (
                <tr key={row.name} className="hover:bg-navy-850/50">
                  <td className="px-3 py-2.5 sm:px-4">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        src={imgByName.get(normalizeName(row.name))}
                        name={row.name}
                        size="sm"
                        ringClass={row.notOut ? 'border-live-500/60' : 'border-navy-700'}
                      />
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-slate-100">
                          {row.name}
                          {row.notOut && <span className="ml-0.5 text-live-400">*</span>}
                        </p>
                        <p className="truncate text-[11px] text-slate-500">{row.status}</p>
                      </div>
                    </div>
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right font-bold text-white">
                    {row.r}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {row.b}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {row.f}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {row.s}
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-right text-slate-300 sm:px-4">
                    {Number(row.sr || 0).toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {extrasText && (
          <div className="border-t border-navy-800 bg-navy-850/60 px-4 py-2 text-xs text-slate-400">
            {extrasText}
          </div>
        )}
      </div>

      {/* Bowling Table */}
      <div className="min-w-0 overflow-hidden border border-navy-750 bg-navy-900">
        <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Bowling
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-[13px]">
            <thead>
              <tr className="border-b border-navy-800 bg-navy-850 text-[11px] font-medium text-slate-400">
                <th className="px-3 py-2 sm:px-4">Bowler</th>
                <th className="px-2 py-2 text-right">O</th>
                <th className="px-2 py-2 text-right">M</th>
                <th className="px-2 py-2 text-right">R</th>
                <th className="px-2 py-2 text-right">W</th>
                <th className="px-3 py-2 text-right sm:px-4">Econ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800">
              {bowling.map((row) => (
                <tr key={row.name} className="hover:bg-navy-850/50">
                  <td className="px-3 py-2.5 sm:px-4">
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar
                        src={imgByName.get(normalizeName(row.name))}
                        name={row.name}
                        size="sm"
                      />
                      <span className="font-semibold text-slate-100">{row.name}</span>
                    </div>
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {row.o}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-500">
                    {row.m}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-300">
                    {row.r}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right font-bold text-live-400">
                    {row.w}
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-right text-slate-300 sm:px-4">
                    {row.econ}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const FIELD_POSITIONS = [
  { id: 'wk', label: 'WK', x: 50, y: 78 },
  { id: 'slp', label: 'SL', x: 64, y: 74 },
  { id: 'pnt', label: 'PT', x: 76, y: 52 },
  { id: 'cov', label: 'CV', x: 72, y: 34 },
  { id: 'mid', label: 'MO', x: 60, y: 20 },
  { id: 'mon', label: 'MN', x: 39, y: 20 },
  { id: 'sq', label: 'SLG', x: 24, y: 46 },
  { id: 'lng', label: 'LO', x: 58, y: 10 },
  { id: 'lmn', label: 'LN', x: 28, y: 15 },
];

export function FieldingTabView({ squads = [], bowlingTeamName = '', fallbackPlayers = [] }) {
  const fielders = useMemo(() => {
    const targetLower = String(bowlingTeamName || '').toLowerCase();
    const squadTeam =
      squads.find((s) => s.teamName && s.teamName.toLowerCase() === targetLower) ||
      squads[1] ||
      squads[0];
    const squadPlayers = Array.isArray(squadTeam?.players) ? squadTeam.players : [];
    const players =
      squadPlayers.length > 0
        ? squadPlayers
        : Array.isArray(fallbackPlayers)
          ? fallbackPlayers.map((p) => ({ name: p.name, role: p.role || 'Bowler / Fielder', playerImg: p.playerImg || '' }))
          : [];
    return FIELD_POSITIONS.map((pos, idx) => ({
      ...pos,
      name: players[idx]?.name || `Position ${pos.label}`,
      role: players[idx]?.role || '',
      playerImg: players[idx]?.playerImg || '',
    }));
  }, [squads, bowlingTeamName, fallbackPlayers]);

  const [selectedIdx, setSelectedIdx] = useState(0);
  const selected = fielders[selectedIdx] || fielders[0];
  const hasRealPlayers =
    squads.some((s) => (s.players || []).length > 0) ||
    (Array.isArray(fallbackPlayers) && fallbackPlayers.length > 0);

  return (
    <div className="animate-slide-up rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm sm:p-5 lg:flex-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 pb-3">
        <div>
          <h2 className="text-sm font-bold text-ink">Field placement</h2>
          <p className="text-xs text-[#61746a] dark:text-[#8ba094]">
            {hasRealPlayers
              ? 'Tap any fielding position to inspect the player'
              : 'Interactive cricket field diagram — tap any position to inspect'}
          </p>
        </div>
        <span className="font-stat text-[11px] font-medium text-[#61746a] dark:text-[#8ba094]">
          {bowlingTeamName || 'Fielding XI'}
        </span>
      </div>

      <div className="mt-5 grid items-center gap-6 md:grid-cols-[1fr_240px]">
        <div className="cricket-turf relative mx-auto aspect-square w-full max-w-[320px] rounded-full border-2 border-white/25">
          <div className="absolute inset-2.5 rounded-full border border-white/20" />
          <div className="absolute inset-[24%] rounded-full border border-dashed border-white/50" />
          <div className="absolute left-1/2 top-1/2 h-[28%] w-[10%] -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#d9c394]">
            <div className="absolute left-1 right-1 top-2 h-px bg-white/75" />
            <div className="absolute bottom-2 left-1 right-1 h-px bg-white/75" />
          </div>

          {fielders.map((fielder, idx) => {
            const isSelected = selectedIdx === idx;
            return (
              <button
                key={fielder.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                style={{ left: `${fielder.x}%`, top: `${fielder.y}%` }}
                className={`absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[9px] font-bold transition-all duration-200 ${
                  isSelected
                    ? 'kb-radar-ping z-10 scale-125 bg-amber-glow text-[#0b2217] ring-2 ring-white'
                    : 'bg-[#0e141d] text-white ring-1 ring-white/40 hover:scale-110 hover:bg-live-500'
                }`}
                title={`${fielder.name} (${fielder.label})`}
              >
                {fielder.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-3 rounded-lg border border-navy-800 bg-navy-850 p-3.5">
          {selected && (
            <div className="flex items-center gap-2.5">
              <PlayerAvatar src={selected.playerImg} name={selected.name} size="md" />
              <div className="min-w-0">
                <p className="text-[10px] text-slate-400">{selected.label}</p>
                <p className="truncate text-sm font-bold text-white">{selected.name}</p>
                {selected.role && (
                  <p className="truncate text-[11px] text-slate-400">{selected.role}</p>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 border-t border-navy-750 pt-3">
            {fielders.map((f, idx) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`truncate rounded px-2 py-1 text-left text-[11px] transition-colors ${
                  selectedIdx === idx
                    ? 'bg-navy-700 font-semibold text-white'
                    : 'text-slate-400 hover:bg-navy-800 hover:text-slate-200'
                }`}
              >
                {f.label} · {f.name.split(' ')[1] || f.name}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
