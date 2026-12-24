import { useAuth } from '../context/AuthContext.jsx';

const getInitials = (name = 'Fan') =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

export default function LeaderboardPanel({ entries = [], isLive = false }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction leaderboard"
      className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900"
    >
      <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-200">
          Leaderboard
        </h2>
        <span className="text-[11px] text-slate-500">
          {isLive ? 'Points' : 'Live'}
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="px-4 py-6 text-center">
          <p className="text-xs font-medium text-slate-300">No scores yet</p>
          <p className="mt-1 text-[11px] text-slate-500">
            Make a pick above to get on the board.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-navy-800">
          {entries.map((entry) => {
            const isMe = user && entry.userId === user.id;
            return (
              <div
                key={entry.userId || entry.name}
                className={`flex items-center gap-3 px-4 py-2.5 ${
                  isMe ? 'bg-navy-850' : ''
                }`}
              >
                <span
                  className={`tabular-nums w-5 text-center text-xs font-bold ${
                    entry.rank === 1
                      ? 'text-amber-glow'
                      : entry.rank === 2
                        ? 'text-slate-300'
                        : entry.rank === 3
                          ? 'text-coral-500'
                          : 'text-slate-500'
                  }`}
                >
                  {entry.rank}
                </span>

                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy-750 text-[10px] font-bold text-slate-200">
                  {getInitials(entry.name)}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-slate-100">
                    {entry.name}
                    {isMe && (
                      <span className="ml-1.5 text-[11px] font-semibold text-live-400">
                        You
                      </span>
                    )}
                  </p>
                  <p className="tabular-nums text-[11px] text-slate-500">
                    {entry.correct ?? 0}/{entry.settled ?? 0} right
                  </p>
                </div>

                <span className="tabular-nums text-sm font-bold text-white">
                  {entry.points}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
