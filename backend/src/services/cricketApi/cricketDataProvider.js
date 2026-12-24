import { env } from '../../config/env.js';
import { getCached, setCached } from './cache.js';

const normalizeFormat = (rawType = '') => {
  const t = String(rawType).toUpperCase();
  if (t.includes('TEST')) return 'TEST';
  if (t.includes('ODI')) return 'ODI';
  if (t.includes('T20')) return 'T20';
  return 'OTHER';
};

const deriveTeamCode = (name = '') => {
  const clean = name.trim();
  if (!clean) return 'TBC';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
  return words
    .map((w) => w[0])
    .join('')
    .slice(0, 4)
    .toUpperCase();
};

const parseUtcDate = (raw) => {
  if (!raw) return null;
  const s = String(raw).trim();
  const iso = /[Zz]|[+-]\d{2}:\d{2}$/.test(s) ? s : `${s}Z`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
};

const normalizeStatus = (m) => {
  const statusText = String(m.status || '').toLowerCase();
  if (m.matchEnded || statusText.includes(' won by ') || statusText.includes('no result') || statusText.includes('tied')) {
    return 'completed';
  }
  if (
    statusText.includes('match starts at') ||
    statusText.includes('not started') ||
    statusText.includes('upcoming')
  ) {
    return 'upcoming';
  }
  if (m.matchStarted) return 'live';
  return 'upcoming';
};

const parseWinnerAndMargin = (statusText = '') => {
  const match = String(statusText).match(/^(.+?)\s+won\s+by\s+(.+)$/i);
  if (!match) return { winnerTeam: '', winMargin: '' };
  return {
    winnerTeam: match[1].trim(),
    winMargin: match[2].trim(),
  };
};

const extractTournament = (m) => {
  if (m.series && String(m.series).trim()) return String(m.series).trim();
  const parts = String(m.name || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length >= 3) {
    return parts.slice(2).join(', ');
  }
  return m.matchType ? `${String(m.matchType).toUpperCase()} Cricket` : 'International Cricket';
};

const normalizeCricketDataMatch = (m) => {
  const teamInfo = Array.isArray(m.teamInfo) ? m.teamInfo : [];
  const teams = Array.isArray(m.teams) ? m.teams : [];
  const scores = Array.isArray(m.score) ? m.score : [];

  const t1Name = teamInfo[0]?.name || teams[0] || 'Team A';
  const t2Name = teamInfo[1]?.name || teams[1] || 'Team B';
  const t1Code = teamInfo[0]?.shortname || deriveTeamCode(t1Name);
  const t2Code = teamInfo[1]?.shortname || deriveTeamCode(t2Name);

  const s1 = scores[0] || {};
  const s2 = scores[1] || {};
  const startTime = parseUtcDate(m.dateTimeGMT || m.date);
  const year = startTime ? startTime.getFullYear() : new Date().getFullYear();

  const status = normalizeStatus(m);
  const statusText = m.status || '';
  const { winnerTeam, winMargin } =
    status === 'completed' ? parseWinnerAndMargin(statusText) : { winnerTeam: '', winMargin: '' };
  const tournament = extractTournament(m);

  return {
    matchId: `cd-${m.id}`,
    isDemo: false,
    source: 'cricketdata',
    externalId: String(m.id),
    title: m.name || `${t1Name} vs ${t2Name}`,
    tournament,
    series: tournament,
    format: normalizeFormat(m.matchType),
    venue: m.venue || 'Venue TBC',
    status,
    statusText,
    lastResult: status === 'completed' ? statusText : '',
    winnerTeam,
    winMargin,
    startTime,
    completedAt: status === 'completed' ? startTime || new Date() : null,
    year,
    battingTeam: {
      code: t1Code,
      name: t1Name,
      logoUrl: teamInfo[0]?.img || '',
    },
    bowlingTeam: {
      code: t2Code,
      name: t2Name,
      logoUrl: teamInfo[1]?.img || '',
    },
    runs: Number(s1.r || 0),
    wickets: Number(s1.w || 0),
    overs: String(s1.o ?? '0.0'),
    firstInningsSummary:
      s2.r !== undefined
        ? {
            code: t2Code,
            name: t2Name,
            runs: Number(s2.r || 0),
            wickets: Number(s2.w || 0),
            overs: String(s2.o ?? '0.0'),
          }
        : { code: '', name: '', runs: 0, wickets: 0, overs: '0.0' },
    inningsSummaries: scores.map((s) => ({
      code: '',
      name: s.inning || '',
      runs: Number(s.r || 0),
      wickets: Number(s.w || 0),
      overs: String(s.o ?? '0.0'),
    })),
    rawSyncedAt: new Date(),
  };
};

export const isCricketApiConfigured = () => Boolean(env.cricketApiKey);

const fetchCricApiEndpoint = async (pathAndQuery) => {
  const url = `${env.cricketApiBaseUrl}/${pathAndQuery}${
    pathAndQuery.includes('?') ? '&' : '?'
  }apikey=${encodeURIComponent(env.cricketApiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);

  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`Cricket API returned HTTP ${resp.status}`);
    }
    const payload = await resp.json();
    if (payload?.status === 'failure') {
      throw new Error(payload?.reason || 'Cricket API rejected the request');
    }
    return Array.isArray(payload?.data) ? payload.data : [];
  } finally {
    clearTimeout(timeout);
  }
};

/**
 * Fetches real live, upcoming, and recently completed matches across countries.
 * Cached for 5 minutes to protect free-tier quota (100 hits/day).
 */
export const fetchCurrentMatchesFromProvider = async () => {
  if (!isCricketApiConfigured()) {
    return { configured: false, matches: [] };
  }

  const cacheKey = 'cricketdata:allMatches';
  const cached = getCached(cacheKey);
  if (cached) {
    return { configured: true, cached: true, matches: cached };
  }

  const [currentRaw, fixturesRaw] = await Promise.all([
    fetchCricApiEndpoint('currentMatches?offset=0').catch(() => []),
    fetchCricApiEndpoint('matches?offset=0').catch(() => []),
  ]);

  // Deduplicate by match id; prefer currentMatches because it includes live score objects
  const byId = new Map();
  for (const raw of fixturesRaw) {
    if (raw?.id) byId.set(String(raw.id), raw);
  }
  for (const raw of currentRaw) {
    if (raw?.id) byId.set(String(raw.id), raw);
  }

  const list = [...byId.values()].map(normalizeCricketDataMatch);
  if (list.length === 0) {
    throw new Error('Cricket API returned no match data.');
  }

  setCached(cacheKey, list, 5 * 60_000);
  return { configured: true, cached: false, matches: list };
};

/**
 * Searches CricketData.org live for a specific country/team/series (cached 5 min).
 */
export const searchMatchesByQueryFromProvider = async (query) => {
  const clean = String(query || '').trim();
  if (!isCricketApiConfigured() || !clean) {
    return [];
  }

  const cacheKey = `cricketdata:search:${clean.toLowerCase()}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const raw = await fetchCricApiEndpoint(
    `matches?offset=0&search=${encodeURIComponent(clean)}`
  );
  const normalized = raw.map(normalizeCricketDataMatch);
  setCached(cacheKey, normalized, 5 * 60_000);
  return normalized;
};
