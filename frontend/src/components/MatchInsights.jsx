import { useMemo } from 'react';

/**
 * Cricket-native visual breakdown built strictly from real scorecard figures.
 * Renders nothing when no player-level stats exist yet.
 */
export default function MatchInsights({ scorecardInnings = [], totalRuns = 0 }) {
  const latestInn = scorecardInnings[scorecardInnings.length - 1];
  const batting = latestInn?.batting || [];
  const bowling = latestInn?.bowling || [];
  const extrasTotal = Number(latestInn?.extras?.total || 0);

  const computed = useMemo(() => {
    if (batting.length === 0) return null;

    const maxBatterRuns = Math.max(1, ...batting.map((b) => Number(b.runs || 0)));
    const foursRuns = batting.reduce((sum, b) => sum + Number(b.fours || 0) * 4, 0);
    const sixesRuns = batting.reduce((sum, b) => sum + Number(b.sixes || 0) * 6, 0);
    const boundaryRuns = foursRuns + sixesRuns;
    const sumBatterRuns = batting.reduce((sum, b) => sum + Number(b.runs || 0), 0);
    const innTotal = Number(latestInn?.totals?.r || sumBatterRuns + extrasTotal || totalRuns);
    const runningRuns = Math.max(0, sumBatterRuns - boundaryRuns);
    const totalForPct = Math.max(1, boundaryRuns + runningRuns + extrasTotal);

    const foursPct = Math.round((foursRuns / totalForPct) * 100);
    const sixesPct = Math.round((sixesRuns / totalForPct) * 100);
    const runningPct = Math.round((runningRuns / totalForPct) * 100);
    const extrasPct = Math.max(0, 100 - foursPct - sixesPct - runningPct);

    const sortedBatters = [...batting]
      .sort((a, b) => Number(b.runs || 0) - Number(a.runs || 0))
      .slice(0, 6);

    const maxEcon = Math.max(1, ...bowling.map((bw) => Number(bw.econ || 0)));
    const sortedBowlers = [...bowling]
      .sort(
        (a, b) =>
          Number(b.wickets || 0) - Number(a.wickets || 0) ||
          Number(a.econ || 0) - Number(b.econ || 0)
      )
      .slice(0, 5);

    return {
      maxBatterRuns,
      foursRuns,
      sixesRuns,
      boundaryRuns,
      runningRuns,
      extrasTotal,
      innTotal,
      foursPct,
      sixesPct,
      runningPct,
      extrasPct,
      sortedBatters,
      sortedBowlers,
      maxEcon,
    };
  }, [batting, bowling, extrasTotal, latestInn?.totals?.r, totalRuns]);

  if (!computed) return null;

  return (
    <section
      aria-label="Innings run breakdown and player impact"
      className="space-y-5 border-t border-navy-750 pt-5"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#edece6]">
          Innings Breakdown
        </h3>
        <span className="font-stat text-[10px] uppercase tracking-wider text-[#6b7475]">
          {latestInn?.inning || 'latest innings'}
        </span>
      </div>

      {/* 1. Scoring DNA Stacked Bar (4s · 6s · Running · Extras) */}
      <div className="border border-navy-800 bg-navy-900/70 p-4">
        <div className="mb-2.5 flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#9ca3a3]">
            Scoring DNA
          </span>
          <span className="font-stat text-xs text-[#edece6]">
            {computed.boundaryRuns} of {computed.innTotal} from boundaries
          </span>
        </div>

        <div className="flex h-3 w-full overflow-hidden bg-navy-800">
          {computed.foursPct > 0 && (
            <div
              title={`Fours: ${computed.foursRuns} runs (${computed.foursPct}%)`}
              className="kb-bar-grow h-full bg-pitch-500 transition-all duration-500"
              style={{ width: `${computed.foursPct}%` }}
            />
          )}
          {computed.sixesPct > 0 && (
            <div
              title={`Sixes: ${computed.sixesRuns} runs (${computed.sixesPct}%)`}
              className="kb-bar-grow h-full bg-live-500 transition-all duration-500"
              style={{ width: `${computed.sixesPct}%` }}
            />
          )}
          {computed.runningPct > 0 && (
            <div
              title={`Running: ${computed.runningRuns} runs (${computed.runningPct}%)`}
              className="kb-bar-grow h-full bg-amber-glow transition-all duration-500"
              style={{ width: `${computed.runningPct}%` }}
            />
          )}
          {computed.extrasPct > 0 && (
            <div
              title={`Extras: ${computed.extrasTotal} runs (${computed.extrasPct}%)`}
              className="kb-bar-grow h-full bg-[#555f61] transition-all duration-500"
              style={{ width: `${computed.extrasPct}%` }}
            />
          )}
        </div>

        <div className="font-stat mt-3 grid grid-cols-2 gap-2 text-[10px] sm:grid-cols-4">
          <div className="flex items-center gap-1.5 text-[#b5bcbc]">
            <span className="h-2 w-2 shrink-0 bg-pitch-500" />
            <span>4s: {computed.foursRuns}r</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#b5bcbc]">
            <span className="h-2 w-2 shrink-0 bg-live-500" />
            <span>6s: {computed.sixesRuns}r</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#b5bcbc]">
            <span className="h-2 w-2 shrink-0 bg-amber-glow" />
            <span>Run: {computed.runningRuns}r</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#8b9494]">
            <span className="h-2 w-2 shrink-0 bg-[#555f61]" />
            <span>Ext: {computed.extrasTotal}r</span>
          </div>
        </div>
      </div>

      {/* 2. Side-by-Side Batters Contribution & Bowlers Impact Bars */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="border border-navy-800 bg-navy-900/70 p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b9494]">
            Run Share
          </p>
          <div className="space-y-2.5">
            {computed.sortedBatters.map((b) => {
              const pct = Math.max(4, Math.round((Number(b.runs || 0) / computed.maxBatterRuns) * 100));
              const isBatting = b.isBatting && !b.isOut;
              return (
                <div key={b.name} className="space-y-1">
                  <div className="flex items-baseline justify-between gap-2 text-[11px]">
                    <span className="truncate font-medium text-[#edece6]">
                      {b.name}
                      {isBatting && <span className="ml-0.5 text-live-400">*</span>}
                    </span>
                    <span className="font-stat shrink-0 text-[#9ca3a3]">
                      <strong className="text-[#f4f3ee]">{b.runs}</strong>({b.balls})
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-navy-800">
                    <div
                      className={`kb-bar-grow h-full transition-all duration-500 ${
                        isBatting ? 'bg-live-500' : 'bg-amber-glow/85'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {computed.sortedBowlers.length > 0 && (
          <div className="border border-navy-800 bg-navy-900/70 p-4">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b9494]">
              Bowling Pressure (Econ)
            </p>
            <div className="space-y-2.5">
              {computed.sortedBowlers.map((bw) => {
                const econ = Number(bw.econ || 0);
                const pct = Math.max(6, Math.round((econ / computed.maxEcon) * 100));
                const isTight = econ > 0 && econ <= 6.5;
                return (
                  <div key={bw.name} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[11px]">
                      <span className="truncate font-medium text-[#edece6]">
                        {bw.name}
                      </span>
                      <span className="font-stat shrink-0 text-[#9ca3a3]">
                        <strong className="text-pitch-400">{bw.wickets}/{bw.runs}</strong> · {econ.toFixed(1)}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-navy-800">
                      <div
                        className={`kb-bar-grow h-full transition-all duration-500 ${
                          isTight ? 'bg-live-500/85' : 'bg-wicket-500/80'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
