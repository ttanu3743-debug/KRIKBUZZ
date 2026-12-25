import { useEffect, useState } from 'react';

export default function SplashLoader({ durationMs = 1350 }) {
  const [phase, setPhase] = useState('visible'); // 'visible' | 'fading' | 'done'

  useEffect(() => {
    const fadeTimer = setTimeout(() => setPhase('fading'), durationMs);
    const doneTimer = setTimeout(() => setPhase('done'), durationMs + 400);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [durationMs]);

  if (phase === 'done') return null;

  return (
    <div
      role="status"
      aria-label="Loading Krikbuzz"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-navy-950 transition-opacity duration-400 ${
        phase === 'fading' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Orbiting Ball + Rotating Cricket Bat Centerpiece */}
      <div className="relative flex h-28 w-28 items-center justify-center">
        {/* Outer rotating emerald arc ring */}
        <span className="kb-splash-ring absolute inset-1 rounded-full border-2 border-navy-800 border-t-live-500 border-r-live-500/40" />

        {/* Orbiting red leather cricket ball */}
        <span
          className="kb-ball-orbit absolute flex h-4 w-4 items-center justify-center rounded-full bg-[#d93838] shadow-md shadow-[#d93838]/40 ring-2 ring-white/80"
          aria-hidden="true"
        >
          <span className="h-2.5 w-px rotate-12 bg-white/85" />
        </span>

        {/* Center rotating cricket bat badge */}
        <div className="kb-bat-spin flex h-16 w-16 items-center justify-center rounded-2xl bg-[#0f5c36] text-white shadow-xl shadow-[#0f5c36]/30">
          <svg
            viewBox="0 0 24 24"
            className="h-9 w-9"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path
              d="M14.2 3.8 20.2 9.8 10.6 19.4 4.6 13.4Z"
              fill="rgba(255,255,255,0.16)"
            />
            <line x1="9.4" y1="14.6" x2="17.2" y2="6.8" strokeWidth="1.4" />
            <line x1="17.2" y1="6.8" x2="21.2" y2="2.8" strokeWidth="2.4" />
          </svg>
        </div>
      </div>

      {/* Animated Brand Wordmark */}
      <p className="kb-reveal mt-5 font-display text-2xl font-extrabold tracking-tight text-live-500 dark:text-[#6ee7a8]">
        krikbuzz
      </p>
      <p className="kb-reveal mt-1 font-stat text-[10px] uppercase tracking-[0.2em] text-[#61746a] dark:text-[#8ba094]">
        Live Cricket Centre
      </p>

      {/* Thin animated sweep bar */}
      <div className="mt-4 h-0.5 w-32 overflow-hidden rounded-full bg-navy-800">
        <div className="kb-splash-bar h-full w-full bg-live-500" />
      </div>
    </div>
  );
}
