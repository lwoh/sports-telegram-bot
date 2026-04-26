const axios = require('axios');

class SportsDataService {
  constructor() {
    this.cache = {};
    this.cacheTTL = 60 * 1000; // 1 minute cache
  }

  getCached(key) {
    const entry = this.cache[key];
    if (entry && Date.now() - entry.time < this.cacheTTL) {
      return entry.data;
    }
    return null;
  }

  setCache(key, data) {
    this.cache[key] = { data, time: Date.now() };
  }

  // ESPN public API for live scores
  async getLiveScores(sport = 'football') {
    const cacheKey = `live_${sport}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const espnSport = this.mapSportToESPN(sport);
      const url = `https://site.api.espn.com/apis/site/v2/sports/${espnSport}/scoreboard`;
      const res = await axios.get(url, { timeout: 10000 });
      const events = res.data.events || [];

      const matches = events.map((event) => {
        const competition = event.competitions?.[0];
        const competitors = competition?.competitors || [];
        const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

        return {
          homeTeam: home?.team?.displayName || 'TBD',
          awayTeam: away?.team?.displayName || 'TBD',
          score: {
            home: home?.score || '0',
            away: away?.score || '0',
          },
          status: event.status?.type?.description || 'Scheduled',
          statusDetail: event.status?.type?.detail || '',
          league: event.league?.name || res.data.leagues?.[0]?.name || sport,
          time: event.date,
          isLive: event.status?.type?.state === 'in',
        };
      });

      this.setCache(cacheKey, matches);
      return matches;
    } catch (error) {
      console.error(`Error fetching live scores for ${sport}:`, error.message);
      return [];
    }
  }

  // ESPN public API for recent results
  async getResults(sport = 'football', days = 7) {
    const cacheKey = `results_${sport}_${days}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const espnSport = this.mapSportToESPN(sport);
      // Get recent dates
      const dates = [];
      for (let i = 0; i < Math.min(days, 3); i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(d.toISOString().split('T')[0].replace(/-/g, ''));
      }

      const allResults = [];
      for (const date of dates) {
        try {
          const url = `https://site.api.espn.com/apis/site/v2/sports/${espnSport}/scoreboard?dates=${date}`;
          const res = await axios.get(url, { timeout: 10000 });
          const events = res.data.events || [];

          events.forEach((event) => {
            const state = event.status?.type?.state;
            if (state === 'post') {
              const competition = event.competitions?.[0];
              const competitors = competition?.competitors || [];
              const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
              const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

              allResults.push({
                homeTeam: home?.team?.displayName || 'TBD',
                awayTeam: away?.team?.displayName || 'TBD',
                finalScore: {
                  home: home?.score || '0',
                  away: away?.score || '0',
                },
                league: event.league?.name || res.data.leagues?.[0]?.name || sport,
                date: event.date,
                winner: home?.winner ? 'home' : away?.winner ? 'away' : 'draw',
              });
            }
          });
        } catch (e) {
          // Skip failed date
        }
      }

      this.setCache(cacheKey, allResults);
      return allResults;
    } catch (error) {
      console.error(`Error fetching results for ${sport}:`, error.message);
      return [];
    }
  }

  mapSportToESPN(sport) {
    const map = {
      football: 'soccer/eng.1', // Premier League default
      basketball: 'basketball/nba',
      tennis: 'tennis/atp',
      cricket: 'cricket/icc',
      formula1: 'racing/f1',
    };
    return map[sport] || 'soccer/eng.1';
  }

  mapLeagueToESPN(sport, league) {
    const map = {
      'football': {
        'premier-league': 'soccer/eng.1',
        'la-liga': 'soccer/esp.1',
        'serie-a': 'soccer/ita.1',
        'bundesliga': 'soccer/ger.1',
        'champions-league': 'soccer/uefa.champions',
      },
      'basketball': {
        'nba': 'basketball/nba',
      },
      'tennis': {
        'atp': 'tennis/atp',
        'wta': 'tennis/wta',
      },
      'cricket': {
        'ipl': 'cricket/ipl',
        'international': 'cricket/icc',
      },
      'formula1': {
        'f1': 'racing/f1',
      },
    };
    return map[sport]?.[league] || this.mapSportToESPN(sport);
  }

  async getLiveScoresForLeague(sport, league) {
    const cacheKey = `live_${sport}_${league}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const espnPath = this.mapLeagueToESPN(sport, league);
      const url = `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard`;
      const res = await axios.get(url, { timeout: 10000 });
      const events = res.data.events || [];

      const matches = events.map((event) => {
        const competition = event.competitions?.[0];
        const competitors = competition?.competitors || [];
        const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
        const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

        return {
          homeTeam: home?.team?.displayName || 'TBD',
          awayTeam: away?.team?.displayName || 'TBD',
          score: {
            home: home?.score || '0',
            away: away?.score || '0',
          },
          status: event.status?.type?.description || 'Scheduled',
          statusDetail: event.status?.type?.detail || '',
          league: event.league?.name || res.data.leagues?.[0]?.name || league,
          time: event.date,
          isLive: event.status?.type?.state === 'in',
        };
      });

      this.setCache(cacheKey, matches);
      return matches;
    } catch (error) {
      console.error(`Error fetching scores for ${sport}/${league}:`, error.message);
      return [];
    }
  }

  async getResultsForLeague(sport, league, days = 3) {
    const cacheKey = `results_${sport}_${league}`;
    const cached = this.getCached(cacheKey);
    if (cached) return cached;

    try {
      const espnPath = this.mapLeagueToESPN(sport, league);
      const dates = [];
      for (let i = 0; i < Math.min(days, 3); i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        dates.push(d.toISOString().split('T')[0].replace(/-/g, ''));
      }

      const allResults = [];
      for (const date of dates) {
        try {
          const url = `https://site.api.espn.com/apis/site/v2/sports/${espnPath}/scoreboard?dates=${date}`;
          const res = await axios.get(url, { timeout: 10000 });
          const events = res.data.events || [];

          events.forEach((event) => {
            const state = event.status?.type?.state;
            if (state === 'post') {
              const competition = event.competitions?.[0];
              const competitors = competition?.competitors || [];
              const home = competitors.find((c) => c.homeAway === 'home') || competitors[0];
              const away = competitors.find((c) => c.homeAway === 'away') || competitors[1];

              allResults.push({
                homeTeam: home?.team?.displayName || 'TBD',
                awayTeam: away?.team?.displayName || 'TBD',
                finalScore: {
                  home: home?.score || '0',
                  away: away?.score || '0',
                },
                league: event.league?.name || res.data.leagues?.[0]?.name || league,
                date: event.date,
                winner: home?.winner ? 'home' : away?.winner ? 'away' : 'draw',
              });
            }
          });
        } catch (e) {
          // Skip failed date
        }
      }

      this.setCache(cacheKey, allResults);
      return allResults;
    } catch (error) {
      console.error(`Error fetching results for ${sport}/${league}:`, error.message);
      return [];
    }
  }
}

module.exports = { SportsDataService };
