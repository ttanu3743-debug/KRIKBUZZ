const INDIA_STATE_TOURNAMENT_RE =
  /vijay hazare|ranji trophy|syed mushtaq|duleep trophy|deodhar trophy|irani cup|indian premier league|\bipl\b|\bwpl\b|tamil nadu premier|\btnpl\b|karnataka premier|maharaja trophy|kerala cricket league|delhi premier|bengal pro|up t20|upt20|maharashtra premier|saurashtra premier/i;

const INDIA_NATIONAL_TEAM_RE = /^india(\s+(women|w|a|u19|under-?19|men|xi))?$/i;

const INDIAN_STATE_TEAMS = [
  'andhra',
  'arunachal pradesh',
  'assam',
  'baroda',
  'bengal',
  'bihar',
  'chandigarh',
  'chhattisgarh',
  'delhi',
  'goa',
  'gujarat',
  'haryana',
  'himachal pradesh',
  'hyderabad',
  'jammu and kashmir',
  'jammu & kashmir',
  'jharkhand',
  'karnataka',
  'kerala',
  'madhya pradesh',
  'maharashtra',
  'manipur',
  'meghalaya',
  'mizoram',
  'mumbai',
  'nagaland',
  'odisha',
  'puducherry',
  'pondicherry',
  'punjab',
  'railways',
  'rajasthan',
  'saurashtra',
  'services',
  'sikkim',
  'tamil nadu',
  'tripura',
  'uttar pradesh',
  'uttarakhand',
  'vidarbha',
];

const isIndianStateTeam = (name = '') => {
  const n = String(name).trim().toLowerCase();
  if (!n) return false;
  return INDIAN_STATE_TEAMS.some((st) => n === st || n.startsWith(`${st} `) || n.includes(`${st} women`));
};

/**
 * Classifies a real cricket match into one of the three user-requested categories:
 * - 'india_state'   -> Domestic / State matches in India
 * - 'india_intl'    -> India vs another country
 * - 'international' -> All other international matches
 */
export const classifyMatchCategory = (match) => {
  const t1 = String(match?.battingTeam?.name || '').trim();
  const t2 = String(match?.bowlingTeam?.name || '').trim();
  const tour = String(match?.tournament || match?.series || '').trim();
  const title = String(match?.title || '').trim();

  const t1India = INDIA_NATIONAL_TEAM_RE.test(t1);
  const t2India = INDIA_NATIONAL_TEAM_RE.test(t2);
  const t1State = isIndianStateTeam(t1);
  const t2State = isIndianStateTeam(t2);

  if (
    INDIA_STATE_TOURNAMENT_RE.test(tour) ||
    INDIA_STATE_TOURNAMENT_RE.test(title) ||
    t1State ||
    t2State
  ) {
    return 'india_state';
  }

  if (t1India || t2India) {
    return 'india_intl';
  }

  return 'international';
};
