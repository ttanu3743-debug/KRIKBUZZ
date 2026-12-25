import { useAuth } from '../context/AuthContext.jsx';

export default function LeaderboardPanel({ entries = [], isLive = false }) {
  const { user } = useAuth();

  return (
    <section
      aria-label="Prediction leaderboard"
      className="border-t border-navy-750 pt-5"
    >
      <div className="mb-2.5 flex items-baseline justify-between">
        <h2 className="font-display text-sm font-bold uppercase tracking-[0.1em] text-[#edece6]">
          Standings
        </h2>
        <span className="font-stat text-[10px] uppercase tracking-wider text-[#6b7475]">
          {isLive ? 'pts' : 'match'}
        </span>
      </div>

      {entries.length === 0 ? (
        <p className="border border-dashed border-navy-750 px-3 py-4 text-center text-[11px] text-[#6b7475]">
          No picks settled yet — lock a winner above to appear here.
        </p>
      ) : (
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-navy-800 text-[10px] font-medium uppercase tracking-wider text-[#6b7475]">
              <th className="w-7 pb-1.5">#</th>
              <th className="pb-1.5">Reader</th>
              <th className="pb-1.5 text-right">Hit</th>
              <th className="pb-1.5 text-right">Pts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-navy-800/80">
            {entries.map((entry) => {
              const isMe = user && entry.userId === user.id;
              return (
                <tr key={entry.userId || entry.name} className={isMe ? 'bg-navy-900' : ''}>
                  <td
                    className={`font-stat py-2 text-[11px] font-semibold ${
                      entry.rank === 1
                        ? 'text-amber-glow'
                        : entry.rank === 2
                          ? 'text-[#c6cccc]'
                          : entry.rank === 3
                            ? 'text-coral-500'
                            : 'text-[#6b7475]'
                    }`}
                  >
                    {entry.rank}
                  </td>
                  <td className="max-w-[140px] truncate py-2 pr-2 font-medium text-[#edece6]">
                    {entry.name}
                    {isMe && (
                      <span className="ml-1.5 text-[10px] font-semibold text-live-400">
                        (you)
                      </span>
                    )}
                  </td>
                  <td className="font-stat py-2 text-right text-[11px] text-[#8b9494]">
                    {entry.correct ?? 0}/{entry.settled ?? 0}
                  </td>
                  <td className="font-stat py-2 text-right font-semibold text-[#f4f3ee]">
                    {entry.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
