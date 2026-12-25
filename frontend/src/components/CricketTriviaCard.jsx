import { useState } from 'react';
import { Award, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';

const QUESTIONS = [
  {
    q: 'How many legal balls are bowled in a standard cricket over?',
    options: ['5 balls', '6 balls', '8 balls', '4 balls'],
    answer: 1,
    fact: 'Since 1979/2000 globally, every standard over consists of 6 legal deliveries (wides and no-balls do not count).',
  },
  {
    q: 'Which country won the inaugural ICC Men’s T20 World Cup in 2007?',
    options: ['Australia', 'Pakistan', 'India', 'West Indies'],
    answer: 2,
    fact: 'India defeated Pakistan by 5 runs in Johannesburg under MS Dhoni’s captaincy.',
  },
  {
    q: 'What is the maximum number of fielders allowed outside the 30-yard circle during the T20 Powerplay (overs 1–6)?',
    options: ['2 fielders', '3 fielders', '4 fielders', '5 fielders'],
    answer: 0,
    fact: 'Only 2 fielders are permitted outside the inner fielding circle during the first 6 overs.',
  },
  {
    q: 'Which bowler holds the record for the most wickets in Test cricket history?',
    options: ['Shane Warne', 'James Anderson', 'Muttiah Muralitharan', 'Anil Kumble'],
    answer: 2,
    fact: 'Muttiah Muralitharan took 800 Test wickets for Sri Lanka across 133 matches.',
  },
  {
    q: 'In cricket, what happens if a batter hits the ball directly over the boundary rope on the full?',
    options: ['4 runs', '6 runs', '5 runs + free hit', '2 runs'],
    answer: 1,
    fact: 'Clearing the boundary without bouncing awards 6 runs directly to the batter and the team.',
  },
  {
    q: 'Which Indian batter scored the first-ever double century in Men’s ODI cricket?',
    options: ['Virender Sehwag', 'Rohit Sharma', 'Sachin Tendulkar', 'Sourav Ganguly'],
    answer: 2,
    fact: 'Sachin Tendulkar scored 200* against South Africa in Gwalior on 24 February 2010.',
  },
];

const BEST_KEY = 'kb_trivia_best';

export default function CricketTriviaCard() {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [finished, setFinished] = useState(false);
  const [best, setBest] = useState(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY) || 0);
    } catch {
      return 0;
    }
  });

  const current = QUESTIONS[idx];

  const handleChoose = (optIdx) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === current.answer) {
      const nextScore = score + 1;
      setScore(nextScore);
      setStreak((s) => s + 1);
      if (nextScore > best) {
        setBest(nextScore);
        try {
          localStorage.setItem(BEST_KEY, String(nextScore));
        } catch {
          // Ignore
        }
      }
    } else {
      setStreak(0);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= QUESTIONS.length) {
      setFinished(true);
    } else {
      setIdx((i) => i + 1);
      setPicked(null);
    }
  };

  const handleRestart = () => {
    setIdx(0);
    setPicked(null);
    setScore(0);
    setStreak(0);
    setFinished(false);
  };

  return (
    <section
      aria-label="Daily cricket trivia quiz"
      className="rounded-2xl border border-navy-750 bg-navy-900 p-4 shadow-sm sm:p-5"
    >
      <div className="flex items-center justify-between gap-2 border-b border-navy-800 pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-amber-glow" />
          <div>
            <h3 className="text-sm font-bold text-ink">Cricket Trivia Challenge</h3>
            <p className="text-[11px] text-[#61746a] dark:text-[#8ba094]">
              Test your cricket IQ between overs
            </p>
          </div>
        </div>
        <div className="font-stat text-right text-[10px] text-[#61746a] dark:text-[#8ba094]">
          <span className="font-bold text-live-500">
            {score}/{QUESTIONS.length}
          </span>
          {streak >= 2 && <span className="ml-1.5 text-amber-glow">🔥 {streak}</span>}
          <span className="block">Best {best}</span>
        </div>
      </div>

      {finished ? (
        <div className="py-6 text-center">
          <p className="font-score text-3xl font-extrabold text-ink">
            {score} / {QUESTIONS.length}
          </p>
          <p className="mt-1 text-xs text-[#61746a] dark:text-[#8ba094]">
            {score === QUESTIONS.length
              ? 'Perfect century! You know the game inside out.'
              : score >= 4
                ? 'Solid half-century knock! Try for a perfect score.'
                : 'Good warm-up innings. Have another go!'}
          </p>
          <button
            type="button"
            onClick={handleRestart}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-live-500 px-4 py-2 text-xs font-bold text-white hover:bg-live-600"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Play again
          </button>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          {/* Progress bar */}
          <div className="flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-navy-800">
              <div
                className="h-full rounded-full bg-live-500 transition-all duration-300"
                style={{ width: `${((idx + (picked !== null ? 1 : 0)) / QUESTIONS.length) * 100}%` }}
              />
            </div>
            <span className="font-stat text-[10px] text-[#61746a]">
              Q{idx + 1}/{QUESTIONS.length}
            </span>
          </div>

          <p className="text-sm font-semibold leading-snug text-ink">{current.q}</p>

          <div className="grid gap-2 sm:grid-cols-2">
            {current.options.map((opt, optIdx) => {
              const isCorrect = optIdx === current.answer;
              const isSelected = optIdx === picked;
              let btnClass =
                'border-navy-750 bg-navy-850/60 text-ink hover:border-live-500';
              if (picked !== null) {
                if (isCorrect) {
                  btnClass = 'kb-pop border-live-500 bg-live-500/15 text-live-500 font-semibold';
                } else if (isSelected) {
                  btnClass = 'kb-shake border-wicket-500 bg-wicket-500/15 text-wicket-400';
                } else {
                  btnClass = 'border-navy-800 bg-navy-900 text-[#61746a] opacity-65';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handleChoose(optIdx)}
                  className={`kb-btn-press flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-xs ${btnClass}`}
                >
                  <span>{opt}</span>
                  {picked !== null && isCorrect && (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-live-500" />
                  )}
                  {picked !== null && isSelected && !isCorrect && (
                    <XCircle className="h-4 w-4 shrink-0 text-wicket-400" />
                  )}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy-800 bg-navy-850/70 px-3.5 py-2.5 text-xs">
              <p className="min-w-0 flex-1 text-[#3f5248] dark:text-[#b7c9be]">
                {current.fact}
              </p>
              <button
                type="button"
                onClick={handleNext}
                className="shrink-0 rounded-lg bg-live-500 px-3.5 py-1.5 font-semibold text-white hover:bg-live-600"
              >
                {idx + 1 >= QUESTIONS.length ? 'See score' : 'Next →'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
