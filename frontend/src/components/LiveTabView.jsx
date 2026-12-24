import { BallBadge, inferBallKind } from './MatchBadges.jsx';

export default function LiveTabView({ match, commentary, overSummaries }) {
  const { activeBatters, activeBowler, partnership } = match;

  return (
    <div className="animate-slide-up flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      {/* Compact Broadcast Batting & Bowling Table */}
      <div className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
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
              {activeBatters.map((batter) => (
                <tr key={batter.name}>
                  <td className="px-3 py-2.5 font-semibold text-slate-100 sm:px-4">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      {batter.name}
                      {batter.onStrike && (
                        <span className="text-live-400" title="On strike">
                          *
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right font-bold text-white">
                    {batter.runs}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {batter.balls}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {batter.fours}
                  </td>
                  <td className="tabular-nums px-2 py-2.5 text-right text-slate-400">
                    {batter.sixes}
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-right text-slate-300 sm:px-4">
                    {Number(batter.sr || 0).toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-navy-800 bg-navy-850/70 px-3 py-2 text-xs sm:px-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-300">
            <span className="text-slate-500">Bowling:</span>
            <span className="font-semibold text-white">{activeBowler.name}</span>
            <span className="tabular-nums text-slate-400">
              {activeBowler.overs}-{activeBowler.maidens}-{activeBowler.runs}-
              {activeBowler.wickets}
            </span>
            <span className="tabular-nums text-slate-500">
              (Econ {Number(activeBowler.econ || 0).toFixed(2)})
            </span>
          </div>
          <div className="tabular-nums text-slate-400">
            Partnership:{' '}
            <strong className="font-semibold text-slate-100">
              {partnership.runs} ({partnership.balls})
            </strong>
          </div>
        </div>
      </div>

      {/* Editorial Ball-by-Ball Commentary List — matches right column height on desktop */}
      <div className="flex flex-col overflow-hidden rounded-xl border border-navy-750 bg-navy-900 lg:min-h-0 lg:flex-1">
        <div className="flex shrink-0 items-center justify-between border-b border-navy-800 px-4 py-2.5">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            Commentary
          </h2>
          <span className="text-[11px] text-slate-500">Latest first</span>
        </div>

        <div className="lg:relative lg:min-h-[240px] lg:flex-1">
          <div className="divide-y divide-navy-800 lg:absolute lg:inset-0 lg:overflow-y-auto">
          {commentary.map((ball, idx) => {
            const prevBall = commentary[idx - 1];
            const showOverSummary =
              prevBall && prevBall.over > ball.over && overSummaries[ball.over];
            const summary = showOverSummary ? overSummaries[ball.over] : null;

            return (
              <div key={ball.seq}>
                {summary && (
                  <div className="over-summary-bar px-4 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-100">
                          End of over {summary.over} &middot; {summary.runs} runs
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-400">
                          {summary.batters}
                        </p>
                      </div>
                      <div className="tabular-nums text-right">
                        <p className="text-sm font-bold text-white">
                          {summary.scoreAfter}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          CRR {summary.crr}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1">
                        {summary.balls.map((b, i) => (
                          <BallBadge key={i} label={b} kind={inferBallKind(b)} size="sm" />
                        ))}
                      </div>
                      <span className="text-[11px] font-medium text-slate-300">
                        {summary.bowler}
                      </span>
                    </div>
                  </div>
                )}

                <article
                  className={`px-4 py-3 ${ball.isLatest ? 'bg-navy-850/80' : ''
                    }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex w-10 shrink-0 flex-col items-center gap-1.5 pt-0.5">
                      <span className="tabular-nums text-xs font-semibold text-slate-400">
                        {ball.overBall}
                      </span>
                      <BallBadge label={ball.badge} kind={ball.kind} />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="text-[13px] font-semibold text-white">
                          {ball.headline}
                        </p>
                        <span className="tabular-nums text-[11px] text-slate-500">
                          {ball.scoreAfter}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {ball.text}
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-slate-500">
                        <span className="tabular-nums">{ball.timestamp}</span>
                        {ball.aiTag && (
                          <span className="text-pitch-400">&middot; AI line</span>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            );
          })}
          </div>
        </div>
      </div>
    </div>
  );
}
