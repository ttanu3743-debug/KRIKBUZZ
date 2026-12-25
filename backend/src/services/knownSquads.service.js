import { Match } from '../models/Match.js';

const norm = (value = '') =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const matchesTeam = (candidate = '', teamName = '', teamCode = '') => {
  const c = norm(candidate);
  const n = norm(teamName);
  const code = norm(teamCode);
  if (!c) return false;
  if (n && (c === n || (n.length >= 4 && c.includes(n)) || (c.length >= 4 && n.includes(c)))) {
    return true;
  }
  if (code && code.length >= 3 && c === code) return true;
  return false;
};

const collectTeamPlayers = (team, docs) => {
  const teamName = String(team?.name || '').trim();
  const teamCode = String(team?.code || '').trim();
  if (!teamName || norm(teamName) === 'tbc') return null;

  const byKey = new Map();
  const addPlayer = (p) => {
    const cleanName = String(p?.name || '').trim();
    const key = norm(cleanName);
    if (!key || byKey.has(key)) return;
    byKey.set(key, {
      id: String(p?.id || ''),
      name: cleanName,
      role: String(p?.role || '').trim(),
      battingStyle: String(p?.battingStyle || '').trim(),
      bowlingStyle: String(p?.bowlingStyle || '').trim(),
      country: String(p?.country || '').trim(),
      playerImg: String(p?.playerImg || '').trim(),
    });
  };

  for (const doc of docs) {
    for (const sq of doc.squads || []) {
      if (
        matchesTeam(sq.teamName, teamName, teamCode) ||
        matchesTeam(sq.shortname, teamName, teamCode)
      ) {
        for (const p of sq.players || []) addPlayer(p);
      }
    }

    const t1Name = doc.battingTeam?.name || '';
    const t2Name = doc.bowlingTeam?.name || '';
    const docHasThisTeam =
      matchesTeam(t1Name, teamName, teamCode) || matchesTeam(t2Name, teamName, teamCode);

    if (!docHasThisTeam) continue;

    for (const inn of doc.scorecardInnings || []) {
      const innLabel = String(inn.inning || '').toLowerCase();
      const beforeInning = innLabel.replace(/\binning\s*\d*.*$/i, '').trim();
      const parts = beforeInning.split(',').map((s) => s.trim()).filter(Boolean);
      const battingLabel = parts[parts.length - 1] || beforeInning;
      const isBattingThisTeam = matchesTeam(battingLabel, teamName, teamCode);
      const isBowlingThisTeam =
        !isBattingThisTeam &&
        ((parts.length > 1 && matchesTeam(parts[0], teamName, teamCode)) ||
          (parts.length === 1 && docHasThisTeam));

      if (isBattingThisTeam) {
        for (const b of inn.batting || []) {
          addPlayer({ id: b.id, name: b.name, role: 'Batter' });
        }
      } else if (isBowlingThisTeam) {
        for (const bw of inn.bowling || []) {
          addPlayer({ id: bw.id, name: bw.name, role: 'Bowler' });
        }
      }
    }
  }

  if (byKey.size === 0) return null;
  return {
    teamName,
    shortname: teamCode || teamName.slice(0, 3).toUpperCase(),
    img: team?.logoUrl || '',
    players: [...byKey.values()],
  };
};

export const buildKnownTeamSquads = async (match) => {
  if (!match || match.isDemo) return { squads: [], squadSource: '' };
  if (Array.isArray(match.squads) && match.squads.length > 0) {
    return { squads: match.squads, squadSource: 'match' };
  }

  const candidateDocs = await Match.find({
    isDemo: false,
    $or: [{ 'squads.0': { $exists: true } }, { 'scorecardInnings.0': { $exists: true } }],
  })
    .select('battingTeam bowlingTeam squads scorecardInnings rawSyncedAt')
    .sort({ rawSyncedAt: -1 })
    .limit(40)
    .lean();

  if (candidateDocs.length === 0) {
    return { squads: [], squadSource: '' };
  }

  const derived = [];
  const batSquad = collectTeamPlayers(match.battingTeam, candidateDocs);
  const bowlSquad = collectTeamPlayers(match.bowlingTeam, candidateDocs);
  if (batSquad) derived.push(batSquad);
  if (bowlSquad) derived.push(bowlSquad);

  if (derived.length === 0) {
    return { squads: [], squadSource: '' };
  }

  return { squads: derived, squadSource: 'recent_match' };
};

