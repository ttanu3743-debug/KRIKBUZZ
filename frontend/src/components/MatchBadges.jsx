import { useState } from 'react';

export function BallBadge({ label, kind, size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'h-6 w-6 text-[11px]'
      : size === 'lg'
        ? 'h-8 w-8 text-xs'
        : 'h-7 w-7 text-[11px]';

  let style = 'bg-navy-800 text-slate-200 border border-navy-600';

  if (kind === 'four' || label === '4') {
    style = 'bg-pitch-500 text-white border border-pitch-400/40';
  } else if (kind === 'six' || label === '6') {
    style = 'bg-live-500 text-white border border-live-400/40';
  } else if (kind === 'wicket' || label === 'W') {
    style = 'bg-wicket-500 text-white border border-wicket-400/40';
  } else if (kind === 'extra' || label === 'Wd' || label === 'Nb') {
    style = 'bg-amber-glow/15 text-amber-glow border border-amber-glow/40 text-[10px]';
  } else if (kind === 'dot' || label === '0' || label === '•') {
    style = 'bg-navy-850 text-slate-400 border border-navy-700';
  }

  return (
    <span
      className={`tabular-nums inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none ${sizeClass} ${style}`}
    >
      {label === '0' ? '•' : label}
    </span>
  );
}

export function inferBallKind(label) {
  if (label === '4') return 'four';
  if (label === '6') return 'six';
  if (label === 'W') return 'wicket';
  if (label === 'Wd' || label === 'Nb') return 'extra';
  if (label === '0' || label === '•') return 'dot';
  return 'run';
}

export function TeamEmblem({ code, size = 'md', className = '' }) {
  const sizeClass =
    size === 'sm'
      ? 'h-7 w-7 text-[10px]'
      : size === 'lg'
        ? 'h-10 w-10 text-xs sm:h-11 sm:w-11'
        : 'h-9 w-9 text-[11px]';

  const palette =
    code === 'IND'
      ? 'bg-[#1c56a3] text-white border border-[#3a7bd5]/50'
      : code === 'AUS'
        ? 'bg-[#d9a520] text-[#0b1017] border border-[#f0c75e]/50'
        : 'bg-navy-750 text-slate-100 border border-navy-600';

  return (
    <div
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold tracking-tight ${sizeClass} ${palette} ${className}`}
      aria-label={`${code} team emblem`}
    >
      {code}
    </div>
  );
}

export function TeamLogo({ team, size = 'md', className = '' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const code = team?.code || 'T';
  const sizeClass =
    size === 'sm'
      ? 'h-6 w-6'
      : size === 'lg'
        ? 'h-10 w-10 sm:h-11 sm:w-11'
        : 'h-9 w-9';

  if (team?.logoUrl && !imgFailed) {
    return (
      <img
        src={team.logoUrl}
        alt={team.name || code}
        onError={() => setImgFailed(true)}
        className={`shrink-0 rounded-full border border-navy-700 bg-navy-800 object-cover ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <TeamEmblem
      code={code}
      size={size}
      className={`${size === 'sm' ? '!h-6 !w-6 !text-[9px]' : ''} ${className}`}
    />
  );
}
