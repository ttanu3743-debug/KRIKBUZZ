import { useState } from 'react';

export function ScorecardTabView({ scorecard }) {
  return (
    <div className="animate-slide-up flex flex-col gap-4 lg:flex-1">
      {/* Batting Table */}
      <div className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
        <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Batting
          </h2>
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
              {scorecard.batting.map((row) => (
                <tr key={row.name} className="hover:bg-navy-850/50">
                  <td className="px-3 py-2.5 sm:px-4">
                    <p className="font-semibold text-slate-100">
                      {row.name}
                      {row.notOut && <span className="ml-0.5 text-live-400">*</span>}
                    </p>
                    <p className="text-[11px] text-slate-500">{row.status}</p>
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
        <div className="border-t border-navy-800 bg-navy-850/60 px-4 py-2 text-xs text-slate-400">
          {scorecard.extras}
        </div>
      </div>

      {/* Bowling Table */}
      <div className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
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
              {scorecard.bowling.map((row) => (
                <tr key={row.name} className="hover:bg-navy-850/50">
                  <td className="px-3 py-2.5 font-semibold text-slate-100 sm:px-4">
                    {row.name}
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

export function FieldingTabView({ fielders }) {
  const [selected, setSelected] = useState(fielders[0]);

  return (
    <div className="animate-slide-up rounded-xl border border-navy-750 bg-navy-900 p-4 sm:p-5 lg:flex-1">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 pb-3">
        <div>
          <h2 className="text-sm font-bold text-white">Field placement</h2>
          <p className="text-xs text-slate-400">Tap a position to inspect</p>
        </div>
        <span className="text-xs font-medium text-slate-400">Sample layout</span>
      </div>

      <div className="mt-5 grid items-center gap-6 md:grid-cols-[1fr_220px]">
        <div className="cricket-turf relative mx-auto aspect-square w-full max-w-[320px] rounded-full border-2 border-white/25">
          <div className="absolute inset-2.5 rounded-full border border-white/20" />
          <div className="absolute inset-[24%] rounded-full border border-dashed border-white/50" />
          <div className="absolute left-1/2 top-1/2 h-[28%] w-[10%] -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#d9c394]">
            <div className="absolute left-1 right-1 top-2 h-px bg-white/75" />
            <div className="absolute bottom-2 left-1 right-1 h-px bg-white/75" />
          </div>

          {fielders.map((fielder) => {
            const isSelected = selected?.id === fielder.id;
            return (
              <button
                key={fielder.id}
                type="button"
                onClick={() => setSelected(fielder)}
                style={{ left: `${fielder.x}%`, top: `${fielder.y}%` }}
                className={`absolute flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[9px] font-bold transition-transform ${
                  isSelected
                    ? 'z-10 scale-125 bg-amber-glow text-navy-950 ring-2 ring-white'
                    : 'bg-[#0e141d] text-white ring-1 ring-white/40 hover:bg-live-500'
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
            <div>
              <p className="text-[11px] text-slate-400">Position</p>
              <p className="mt-0.5 text-sm font-bold text-white">{selected.name}</p>
              <p className="text-xs text-slate-400">{selected.label}</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1 border-t border-navy-750 pt-3">
            {fielders.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelected(f)}
                className={`truncate rounded px-2 py-1 text-left text-[11px] transition-colors ${
                  selected?.id === f.id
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
