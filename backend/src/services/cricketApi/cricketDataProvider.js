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

const fetchCricApiPayload = async (pathAndQuery) => {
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
      const reason = String(payload?.reason || 'Cricket API rejected the request');
      const err = new Error(reason);
      if (/blocked|limit|quota/i.test(reason)) {
        err.isRateLimited = true;
      }
      throw err;
    }
    return payload?.data ?? null;
  } finally {
    clearTimeout(timeout);
  }
};

const fetchCricApiEndpoint = async (pathAndQuery) => {
  const data = await fetchCricApiPayload(pathAndQuery);
  return Array.isArray(data) ? data : [];
};

const cleanPlayerImg = (rawUrl) => {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  // Skip CricketData's generic placeholder icon so frontend renders crisp initials instead
  if (/icon512\.png$/i.test(url) || /no[-_]?image/i.test(url)) return '';
  return url;
};

const parseOversToLegalBalls = (oversStr) => {
  const parts = String(oversStr || '0').split('.');
  const full = Number.parseInt(parts[0], 10) || 0;
  const rem = Number.parseInt(parts[1] || '0', 10) || 0;
  return full * 6 + Math.min(5, Math.max(0, rem));
};

export const fetchMatchSquadFromProvider = async (externalId) => {
  const cleanId = String(externalId || '').trim();
  if (!isCricketApiConfigured() || !cleanId) return null;

  const cacheKey = `cricketdata:squad:${cleanId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchCricApiPayload(
    `match_squad?id=${encodeURIComponent(cleanId)}`
  );
  if (!Array.isArray(data)) return [];

  const squads = data.map((team) => ({
    teamName: team.teamName || '',
    shortname: team.shortname || deriveTeamCode(team.teamName || ''),
    img: cleanPlayerImg(team.img) || team.img || '',
    players: Array.isArray(team.players)
      ? team.players.map((p) => ({
          id: String(p.id || ''),
          name: String(p.name || '').trim(),
          role: String(p.role || '').trim(),
          battingStyle: String(p.battingStyle || '').trim(),
          bowlingStyle: String(p.bowlingStyle || '').trim(),
          country: String(p.country || '').trim(),
          playerImg: cleanPlayerImg(p.playerImg),
        })).filter((p) => p.name)
      : [],
  }));

  setCached(cacheKey, squads, 6 * 60 * 60_000);
  return squads;
};

export const fetchMatchScorecardFromProvider = async (
  externalId,
  isCompleted = false,
  expectedBattingTeamName = ''
) => {
  const cleanId = String(externalId || '').trim();
  if (!isCricketApiConfigured() || !cleanId) return null;

  const cacheKey = `cricketdata:scorecard:${cleanId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchCricApiPayload(
    `match_scorecard?id=${encodeURIComponent(cleanId)}`
  );
  if (!data || !Array.isArray(data.scorecard)) {
    return null;
  }

  const scorecardInnings = data.scorecard.map((inn) => {
    const batting = Array.isArray(inn.batting)
      ? inn.batting.map((b) => {
          const dismissalText = String(
            b['dismissal-text'] || b.dismissal || ''
          ).trim();
          const lower = dismissalText.toLowerCase();
          const isNotOut =
            !lower ||
            lower === 'not out' ||
            lower === 'batting' ||
            lower.includes('not out');
          return {
            id: String(b.batsman?.id || ''),
            name: String(b.batsman?.name || 'Batter').trim(),
            dismissal: dismissalText || 'not out',
            runs: Number(b.r || 0),
            balls: Number(b.b || 0),
            fours: Number(b['4s'] || 0),
            sixes: Number(b['6s'] || 0),
            sr: Number(b.sr || 0),
            isOut: !isNotOut,
            isBatting: isNotOut,
          };
        })
      : [];

    const bowling = Array.isArray(inn.bowling)
      ? inn.bowling.map((bw) => ({
          id: String(bw.bowler?.id || ''),
          name: String(bw.bowler?.name || 'Bowler').trim(),
          overs: String(bw.o ?? '0.0'),
          maidens: Number(bw.m || 0),
          runs: Number(bw.r || 0),
          wickets: Number(bw.w || 0),
          econ: Number(bw.eco || bw.econ || 0),
          nb: Number(bw.nb || 0),
          wd: Number(bw.wd || 0),
        }))
      : [];

    const ex = inn.extras || {};
    const tot = inn.totals || {};

    return {
      inning: String(inn.inning || '').trim(),
      batting,
      bowling,
      extras: {
        total: Number(ex.r || 0),
        b: Number(ex.b || 0),
        lb: Number(ex.lb || 0),
        w: Number(ex.w || 0),
        nb: Number(ex.nb || 0),
        p: Number(ex.p || 0),
      },
      totals: {
        r: Number(tot.R || tot.r || 0),
        w: Number(tot.W || tot.w || 0),
        o: String(tot.O ?? tot.o ?? '0.0'),
      },
    };
  });

  // Derive current batting & bowling tables from the latest innings ONLY when it matches the active batting team
  const latestInn = scorecardInnings[scorecardInnings.length - 1] || null;
  const expectedLower = String(expectedBattingTeamName || '').trim().toLowerCase();
  const latestInnName = String(latestInn?.inning || '').trim().toLowerCase();
  const matchesBattingTeam =
    !expectedLower || !latestInnName || latestInnName.includes(expectedLower);

  const activeBatters =
    latestInn && matchesBattingTeam
      ? latestInn.batting
          .filter((b) => b.isBatting && !b.isOut)
          .slice(-2)
          .map((b, idx) => ({
            name: b.name,
            runs: b.runs,
            balls: b.balls,
            fours: b.fours,
            sixes: b.sixes,
            isOut: false,
            dismissal: b.dismissal,
            onStrike: idx === 0,
          }))
      : [];

  const allBatters = latestInn
    ? latestInn.batting.map((b) => ({
        name: b.name,
        runs: b.runs,
        balls: b.balls,
        fours: b.fours,
        sixes: b.sixes,
        isOut: b.isOut,
        dismissal: b.dismissal,
        onStrike: false,
      }))
    : [];

  const allBowlers = latestInn
    ? latestInn.bowling.map((bw) => ({
        name: bw.name,
        legalBalls: parseOversToLegalBalls(bw.overs),
        runs: bw.runs,
        wickets: bw.wickets,
        maidens: bw.maidens,
      }))
    : [];

  const result = {
    scorecardInnings,
    activeBatters,
    allBatters,
    allBowlers,
    currentBowlerIdx: matchesBattingTeam && allBowlers.length > 0 ? allBowlers.length - 1 : -1,
    extras: latestInn?.extras?.total || 0,
    wides: latestInn?.extras?.w || 0,
    noBalls: latestInn?.extras?.nb || 0,
  };

  const ttlMs = isCompleted ? 24 * 60 * 60_000 : 2 * 60_000;
  setCached(cacheKey, result, ttlMs);
  return result;
};

/**
 * Fetches real ball-by-ball commentary from CricketData.org (match_bbb).
 * Returns [] if the match or API plan does not include BBB data.
 */
export const fetchMatchBbbFromProvider = async (externalId, isCompleted = false) => {
  const cleanId = String(externalId || '').trim();
  if (!isCricketApiConfigured() || !cleanId) return [];

  const cacheKey = `cricketdata:bbb:${cleanId}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const data = await fetchCricApiPayload(
    `match_bbb?id=${encodeURIComponent(cleanId)}`
  );
  const rawList = Array.isArray(data?.bbb)
    ? data.bbb
    : Array.isArray(data)
      ? data
      : [];

  const normalized = rawList
    .slice(-60)
    .map((item, idx) => {
      const runs = Number(item.r ?? item.runs ?? 0);
      const isWicket = Boolean(item.w || item.isWicket || String(item.event || '').toLowerCase() === 'w');
      const overVal = item.o ?? item.over ?? idx;
      const outcome = isWicket
        ? 'W'
        : String(item.e || item.event || item.outcome || (runs >= 0 ? runs : '0')).toUpperCase();
      return {
        seq: Number(item.n ?? item.seq ?? idx + 1),
        over: Math.floor(Number(overVal) || 0),
        overBall: String(overVal),
        batter: String(item.batter?.name || item.batter || item.batsman || 'Batter'),
        bowler: String(item.bowler?.name || item.bowler || 'Bowler'),
        outcome: ['0', '1', '2', '3', '4', '6', 'W', 'WD', 'NB'].includes(outcome)
          ? outcome === 'WD' ? 'Wd' : outcome === 'NB' ? 'Nb' : outcome
          : String(runs),
        runs,
        isWicket,
        isLegal: outcome !== 'WD' && outcome !== 'NB',
        scoreAfter: String(item.score || ''),
        oversAfter: String(overVal),
        commentary: String(item.c || item.commentary || item.text || '').trim(),
      };
    })
    .filter((b) => b.commentary || b.scoreAfter || b.batter !== 'Batter');

  const ttlMs = isCompleted ? 24 * 60 * 60_000 : 2 * 60_000;
  setCached(cacheKey, normalized, ttlMs);
  return normalized;
};

const parseCricScoreTeam = (raw = '') => {
  const s = String(raw || '').trim();
  const bracket = s.match(/^(.+?)\s*\[([^\]]+)\]\s*$/);
  if (bracket) {
    return {
      name: bracket[1].trim(),
      code: bracket[2].trim().toUpperCase(),
    };
  }
  return {
    name: s || 'Team TBC',
    code: deriveTeamCode(s),
  };
};

const parseCricScoreInnings = (raw = '') => {
  const s = String(raw || '').trim();
  if (!s) return null;
  // Matches formats like "68/4 (9)", "130/3 (20)", "245/8 (48.2 ov)", or "210 (45.1)"
  const match = s.match(/(\d+)(?:\/(\d+))?\s*(?:\(([\d.]+))?/);
  if (!match) return null;
  return {
    runs: Number(match[1] || 0),
    wickets: match[2] !== undefined ? Number(match[2]) : 10,
    overs: match[3] ? String(match[3]) : '0.0',
  };
};

const normalizeCricScoreMatch = (m) => {
  const t1 = parseCricScoreTeam(m.t1);
  const t2 = parseCricScoreTeam(m.t2);
  const s1 = parseCricScoreInnings(m.t1s);
  const s2 = parseCricScoreInnings(m.t2s);
  const startTime = parseUtcDate(m.dateTimeGMT);
  const year = startTime ? startTime.getFullYear() : new Date().getFullYear();

  const ms = String(m.ms || '').toLowerCase();
  const statusText = String(m.status || '').trim();
  let status = 'upcoming';
  if (ms === 'live') status = 'live';
  else if (ms === 'result') status = 'completed';
  else if (ms === 'fixture') status = 'upcoming';
  else status = normalizeStatus(m);

  const { winnerTeam, winMargin } =
    status === 'completed' ? parseWinnerAndMargin(statusText) : { winnerTeam: '', winMargin: '' };
  const tournament = String(m.series || '').trim() || `${String(m.matchType || 'Cricket').toUpperCase()} Match`;

  const inningsSummaries = [];
  if (s1) inningsSummaries.push({ code: t1.code, name: `${t1.name} Innings`, ...s1 });
  if (s2) inningsSummaries.push({ code: t2.code, name: `${t2.name} Innings`, ...s2 });

  return {
    matchId: `cd-${m.id}`,
    isDemo: false,
    source: 'cricketdata',
    externalId: String(m.id),
    title: `${t1.name} vs ${t2.name} · ${tournament}`,
    tournament,
    series: tournament,
    format: normalizeFormat(m.matchType),
    venue: m.venue || tournament,
    status,
    statusText,
    lastResult: status === 'completed' ? statusText : '',
    winnerTeam,
    winMargin,
    startTime,
    completedAt: status === 'completed' ? startTime || new Date() : null,
    year,
    battingTeam: {
      code: t1.code,
      name: t1.name,
      logoUrl: cleanPlayerImg(m.t1img) || '',
    },
    bowlingTeam: {
      code: t2.code,
      name: t2.name,
      logoUrl: cleanPlayerImg(m.t2img) || '',
    },
    runs: s1 ? s1.runs : 0,
    wickets: s1 ? s1.wickets : 0,
    overs: s1 ? s1.overs : '0.0',
    firstInningsSummary: s2
      ? {
          code: t2.code,
          name: t2.name,
          runs: s2.runs,
          wickets: s2.wickets,
          overs: s2.overs,
        }
      : { code: '', name: '', runs: 0, wickets: 0, overs: '0.0' },
    inningsSummaries,
    rawSyncedAt: new Date(),
  };
};

/**
 * Fetches ALL real live, upcoming, and completed matches worldwide in a SINGLE
 * CricketData.org API hit via /v1/cricScore (~170+ matches including India Intl,
 * International, and India State domestic tournaments). Cached for 15 minutes.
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

  const rawList = await fetchCricApiEndpoint('cricScore');
  const list = rawList
    .filter((m) => m && m.id)
    .map(normalizeCricScoreMatch);

  if (list.length === 0) {
    throw new Error('Cricket API returned no match data.');
  }

  setCached(cacheKey, list, 15 * 60_000);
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
