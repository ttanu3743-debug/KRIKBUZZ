import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search } from 'lucide-react';
import { fetchMatches } from '../services/api.js';
import { TeamEmblem } from '../components/MatchBadges.jsx';

const STATUS_TABS = [
  { id: 'featured', label: 'Featured' },
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Finished' },
];

const FORMATS = ['ALL', 'T20', 'ODI', 'TEST'];

const QUICK_COUNTRIES = [
  'India',
  'Australia',
  'England',
  'Pakistan',
  'South Africa',
  'New Zealand',
  'Sri Lanka',
  'Bangladesh',
];

const formatDateHeading = (iso) => {
  if (!iso) return 'Scheduled Matches';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Scheduled Matches';
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
};

const formatCountdown = (startTime, nowMs) => {
  if (!startTime) return 'TBA';
  const target = new Date(startTime).getTime();
  if (Number.isNaN(target)) return 'TBA';
  const diff = Math.max(0, Math.floor((target - nowMs) / 1000));
  if (diff === 0) return 'Starting soon';
  const hrs = Math.floor(diff / 3600);
  const mins = Math.floor((diff % 3600) / 60);
  const secs = diff % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remH = hrs % 24;
    return `${days}d : ${remH}h`;
  }
  if (hrs > 0) {
    return `${hrs}h : ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}m : ${String(secs).padStart(2, '0')}s`;
};

function TeamBadge({ team }) {
  if (team?.logoUrl) {
    return (
      <img
        src={team.logoUrl}
        alt={team.name || team.code}
        className="h-6 w-6 shrink-0 rounded-full object-cover"
      />
    );
  }
  return <TeamEmblem code={team?.code || 'T'} size="sm" className="!h-6 !w-6 !text-[9px]" />;
}

