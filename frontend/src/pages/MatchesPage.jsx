import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Search } from 'lucide-react';
import { fetchMatches } from '../services/api.js';
import { createMatchSocket } from '../services/socket.js';
import { TeamLogo } from '../components/MatchBadges.jsx';

const CATEGORY_TABS = [
  { id: 'india_intl', label: 'India vs Other Country' },
  { id: 'international', label: 'Other International' },
  { id: 'india_state', label: 'India State Matches' },
];

const STATUS_TABS = [
  { id: 'live', label: 'Live' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Results' },
];

const FORMATS = ['ALL', 'T20', 'ODI', 'TEST'];

const formatDateHeading = (iso) => {
  if (!iso) return 'Date TBA';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Date TBA';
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
  const diff = target - nowMs;
  if (diff <= 0) return 'Time TBA';
  const secsTotal = Math.floor(diff / 1000);
  const hrs = Math.floor(secsTotal / 3600);
  const mins = Math.floor((secsTotal % 3600) / 60);
  const secs = secsTotal % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    const remH = hrs % 24;
    return `${days}d ${remH}h`;
  }
  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  }
  return `${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
};

const displayTeamName = (team) => {
  const n = String(team?.name || '').trim();
  if (!n || /^tbc$/i.test(n)) return 'Team TBC';
  return n;
};

function FixtureRow({ match, nowMs }) {
  const isLive = match.status === 'live';
  const isUpcoming = match.status === 'upcoming';
  const isCompleted = match.status === 'completed';
  const href = isLive
    ? `/?match=${encodeURIComponent(match.matchId)}`
    : `/matches/${match.matchId}`;

  const batTeam = match.battingTeam || { code: 'TBC', name: 'Team TBC' };
  const bowlTeam = match.bowlingTeam || { code: 'TBC', name: 'Team TBC' };
  const hasSecondScore =
    match.firstInningsSummary &&
    (match.firstInningsSummary.runs > 0 || match.firstInningsSummary.wickets > 0);

  return (
    <Link
      to={href}
      className="group block px-4 py-3.5 transition-colors hover:bg-navy-850/70 sm:px-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#6b7475]">
        <p className="truncate">
          {match.title || `${displayTeamName(batTeam)} vs ${displayTeamName(bowlTeam)}`}
          {match.venue ? ` · ${match.venue}` : ''}
        </p>
        <div className="flex shrink-0 items-center gap-2">
          {match.format && (
            <span className="font-stat uppercase tracking-wider text-[#9ca3a3]">
              {match.format}
            </span>
          )}
          <ArrowUpRight className="h-3 w-3 text-[#455156] transition-colors group-hover:text-live-400" />
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-[1fr_auto] items-center gap-4">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamLogo team={batTeam} size="sm" className="!h-5 !w-5 !rounded-sm" />
              <span className="truncate text-sm font-semibold text-[#edece6]">
                {displayTeamName(batTeam)}
              </span>
            </div>
            <span className="font-stat shrink-0 text-sm font-semibold text-[#f4f3ee]">
              {isUpcoming ? (
                <span className="text-[#555f61]">—</span>
              ) : (
                <>
                  {match.runs}/{match.wickets}{' '}
                  <span className="text-xs font-normal text-[#8b9494]">({match.overs})</span>
                </>
              )}
            </span>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamLogo team={bowlTeam} size="sm" className="!h-5 !w-5 !rounded-sm" />
              <span className="truncate text-sm font-medium text-[#b5bcbc]">
                {displayTeamName(bowlTeam)}
              </span>
            </div>
            <span className="font-stat shrink-0 text-sm font-medium text-[#c6cccc]">
              {isUpcoming ? (
                <span className="text-[#555f61]">—</span>
              ) : hasSecondScore ? (
                <>
                  {match.firstInningsSummary.runs}/{match.firstInningsSummary.wickets}{' '}
                  <span className="text-xs font-normal text-[#6b7475]">
                    ({match.firstInningsSummary.overs})
                  </span>
                </>
              ) : (
                <span className="font-sans text-[11px] font-normal text-[#6b7475]">
                  Yet to bat
                </span>
              )}
            </span>
          </div>
        </div>

        {/* Right status / countdown / result */}
        <div className="flex min-w-[82px] flex-col items-end justify-center border-l border-navy-800 pl-2.5 text-right sm:min-w-[128px] sm:pl-4">
          {isLive && (
            <>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.1em] text-wicket-400">
                <span className="live-dot h-1.5 w-1.5 rounded-full bg-wicket-500" />
                Live
              </span>
              {Number(match.runRate || 0) > 0 && (
                <span className="font-stat mt-0.5 text-[11px] text-[#8b9494]">
                  CRR {Number(match.runRate).toFixed(2)}
                </span>
              )}
            </>
          )}

          {isUpcoming && (
            <>
              <span className="text-[10px] uppercase tracking-wider text-[#6b7475]">
                Starts in
              </span>
              <span className="font-stat mt-0.5 text-xs font-semibold text-amber-glow sm:text-sm">
                {formatCountdown(match.startTime, nowMs)}
              </span>
            </>
          )}

          {isCompleted && (
            <>
              <span className="text-xs font-bold text-amber-glow">
                {match.winnerTeam ? `${match.winnerTeam} won` : 'Final'}
              </span>
              <span className="mt-0.5 text-[11px] leading-tight text-[#8b9494]">
                {match.winMargin ? `by ${match.winMargin}` : match.statusText || 'Completed'}
              </span>
            </>
          )}
        </div>
      </div>

      {isLive && match.statusText && (
        <p className="mt-2 border-l-2 border-amber-glow/80 pl-2 text-[11px] font-medium text-[#b5bcbc]">
          {match.statusText}
        </p>
      )}
    </Link>
  );
}

let cachedOverviewMatches = [];
let cachedOverviewCounts = null;
let cachedAvailableCountries = [];
let cachedProviderConfigured = false;
const cachedScheduleByKey = new Map();

export default function MatchesPage() {
  const { categorySlug } = useParams();
  const navigate = useNavigate();
  const validSlugs = ['india_intl', 'international', 'india_state'];
  const isDedicatedCategoryPage = Boolean(categorySlug && validSlugs.includes(categorySlug));
  const [category, setCategory] = useState(
    isDedicatedCategoryPage ? categorySlug : 'india_intl'
  );
  const [activeTab, setActiveTab] = useState('upcoming');

  useEffect(() => {
    if (categorySlug && validSlugs.includes(categorySlug)) {
      setCategory(categorySlug);
    }
  }, [categorySlug]);
  const [format, setFormat] = useState('ALL');
  const [country, setCountry] = useState('');
  const [search, setSearch] = useState('');
  const [matches, setMatches] = useState(() => {
    const key = `${category}|${activeTab}|${format}|${country}|${search}`;
    return cachedScheduleByKey.get(key) || [];
  });
  const [allOverviewMatches, setAllOverviewMatches] = useState(() => cachedOverviewMatches);
  const [overviewLoading, setOverviewLoading] = useState(() => cachedOverviewMatches.length === 0);
  const [counts, setCounts] = useState(
    () =>
      cachedOverviewCounts || {
        total: { live: 0, upcoming: 0, completed: 0, all: 0 },
        india_state: { live: 0, upcoming: 0, completed: 0, all: 0 },
        india_intl: { live: 0, upcoming: 0, completed: 0, all: 0 },
        international: { live: 0, upcoming: 0, completed: 0, all: 0 },
      }
  );
  const [availableCountries, setAvailableCountries] = useState(() => cachedAvailableCountries);
  const [providerConfigured, setProviderConfigured] = useState(() => cachedProviderConfigured);
  const [loading, setLoading] = useState(() => {
    const key = `${category}|${activeTab}|${format}|${country}|${search}`;
    return !cachedScheduleByKey.has(key);
  });
  const [error, setError] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetchMatches({ status: 'live', limit: 25 }),
      fetchMatches({ status: 'upcoming', limit: 60 }),
      fetchMatches({ status: 'completed', limit: 25 }),
    ])
      .then(([liveResp, upResp, doneResp]) => {
        if (!active) return;
        const merged = new Map();
        for (const r of [liveResp, upResp, doneResp]) {
          for (const m of r?.data?.matches || []) {
            if (m?.matchId) merged.set(m.matchId, m);
          }
        }
        const list = [...merged.values()].sort((a, b) => {
          if (a.status === 'upcoming' && b.status === 'upcoming') {
            return new Date(a.startTime || 0).getTime() - new Date(b.startTime || 0).getTime();
          }
          return 0;
        });
        setAllOverviewMatches(list);
        cachedOverviewMatches = list;
        const nextCounts = upResp?.data?.counts || liveResp?.data?.counts || doneResp?.data?.counts;
        if (nextCounts) {
          setCounts(nextCounts);
          cachedOverviewCounts = nextCounts;
        }
      })
      .catch(() => { })
      .finally(() => {
        if (active) setOverviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const key = `${category}|${activeTab}|${format}|${country}|${search}`;
    const cachedList = cachedScheduleByKey.get(key);
    if (cachedList) {
      setMatches(cachedList);
      setLoading(false);
    } else if (!search && !country && cachedOverviewMatches.length > 0) {
      // Instant client-side preview while fresh server list arrives in the background
      const instant = cachedOverviewMatches.filter((m) => {
        if (m.category !== category || m.status !== activeTab) return false;
        if (format !== 'ALL' && m.format !== format) return false;
        return true;
      });
      if (instant.length > 0) {
        setMatches(instant);
        setLoading(false);
      } else {
        setLoading(true);
      }
    } else {
      setLoading(true);
    }

    const load = async () => {
      setError('');
      try {
        const params = {
          category,
          status: activeTab,
          limit: 100,
        };
        if (format !== 'ALL') params.format = format;
        if (country.trim()) params.country = country.trim();
        if (search.trim()) params.q = search.trim();

        const { data } = await fetchMatches(params);
        if (!active) return;
        const nextList = Array.isArray(data?.matches) ? data.matches : [];
        cachedScheduleByKey.set(key, nextList);
        setMatches(nextList);
        if (data?.counts) {
          setCounts(data.counts);
          cachedOverviewCounts = data.counts;
        }
        if (Array.isArray(data?.availableCountries)) {
          setAvailableCountries(data.availableCountries);
          cachedAvailableCountries = data.availableCountries;
        }
        const configured = Boolean(data?.providerConfigured);
        setProviderConfigured(configured);
        cachedProviderConfigured = configured;
      } catch (err) {
        if (!active) return;
        setError(err.message || 'Unable to load matches.');
      } finally {
        if (active) setLoading(false);
      }
    };

    const debounce = setTimeout(load, search || country ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(debounce);
    };
  }, [category, activeTab, format, country, search]);

  useEffect(() => {
    const socket = createMatchSocket('world', 0);
    const handleMatchUpdate = (payload) => {
      const updated = payload?.match || payload;
      if (!updated || !updated.matchId || updated.isDemo) return;
      setMatches((prev) =>
        prev.map((m) => (m.matchId === updated.matchId ? { ...m, ...updated } : m))
      );
      setAllOverviewMatches((prev) =>
        prev.map((m) => (m.matchId === updated.matchId ? { ...m, ...updated } : m))
      );
    };
    socket.on('match_update', handleMatchUpdate);
    return () => {
      socket.off('match_update', handleMatchUpdate);
      socket.disconnect();
    };
  }, []);

  const activeCategoryCounts = counts[category] || {
    live: 0,
    upcoming: 0,
    completed: 0,
    all: 0,
  };

  // Compact Live / Upcoming / Past Winners Overview across ALL real matches
  const overview = useMemo(() => {
    const live = allOverviewMatches.filter((m) => m.status === 'live');
    const upcoming = allOverviewMatches.filter((m) => m.status === 'upcoming');
    const completed = allOverviewMatches.filter((m) => m.status === 'completed');
    return { live, upcoming, completed };
  }, [allOverviewMatches]);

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

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    const nextCounts = counts[nextCategory];
    // Smartly switch to whichever status tab actually has real matches if current tab is empty
    if (nextCounts && nextCounts[activeTab] === 0) {
      if (nextCounts.live > 0) setActiveTab('live');
      else if (nextCounts.upcoming > 0) setActiveTab('upcoming');
      else if (nextCounts.completed > 0) setActiveTab('completed');
    }
    navigate(`/matches/category/${nextCategory}`);
  };

  return (
    <div className="space-y-6">
      {/* Page Masthead */}
      <div className="space-y-4 border-b border-navy-750 pb-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            {isDedicatedCategoryPage ? (
              <Link
                to="/matches"
                className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#8b9494] hover:text-[#edece6]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                All Schedule Categories
              </Link>
            ) : (
              <p className="font-stat text-[10px] uppercase tracking-[0.16em] text-live-400">
                Verified Real Matches
              </p>
            )}
            <h1 className="mt-1 font-display text-3xl font-extrabold uppercase tracking-tight text-[#f4f3ee] sm:text-4xl">
              {isDedicatedCategoryPage
                ? CATEGORY_TABS.find((c) => c.id === category)?.label
                : 'Match Schedule & Results'}
            </h1>
          </div>

          <div
            role="tablist"
            aria-label="Match status tabs"
            className="flex items-center gap-5"
          >
            {STATUS_TABS.map((tab) => {
              const isActive = activeTab === tab.id;
              const n = activeCategoryCounts[tab.id] ?? 0;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-baseline gap-1.5 border-b-2 pb-1.5 text-xs font-semibold uppercase tracking-[0.08em] transition-colors ${isActive
                    ? 'border-live-500 text-[#edece6]'
                    : 'border-transparent text-[#6b7475] hover:text-[#edece6]'
                    }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-stat text-[10px] text-[#8b9494]">{n}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Headline Match Spotlight (Live first, else soonest upcoming match) */}
        {!isDedicatedCategoryPage && (() => {
          const spotlight = overview.live[0] || overview.upcoming[0];
          if (!spotlight && overviewLoading) {
            return (
              <div className="h-[104px] animate-pulse rounded-2xl border border-navy-750 bg-navy-900" />
            );
          }
          if (!spotlight) return null;
          const isSpotLive = spotlight.status === 'live';
          const spotHref = isSpotLive
            ? `/?match=${encodeURIComponent(spotlight.matchId)}`
            : `/matches/${spotlight.matchId}`;

          return (
            <Link
              to={spotHref}
              className="kb-card-hover pitch-lines group block rounded-2xl border border-navy-700 bg-navy-900 p-4 hover:border-live-500/70 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1.5 font-stat font-semibold uppercase tracking-[0.14em] text-amber-glow">
                  {isSpotLive ? (
                    <>
                      <span className="live-dot h-1.5 w-1.5 rounded-full bg-wicket-500" />
                      Headline · Live Now
                    </>
                  ) : (
                    'Headline · Next Up'
                  )}
                </span>
                <span className="font-stat uppercase tracking-wider text-[#8b9494]">
                  {spotlight.format} · {spotlight.tournament}
                </span>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
                <div className="flex min-w-0 items-center gap-3">
                  <TeamLogo team={spotlight.battingTeam} size="md" className="!rounded-md" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-2xl font-extrabold uppercase tracking-tight text-[#f4f3ee] sm:text-3xl">
                      {displayTeamName(spotlight.battingTeam)}{' '}
                      <span className="font-normal text-[#6b7475]">vs</span>{' '}
                      {displayTeamName(spotlight.bowlingTeam)}
                    </p>
                    <p className="mt-0.5 text-xs text-[#9ca3a3]">
                      {spotlight.statusText || 'Upcoming match'}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-4">
                  <span className="font-score text-2xl font-extrabold text-live-400 sm:text-3xl">
                    {isSpotLive
                      ? `${spotlight.runs}/${spotlight.wickets} (${spotlight.overs})`
                      : formatCountdown(spotlight.startTime, nowMs)}
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-[#6b7475] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-live-400" />
                </div>
              </div>
            </Link>
          );
        })()}

        {/* Live / Upcoming / Past Matches & Winners Overview Strip (hidden on dedicated category page) */}
        {!isDedicatedCategoryPage && (
          <div className="grid grid-cols-1 gap-px bg-navy-750 p-px md:grid-cols-3">
            {/* Live Overview */}
            <div className="bg-navy-900 p-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-navy-800 pb-1.5">
                <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold uppercase tracking-wide text-[#edece6]">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-wicket-500" />
                  Live Now
                </span>
                <span className="font-stat text-xs font-semibold text-wicket-400">
                  {counts.total?.live ?? overview.live.length}
                </span>
              </div>
              {overviewLoading && overview.live.length === 0 ? (
                <div className="space-y-2 py-0.5">
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-navy-800" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-navy-800" />
                </div>
              ) : overview.live.length === 0 ? (
                <p className="text-[11px] text-[#6b7475]">No live matches right now.</p>
              ) : (
                <div className="space-y-1.5">
                  {overview.live.slice(0, 4).map((m) => (
                    <Link
                      key={m.matchId}
                      to={`/?match=${encodeURIComponent(m.matchId)}`}
                      className="flex items-center justify-between gap-2 text-[11px] transition-colors hover:text-live-400"
                    >
                      <span className="truncate font-medium text-[#edece6]">
                        {displayTeamName(m.battingTeam)} vs {displayTeamName(m.bowlingTeam)}
                      </span>
                      <span className="font-stat shrink-0 text-[#9ca3a3]">
                        {m.runs}/{m.wickets} ({m.overs})
                      </span>
                    </Link>
                  ))}
                </div>
              )}
              <Link
                to="/?match=demo"
                className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-amber-glow/40 bg-amber-glow/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-glow transition-colors hover:bg-amber-glow/20"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="live-dot h-1.5 w-1.5 rounded-full bg-amber-glow" />
                  Demo Live · IND vs AUS
                </span>
                <span className="font-stat text-[10px] uppercase tracking-wider">Open</span>
              </Link>
            </div>

            {/* Upcoming Overview */}
            <div className="bg-navy-900 p-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-navy-800 pb-1.5">
                <span className="font-display text-sm font-bold uppercase tracking-wide text-[#edece6]">
                  Upcoming
                </span>
                <span className="font-stat text-xs font-semibold text-pitch-400">
                  {counts.total?.upcoming ?? overview.upcoming.length}
                </span>
              </div>
              {overviewLoading && overview.upcoming.length === 0 ? (
                <div className="space-y-2 py-0.5">
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-navy-800" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-navy-800" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-navy-800" />
                </div>
              ) : overview.upcoming.length === 0 ? (
                <p className="text-[11px] text-[#6b7475]">No upcoming fixtures yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {overview.upcoming.slice(0, 4).map((m) => (
                    <Link
                      key={m.matchId}
                      to={`/matches/${m.matchId}`}
                      className="flex items-center justify-between gap-2 text-[11px] transition-colors hover:text-live-400"
                    >
                      <span className="truncate font-medium text-[#edece6]">
                        {displayTeamName(m.battingTeam)} vs {displayTeamName(m.bowlingTeam)}
                      </span>
                      <span className="font-stat shrink-0 text-amber-glow">
                        {formatCountdown(m.startTime, nowMs)}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Past Matches & Winners Overview */}
            <div className="bg-navy-900 p-3.5">
              <div className="mb-2 flex items-center justify-between border-b border-navy-800 pb-1.5">
                <span className="font-display text-sm font-bold uppercase tracking-wide text-[#edece6]">
                  Recent Winners
                </span>
                <span className="font-stat text-xs font-semibold text-amber-glow">
                  {counts.total?.completed ?? overview.completed.length}
                </span>
              </div>
              {overviewLoading && overview.completed.length === 0 ? (
                <div className="space-y-2 py-0.5">
                  <div className="h-3.5 w-4/5 animate-pulse rounded bg-navy-800" />
                  <div className="h-3.5 w-2/3 animate-pulse rounded bg-navy-800" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-navy-800" />
                </div>
              ) : overview.completed.length === 0 ? (
                <p className="text-[11px] text-[#6b7475]">No finished results yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {overview.completed.slice(0, 4).map((m) => (
                    <Link
                      key={m.matchId}
                      to={`/matches/${m.matchId}`}
                      className="flex items-center justify-between gap-2 text-[11px] transition-colors hover:text-live-400"
                    >
                      <span className="truncate text-[#9ca3a3]">
                        {displayTeamName(m.battingTeam)} vs {displayTeamName(m.bowlingTeam)}
                      </span>
                      <span className="shrink-0 font-semibold text-amber-glow">
                        {m.winnerTeam ? `${m.winnerTeam} won` : 'No result'}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3 Separate Real Match Category Options (navigates to dedicated page) */}
        {!isDedicatedCategoryPage && (
          <div
            role="tablist"
            aria-label="Match categories"
            className="grid grid-cols-1 gap-px bg-navy-750 p-px sm:grid-cols-3"
          >
            {CATEGORY_TABS.map((cat) => {
              const isSelected = category === cat.id;
              const catCount = counts[cat.id] || { live: 0, upcoming: 0, completed: 0, all: 0 };
              return (
                <button
                  key={cat.id}
                  role="tab"
                  aria-selected={isSelected}
                  type="button"
                  onClick={() => handleCategoryChange(cat.id)}
                  className={`flex items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${isSelected
                    ? 'bg-navy-850 text-[#f4f3ee] ring-1 ring-inset ring-live-500/70'
                    : 'bg-navy-900 text-[#9ca3a3] hover:bg-navy-850/60 hover:text-[#edece6]'
                    }`}
                >
                  <div className="min-w-0">
                    <span className="block truncate font-display text-base font-bold uppercase tracking-wide">
                      {cat.label}
                    </span>
                    <span className="font-stat mt-0.5 block text-[10px] uppercase tracking-wider text-[#6b7475]">
                      {catCount.live} live &middot; {catCount.upcoming} upcoming &middot;{' '}
                      {catCount.completed} results
                    </span>
                  </div>
                  <span
                    className={`font-score shrink-0 text-2xl font-extrabold ${isSelected ? 'text-live-400' : 'text-[#6b7475]'
                      }`}
                  >
                    {catCount.all}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Clean Single-Row Search & Format Filter */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
          <div className="relative w-full sm:min-w-[220px] sm:flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6b7475]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search team, state, country, venue, or series…"
              className="w-full border border-navy-750 bg-navy-900 py-2 pl-9 pr-3 text-xs text-[#edece6] placeholder-[#6b7475] outline-none focus:border-live-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by team"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="w-full min-w-0 border border-navy-750 bg-navy-900 px-3 py-2 text-xs text-[#edece6] outline-none focus:border-live-500 sm:w-auto sm:max-w-[200px]"
            >
              <option value="">All teams</option>
              {availableCountries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="no-scrollbar flex max-w-full items-center overflow-x-auto border border-navy-750 bg-navy-900">
              {FORMATS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormat(fmt)}
                  className={`shrink-0 px-2.5 py-2 font-stat text-[10px] font-semibold uppercase tracking-wider transition-colors ${format === fmt
                    ? 'bg-live-500 text-[#f4f3ee]'
                    : 'text-[#8b9494] hover:text-[#edece6]'
                    }`}
                >
                  {fmt}
                </button>
              ))}
            </div>

            {(country || search || format !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setCountry('');
                  setSearch('');
                  setFormat('ALL');
                }}
                className="text-xs font-medium text-[#8b9494] underline underline-offset-4 hover:text-[#edece6]"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {!loading && !providerConfigured && (
        <p className="rounded-xl border border-navy-750 bg-navy-900 px-3.5 py-2 text-xs text-[#61746a]">
          Live match schedule updates automatically when connected.
        </p>
      )}

      {loading && (
        <div className="divide-y divide-navy-800 border border-navy-750 bg-navy-900">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse bg-navy-900" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="border-l-2 border-wicket-500 bg-navy-900 p-4 text-xs text-wicket-400"
        >
          {error}
        </div>
      )}

      {!loading && !error && grouped.length === 0 && (
        <div className="border border-dashed border-navy-750 bg-navy-900/50 px-4 py-10 text-center">
          <p className="font-display text-lg font-bold uppercase tracking-wide text-[#edece6]">
            No {activeTab === 'completed' ? 'results' : activeTab} matches in{' '}
            {CATEGORY_TABS.find((c) => c.id === category)?.label}
          </p>
          <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#8b9494]">
            {category === 'india_intl'
              ? 'No India international matches are scheduled in this window right now.'
              : 'Try switching between Live, Upcoming, and Results, or clearing your search filters.'}
          </p>
          {category === 'india_intl' && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => handleCategoryChange('india_state')}
                className="border border-navy-700 bg-navy-850 px-3.5 py-1.5 font-semibold text-[#edece6] hover:border-live-500"
              >
                View India State ({counts.india_state?.all ?? 0})
              </button>
              <button
                type="button"
                onClick={() => handleCategoryChange('international')}
                className="border border-navy-700 bg-navy-850 px-3.5 py-1.5 font-semibold text-[#edece6] hover:border-live-500"
              >
                View Other International ({counts.international?.all ?? 0})
              </button>
            </div>
          )}
        </div>
      )}

      {!loading &&
        !error &&
        activeTab === 'completed' &&
        matches.length > 0 && (
          <section className="border border-navy-750 bg-navy-900">
            <div className="flex items-center justify-between border-b border-navy-800 bg-navy-850/70 px-4 py-2 sm:px-5">
              <h2 className="font-display text-sm font-bold uppercase tracking-[0.08em] text-[#edece6]">
                Winners Summary ({matches.length} Finished Matches)
              </h2>
              <span className="font-stat text-[10px] uppercase tracking-wider text-amber-glow">
                Official Results
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-navy-800 text-[10px] font-semibold uppercase tracking-wider text-[#6b7475]">
                    <th className="px-4 py-2 sm:px-5">Match</th>
                    <th className="px-3 py-2">Format</th>
                    <th className="px-3 py-2">Winner</th>
                    <th className="px-4 py-2 text-right sm:px-5">Margin / Result</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-800">
                  {matches.map((m) => (
                    <tr key={`win-${m.matchId}`} className="hover:bg-navy-850/60">
                      <td className="px-4 py-2.5 sm:px-5">
                        <Link
                          to={`/matches/${m.matchId}`}
                          className="font-medium text-[#edece6] hover:text-live-400"
                        >
                          {displayTeamName(m.battingTeam)} vs {displayTeamName(m.bowlingTeam)}
                        </Link>
                      </td>
                      <td className="font-stat px-3 py-2.5 text-[10px] uppercase text-[#8b9494]">
                        {m.format}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-amber-glow">
                        {m.winnerTeam || 'No result'}
                      </td>
                      <td className="px-4 py-2.5 text-right text-[#9ca3a3] sm:px-5">
                        {m.winMargin ? `Won by ${m.winMargin}` : m.statusText || 'Completed'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

      {!loading &&
        !error &&
        grouped.map((dateGroup) => (
          <section key={dateGroup.date} className="space-y-4">
            <h2 className="flex items-center gap-2.5 border-b border-navy-800 pb-1.5 font-display text-lg font-bold uppercase tracking-wide text-[#edece6]">
              <span className="h-3.5 w-1 bg-live-500" />
              {dateGroup.date}
            </h2>

            {dateGroup.series.map((seriesGroup) => (
              <div
                key={seriesGroup.name}
                className="border border-navy-750 bg-navy-900"
              >
                <div className="border-b border-navy-800 bg-navy-850/70 px-4 py-2 text-xs font-semibold uppercase tracking-[0.06em] text-[#b5bcbc] sm:px-5">
                  {seriesGroup.name}
                </div>

                <div className="divide-y divide-navy-800">
                  {seriesGroup.items.map((match) => (
                    <FixtureRow key={match.matchId} match={match} nowMs={nowMs} />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ))}
    </div>
  );
}
