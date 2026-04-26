// Sports configuration - add/remove sports, leagues, and teams here
const SPORTS = {
  football: {
    name: '⚽ Football',
    leagues: {
      'premier-league': {
        name: 'Premier League',
        teams: {
          'arsenal': 'Arsenal',
          'aston-villa': 'Aston Villa',
          'bournemouth': 'Bournemouth',
          'brentford': 'Brentford',
          'brighton': 'Brighton',
          'chelsea': 'Chelsea',
          'crystal-palace': 'Crystal Palace',
          'everton': 'Everton',
          'fulham': 'Fulham',
          'ipswich': 'Ipswich Town',
          'leicester': 'Leicester City',
          'liverpool': 'Liverpool',
          'man-city': 'Manchester City',
          'man-utd': 'Manchester United',
          'newcastle': 'Newcastle United',
          'nott-forest': 'Nottingham Forest',
          'southampton': 'Southampton',
          'tottenham': 'Tottenham Hotspur',
          'west-ham': 'West Ham United',
          'wolves': 'Wolverhampton',
        },
      },
      'la-liga': {
        name: 'La Liga',
        teams: {
          'real-madrid': 'Real Madrid',
          'barcelona': 'Barcelona',
          'atletico-madrid': 'Atletico Madrid',
          'sevilla': 'Sevilla',
          'real-sociedad': 'Real Sociedad',
          'villarreal': 'Villarreal',
          'athletic-bilbao': 'Athletic Bilbao',
          'betis': 'Real Betis',
        },
      },
      'serie-a': {
        name: 'Serie A',
        teams: {
          'inter-milan': 'Inter Milan',
          'ac-milan': 'AC Milan',
          'juventus': 'Juventus',
          'napoli': 'Napoli',
          'roma': 'AS Roma',
          'atalanta': 'Atalanta',
          'lazio': 'Lazio',
        },
      },
      'bundesliga': {
        name: 'Bundesliga',
        teams: {
          'bayern-munich': 'Bayern Munich',
          'dortmund': 'Borussia Dortmund',
          'leverkusen': 'Bayer Leverkusen',
          'rb-leipzig': 'RB Leipzig',
          'frankfurt': 'Eintracht Frankfurt',
        },
      },
      'champions-league': {
        name: 'Champions League',
        teams: {
          'cl-all': 'All Teams',
        },
      },
    },
  },
  basketball: {
    name: '🏀 Basketball',
    leagues: {
      'nba': {
        name: 'NBA',
        teams: {
          'lakers': 'LA Lakers',
          'celtics': 'Boston Celtics',
          'warriors': 'Golden State Warriors',
          'bucks': 'Milwaukee Bucks',
          'nuggets': 'Denver Nuggets',
          'heat': 'Miami Heat',
          'suns': 'Phoenix Suns',
          'sixers': 'Philadelphia 76ers',
          'knicks': 'New York Knicks',
          'mavericks': 'Dallas Mavericks',
        },
      },
    },
  },
  tennis: {
    name: '🎾 Tennis',
    leagues: {
      'atp': {
        name: 'ATP Tour',
        teams: {
          'atp-all': 'All Players',
        },
      },
      'wta': {
        name: 'WTA Tour',
        teams: {
          'wta-all': 'All Players',
        },
      },
    },
  },
  cricket: {
    name: '🏏 Cricket',
    leagues: {
      'ipl': {
        name: 'IPL',
        teams: {
          'csk': 'Chennai Super Kings',
          'mi': 'Mumbai Indians',
          'rcb': 'Royal Challengers Bangalore',
          'kkr': 'Kolkata Knight Riders',
          'dc': 'Delhi Capitals',
          'srh': 'Sunrisers Hyderabad',
        },
      },
      'international': {
        name: 'International',
        teams: {
          'intl-all': 'All Teams',
        },
      },
    },
  },
  formula1: {
    name: '🏎️ Formula 1',
    leagues: {
      'f1': {
        name: 'F1 World Championship',
        teams: {
          'f1-all': 'All Teams',
        },
      },
    },
  },
};

function getAllSports() {
  return Object.entries(SPORTS).map(([id, sport]) => ({
    id,
    name: sport.name,
  }));
}

function getLeaguesForSport(sportId) {
  const sport = SPORTS[sportId];
  if (!sport) return [];
  return Object.entries(sport.leagues).map(([id, league]) => ({
    id,
    name: league.name,
  }));
}

function getTeamsForLeague(sportId, leagueId) {
  const sport = SPORTS[sportId];
  if (!sport) return [];
  const league = sport.leagues[leagueId];
  if (!league) return [];
  return Object.entries(league.teams).map(([id, name]) => ({
    id,
    name,
  }));
}

function getSportName(sportId) {
  return SPORTS[sportId]?.name || sportId;
}

function getLeagueName(sportId, leagueId) {
  return SPORTS[sportId]?.leagues[leagueId]?.name || leagueId;
}

function getTeamName(sportId, leagueId, teamId) {
  return SPORTS[sportId]?.leagues[leagueId]?.teams[teamId] || teamId;
}

module.exports = {
  SPORTS,
  getAllSports,
  getLeaguesForSport,
  getTeamsForLeague,
  getSportName,
  getLeagueName,
  getTeamName,
};