function MatchOverviewCard({ match, nowMs }) {
  const isLive = match.status === 'live';
  const isUpcoming = match.status === 'upcoming';
  const isCompleted = match.status === 'completed';
  const href = match.matchId === 'demo' ? '/' : `/matches/${match.matchId}`;

  const batTeam = match.battingTeam || { code: 'T1', name: 'Team 1' };
  const bowlTeam = match.bowlingTeam || { code: 'T2', name: 'Team 2' };
  const hasSecondScore =
    match.firstInningsSummary &&
    (match.firstInningsSummary.runs > 0 || match.firstInningsSummary.wickets > 0);

  return (
    <Link
      to={href}
      className="block rounded-lg border border-navy-750 bg-navy-850/90 px-3.5 py-3 transition-colors hover:border-navy-600 hover:bg-navy-800"
    >
      {/* Subtitle line */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
        <p className="truncate">
          {match.title || `${batTeam.name} vs ${bowlTeam.name}`}
          {match.venue ? ` · ${match.venue}` : ''}
        </p>
        <div className="flex shrink-0 items-center gap-1.5">
          {match.format && (
            <span className="rounded bg-navy-750 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
              {match.format}
            </span>
          )}
          {match.isDemo && (
            <span className="rounded bg-amber-glow/15 px-1.5 py-0.5 text-[9px] font-bold text-amber-glow">
              DEMO
            </span>
          )}
        </div>
      </div>

      {/* Team scores + right-hand status/countdown/result */}
      <div className="mt-2.5 grid grid-cols-[1fr_auto] items-center gap-4">
        <div className="min-w-0 space-y-2">
          {/* Row 1 */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <TeamBadge team={batTeam} />
              <span className="truncate text-xs font-bold text-white sm:text-[13px]">
                {batTeam.code}
              </span>
            </div>
            <span className="tabular-nums shrink-0 text-xs font-bold text-white sm:text-[13px]">
              {isUpcoming ? (
                <span className="text-slate-500">00-0 (0)</span>
              ) : (
                <>
                  {match.runs}-{match.wickets}{' '}
                  <span className="font-medium text-slate-400">({match.overs})</span>
                </>
              )}
            </span>
          </div>

          {/* Row 2 */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <TeamBadge team={bowlTeam} />
              <span className="truncate text-xs font-bold text-slate-300 sm:text-[13px]">
                {bowlTeam.code}
              </span>
            </div>
            <span className="tabular-nums shrink-0 text-xs font-bold text-slate-200 sm:text-[13px]">
              {isUpcoming ? (
                <span className="text-slate-500">00-0 (0)</span>
              ) : hasSecondScore ? (
                <>
                  {match.firstInningsSummary.runs}-{match.firstInningsSummary.wickets}{' '}
                  <span className="font-medium text-slate-400">
                    ({match.firstInningsSummary.overs})
                  </span>
                </>
              ) : (
                <span className="text-[11px] font-medium text-slate-500">Yet to bat</span>
              )}
            </span>
          </div>
        </div>

        {/* Right status / countdown / result */}
        <div className="flex min-w-[92px] flex-col items-end justify-center border-l border-navy-750 pl-3 text-right sm:min-w-[116px]">
          {isLive && (
            <>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-wicket-400">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-wicket-500" />
                LIVE
              </span>
              <span className="tabular-nums mt-0.5 text-[11px] text-slate-400">
                CRR {Number(match.runRate || 0).toFixed(2)}
              </span>
            </>
          )}

          {isUpcoming && (
            <>
              <span className="text-[10px] font-medium text-slate-400">Starts in</span>
              <span className="tabular-nums mt-0.5 text-xs font-bold text-amber-glow sm:text-[13px]">
                {formatCountdown(match.startTime, nowMs)}
              </span>
            </>
          )}

          {isCompleted && (
            <>
              <span className="text-xs font-bold text-amber-glow">
                {match.winnerTeam ? `${match.winnerTeam} won` : 'Finished'}
              </span>
              <span className="mt-0.5 text-[11px] leading-tight text-slate-400">
                {match.winMargin ? `by ${match.winMargin}` : match.statusText || 'Completed'}
              </span>
            </>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function MatchesPage() {
  const [activeTab, setActiveTab] = useState('upcoming');
  const [format, setFormat] = useState('ALL');
  const [country, setCountry] = useState('');
  const [search, setSearch] = useState('');
  const [includeDemo, setIncludeDemo] = useState(true);
  const [matches, setMatches] = useState([]);
  const [availableCountries, setAvailableCountries] = useState([]);
  const [providerConfigured, setProviderConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  // Tick countdown timers smoothly every second when viewing Upcoming or Featured
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const params = {
          includeDemo: includeDemo ? 'true' : 'false',
          limit: 40,
        };
        if (activeTab !== 'featured') params.status = activeTab;
        if (format !== 'ALL') params.format = format;
        if (country.trim()) params.country = country.trim();
        if (search.trim()) params.q = search.trim();

        const { data } = await fetchMatches(params);
        if (!active) return;
        setMatches(Array.isArray(data?.matches) ? data.matches : []);
        if (Array.isArray(data?.availableCountries)) {
          setAvailableCountries(data.availableCountries);
        }
        setProviderConfigured(Boolean(data?.providerConfigured));
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load matches.');
      } finally {
        if (active) setLoading(false);
      }
    };

    const debounce = setTimeout(load, search || country ? 300 : 0);
    return () => {
      active = false;
      clearTimeout(debounce);
    };
  }, [activeTab, format, country, search, includeDemo]);

  const countryOptions = useMemo(
    () => [...new Set([...QUICK_COUNTRIES, ...availableCountries])].sort((a, b) => a.localeCompare(b)),
    [availableCountries]
  );

  // Group matches by Date → Tournament/Series (matching uploaded reference layout)
  const grouped = useMemo(() => {
    const byDate = new Map();
    for (const m of matches) {
      const dateKey = formatDateHeading(m.completedAt || m.startTime || m.updatedAt);
      if (!byDate.has(dateKey)) byDate.set(dateKey, new Map());
      const bySeries = byDate.get(dateKey);
      const seriesKey = m.tournament || m.series || 'Cricket Series';
      if (!bySeries.has(seriesKey)) bySeries.set(seriesKey, []);
      bySeries.get(seriesKey).push(m);
    }
    return [...byDate.entries()].map(([date, seriesMap]) => ({
      date,
      series: [...seriesMap.entries()].map(([name, items]) => ({ name, items })),
    }));
  }, [matches]);

  return (
    <div className="space-y-4">
      {/* Top Status Tabs (Featured | Live | Upcoming | Finished) */}
      <div className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900">
        <div
          role="tablist"
          aria-label="Match status tabs"
          className="no-scrollbar flex items-center gap-1 overflow-x-auto border-b border-navy-800 px-2 sm:px-4"
        >
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`shrink-0 border-b-2 px-3.5 py-3 text-xs font-semibold transition-colors sm:px-5 sm:text-sm ${
                  isActive
                    ? 'border-live-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Filter Chips, Country Selector & Search */}
        <div className="space-y-2.5 p-3 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[180px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search any team, country, state, venue, or series…"
                className="w-full rounded-lg border border-navy-700 bg-navy-950 py-2 pl-8 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-live-500"
              />
            </div>

            <select
              aria-label="Filter by team"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-lg border border-navy-700 bg-navy-950 px-3 py-2 text-xs text-slate-200 outline-none focus:border-live-500"
            >
              <option value="">All teams</option>
              {countryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            {(country || search) && (
              <button
                type="button"
                onClick={() => {
                  setCountry('');
                  setSearch('');
                }}
                className="rounded-lg border border-navy-700 bg-navy-850 px-2.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                    format === fmt
                      ? 'border-live-500 bg-live-500/15 text-live-400'
                      : 'border-navy-700 bg-navy-850 text-slate-300 hover:border-navy-600'
                  }`}
                >
                  {fmt === 'ALL' ? 'All formats' : fmt}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setIncludeDemo((v) => !v)}
                className={`shrink-0 rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                  includeDemo
                    ? 'border-amber-glow/50 bg-amber-glow/12 text-amber-glow'
                    : 'border-navy-700 bg-navy-850 text-slate-400'
                }`}
              >
                {includeDemo ? 'Showing Demo' : 'Real Only'}
              </button>
            </div>
          </div>

          {/* Quick Team Filter Chips */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto border-t border-navy-800 pt-2.5">
            <button
              type="button"
              onClick={() => setCountry('')}
              className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                country === ''
                  ? 'bg-navy-750 text-white'
                  : 'text-slate-400 hover:bg-navy-850 hover:text-slate-200'
              }`}
            >
              All teams
            </button>
            {QUICK_COUNTRIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCountry((prev) => (prev === c ? '' : c))}
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  country === c
                    ? 'bg-pitch-500 text-white'
                    : 'text-slate-400 hover:bg-navy-850 hover:text-slate-200'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Honest API source note */}
      {!providerConfigured && (
        <p className="rounded-lg border border-navy-750 bg-navy-900 px-3.5 py-2 text-xs text-slate-400">
          Showing clearly labelled <strong className="text-amber-glow">DEMO</strong> matches.
          Add <code className="text-slate-200">CRICKET_API_KEY</code> in{' '}
          <code className="text-slate-200">backend/.env</code> to sync real international
          live, upcoming, and completed fixtures automatically.
        </p>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-navy-800 bg-navy-900"
            />
          ))}
        </div>
      )}

      {/* Error */}
      {!loading && error && (
        <div
          role="alert"
          className="rounded-xl border border-wicket-500/35 bg-wicket-500/10 p-4 text-xs text-rose-200"
        >
          {error}
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && grouped.length === 0 && (
        <div className="rounded-xl border border-navy-750 bg-navy-900 px-4 py-10 text-center">
          <p className="text-sm font-semibold text-white">No matches found</p>
          <p className="mt-1 text-xs text-slate-400">
            {activeTab === 'completed'
              ? 'Completed demo matches appear automatically once the current innings finishes, or add CRICKET_API_KEY for real results.'
              : 'Try changing filters, search text, or enabling Demo matches.'}
          </p>
        </div>
      )}

      {/* Date → Series → Match Cards */}
      {!loading &&
        !error &&
        grouped.map((dateGroup) => (
          <section key={dateGroup.date} className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-white">
              <span className="h-4 w-1 rounded-full bg-pitch-500" />
              {dateGroup.date}
            </h2>

            {dateGroup.series.map((seriesGroup) => (
              <div
                key={seriesGroup.name}
                className="overflow-hidden rounded-xl border border-navy-750 bg-navy-900"
              >
                <div className="flex items-center justify-between border-b border-navy-800 px-4 py-2.5">
                  <span className="text-sm font-semibold text-slate-100">
                    {seriesGroup.name}
                  </span>
                  <ChevronRight className="h-4 w-4 text-slate-500" />
                </div>

                <div className="space-y-2 p-2.5 sm:p-3">
                  {seriesGroup.items.map((match) => (
                    <MatchOverviewCard
                      key={match.matchId}
                      match={match}
                      nowMs={nowMs}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))}
    </div>
  );
}
