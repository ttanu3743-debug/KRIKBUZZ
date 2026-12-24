export const TEAMS_META = {
  IND: {
    code: 'IND',
    name: 'India',
    captain: 'R. Sharma',
    captainPhoto: '/players/ind-captain.jpg',
    jerseyAccent: 'bg-[#1c56a3]',
    players: [
      { name: 'R. Sharma', role: 'Batter', isCaptain: true },
      { name: 'S. Gill', role: 'Batter' },
      { name: 'V. Kohli', role: 'Batter' },
      { name: 'S. Yadav', role: 'Batter' },
      { name: 'H. Pandya', role: 'All-rounder' },
      { name: 'R. Pant', role: 'WK-Batter', isWK: true },
      { name: 'R. Jadeja', role: 'All-rounder' },
      { name: 'A. Patel', role: 'All-rounder' },
      { name: 'K. Yadav', role: 'Bowler' },
      { name: 'J. Bumrah', role: 'Bowler' },
      { name: 'M. Siraj', role: 'Bowler' },
    ],
  },
  AUS: {
    code: 'AUS',
    name: 'Australia',
    captain: 'P. Cummins',
    captainPhoto: '/players/aus-captain.jpg',
    jerseyAccent: 'bg-[#d9a520]',
    players: [
      { name: 'T. Head', role: 'Batter' },
      { name: 'M. Marsh', role: 'All-rounder' },
      { name: 'S. Smith', role: 'Batter' },
      { name: 'G. Maxwell', role: 'All-rounder' },
      { name: 'M. Stoinis', role: 'All-rounder' },
      { name: 'J. Inglis', role: 'WK-Batter', isWK: true },
      { name: 'T. David', role: 'Batter' },
      { name: 'P. Cummins', role: 'Bowler', isCaptain: true },
      { name: 'M. Starc', role: 'Bowler' },
      { name: 'A. Zampa', role: 'Bowler' },
      { name: 'J. Hazlewood', role: 'Bowler' },
    ],
  },
};

export function getTeamMeta(code) {
  return TEAMS_META[code] || TEAMS_META.IND;
}
