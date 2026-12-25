import { useEffect, useState } from 'react';
import { Calculator, RotateCcw } from 'lucide-react';

/**
 * Interactive "What If?" Chase Scenario Calculator.
 * Pre-filled with real match numbers when available; lets fans test chase equations live.
 */
export default function ChaseCalculator({
  initialRunsNeeded = 63,
  initialBallsLeft = 66,
  initialWicketsLeft = 6,
  matchLabel = '',
}) {
  const [runsNeeded, setRunsNeeded] = useState(initialRunsNeeded);
  const [ballsLeft, setBallsLeft] = useState(initialBallsLeft);
  const [wicketsLeft, setWicketsLeft] = useState(initialWicketsLeft);

  useEffect(() => {
    setRunsNeeded(Math.max(1, Math.min(250, initialRunsNeeded || 63)));
    setBallsLeft(Math.max(1, Math.min(300, initialBallsLeft || 66)));
    setWicketsLeft(Math.max(1, Math.min(10, initialWicketsLeft || 6)));
  }, [initialRunsNeeded, initialBallsLeft, initialWicketsLeft]);

  const rrr = ballsLeft > 0 ? (runsNeeded * 6) / ballsLeft : 0;
  const oversLeft = `${Math.floor(ballsLeft / 6)}.${ballsLeft % 6}`;
  const runsPerBall = ballsLeft > 0 ? runsNeeded / ballsLeft : 0;

  let difficulty = 'Balanced';
  let diffTone = 'text-pitch-500';
  let strategy = 'Rotate strike regularly and punish loose deliveries in the middle overs.';
  let winOdds = 58;

  if (rrr <= 5.5 && wicketsLeft >= 5) {
    difficulty = 'In Control';
    diffTone = 'text-live-500';
    strategy = 'Avoid risky shots — singles and twos are enough to cruise home safely.';
    winOdds = Math.min(92, Math.round(74 + wicketsLeft * 2 - rrr));
  } else if (rrr <= 8 && wicketsLeft >= 4) {
    difficulty = 'Balanced Chase';
    diffTone = 'text-pitch-500';
    strategy = 'Keep one set batter anchored while finding 1 boundary per over.';
    winOdds = Math.min(75, Math.max(40, Math.round(68 - (rrr - 5.5) * 8 + (wicketsLeft - 5) * 4)));
  } else if (rrr <= 11.5) {
    difficulty = 'Tight Finish';
    diffTone = 'text-amber-glow';
    strategy = 'Target the weaker bowler and maximize boundaries in the death overs.';
    winOdds = Math.min(55, Math.max(18, Math.round(52 - (rrr - 8) * 9 + (wicketsLeft - 4) * 5)));
  } else {
    difficulty = 'Miracle Needed';
    diffTone = 'text-wicket-400';
    strategy = 'All-out attacking approach — every over needs multiple boundaries or sixes.';
    winOdds = Math.max(6, Math.min(28, Math.round(30 - (rrr - 11.5) * 4 + (wicketsLeft - 3) * 3)));
  }

  return (
    <section
      aria-label="Interactive chase calculator"
      className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-800 pb-3">
        <div className="flex items-center gap-2">
          <Calculator className="h-4 w-4 text-live-500" />
          <div>
            <h3 className="text-sm font-bold text-ink">
              What-If Chase Simulator
            </h3>
            <p className="text-[11px] text-[#61746a] dark:text-[#8ba094]">
              {matchLabel ? `Based on ${matchLabel}` : 'Drag sliders to test live chase scenarios'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setRunsNeeded(Math.max(1, initialRunsNeeded || 63));
            setBallsLeft(Math.max(1, initialBallsLeft || 66));
            setWicketsLeft(Math.max(1, initialWicketsLeft || 6));
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-navy-750 bg-navy-850 px-2.5 py-1 text-[11px] font-semibold text-ink hover:border-live-500"
        >
          <RotateCcw className="h-3 w-3" />
          Reset
        </button>
      </div>

      <div className="mt-4 grid gap-5 md:grid-cols-2">
        {/* Interactive Sliders */}
        <div className="space-y-4">
          <label className="block">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-[#3f5248] dark:text-[#b7c9be]">Runs needed</span>
              <span className="font-stat font-bold text-ink">{runsNeeded}</span>
            </div>
            <input
              type="range"
              min="1"
              max="200"
              value={runsNeeded}
              onChange={(e) => setRunsNeeded(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-navy-800 accent-[#0f5c36]"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-[#3f5248] dark:text-[#b7c9be]">Balls remaining</span>
              <span className="font-stat font-bold text-ink">
                {ballsLeft} ({oversLeft} ov)
              </span>
            </div>
            <input
              type="range"
              min="6"
              max="180"
              value={ballsLeft}
              onChange={(e) => setBallsLeft(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-navy-800 accent-[#0f5c36]"
            />
          </label>

          <label className="block">
            <div className="mb-1 flex justify-between text-xs">
              <span className="font-medium text-[#3f5248] dark:text-[#b7c9be]">Wickets in hand</span>
              <span className="font-stat font-bold text-ink">{wicketsLeft} wkts</span>
            </div>
            <input
              type="range"
              min="1"
              max="10"
              value={wicketsLeft}
              onChange={(e) => setWicketsLeft(Number(e.target.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-navy-800 accent-[#0f5c36]"
            />
          </label>
        </div>

        {/* Instant Calculation Result */}
        <div className="flex flex-col justify-between rounded-xl border border-navy-800 bg-navy-850/70 p-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-stat text-[10px] uppercase tracking-wider text-[#61746a]">
                Required Run Rate
              </p>
              <p className="font-score text-3xl font-extrabold text-ink">
                {rrr.toFixed(2)} <span className="text-sm font-medium text-[#61746a]">rpo</span>
              </p>
            </div>
            <span className={`text-xs font-bold ${diffTone}`}>{difficulty}</span>
          </div>

          <div className="mt-3">
            <div className="font-stat mb-1 flex justify-between text-[10px] uppercase tracking-wider">
              <span className="text-[#61746a]">Simulated chase odds</span>
              <span className="font-bold text-live-500">{winOdds}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-navy-800">
              <div
                className="h-full rounded-full bg-live-500 transition-all duration-300"
                style={{ width: `${winOdds}%` }}
              />
            </div>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-[#3f5248] dark:text-[#b7c9be]">
            <strong className="text-ink">{runsPerBall.toFixed(2)} runs/ball.</strong> {strategy}
          </p>
        </div>
      </div>
    </section>
  );
}
