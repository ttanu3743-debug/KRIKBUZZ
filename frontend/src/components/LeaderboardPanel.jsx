import { useAuth } from '../context/AuthContext.jsx';

export default function LeaderboardPanel({ entries = [], isLive = false }) {
  const { user } = useAuth();

  return (
    <section aria-label="Prediction leaderboard">
      <div className="mb-3 flex items-center justify-between border-b border-navy-800 pb-2">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-ink">
          Standings
        </h2>
        <span className="font-stat rounded-full bg-live-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-live-500 dark:text-live-400">
          {isLive ? 'live pts' : 'match'}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-navy-700 bg-navy-850/40 px-3 py-5 text-center text-[11px] text-[#61746a] dark:text-[#8ba094]">
          No picks settled yet — lock a winner above to appear here.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[260px] text-left text-xs">
            <thead>
              <tr className="border-b border-navy-800 text-[10px] font-semibold uppercase tracking-wider text-[#61746a] dark:text-[#8ba094]">
                <th className="w-9 pb-2">#</th>
                <th className="pb-2">Fan</th>
                <th className="pb-2 text-right">Hit</th>
                <th className="pb-2 text-right">Pts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-800/80">
              {entries.map((entry) => {
                const isMe = user && entry.userId === user.id;
                const badgeClass =
                  entry.rank === 1
                    ? 'bg-amber-glow/20 text-amber-glow'
                    : entry.rank === 2
                      ? 'bg-slate-400/20 text-slate-600 dark:text-slate-200'
                      : entry.rank === 3
                        ? 'bg-coral-500/20 text-coral-500'
                        : 'bg-navy-850 text-[#61746a] dark:text-[#8ba094]';
                return (
                  <tr
                    key={entry.userId || entry.name}
                    className={isMe ? 'bg-live-500/8' : 'hover:bg-navy-850/50'}
                  >
                    <td className="py-2.5">
                      <span
                        className={`font-stat inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${badgeClass}`}
                      >
                        {entry.rank}
                      </span>
                    </td>
                    <td className="max-w-[140px] truncate py-2.5 pr-2 font-semibold text-ink">
                      {entry.name}
                      {isMe && (
                        <span className="ml-1.5 rounded bg-live-500/15 px-1.5 py-0.5 text-[9px] font-bold text-live-500 dark:text-live-400">
                          you
                        </span>
                      )}
                    </td>
                    <td className="font-stat py-2.5 text-right text-[11px] text-[#61746a] dark:text-[#8ba094]">
                      {entry.correct ?? 0}/{entry.settled ?? 0}
                    </td>
                    <td className="font-stat py-2.5 text-right font-bold text-ink">
                      {entry.points}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
