require('dotenv').config();
const { Telegraf, Markup } = require('telegraf');
const {
  upsertUser,
  getUserByTelegramId,
  addPreference,
  getPreferences,
  getPreferencesBySport,
  removePreference,
  removeAllPreferencesForSport,
} = require('./db');
const {
  getAllSports,
  getLeaguesForSport,
  getTeamsForLeague,
  getSportName,
  getLeagueName,
  getTeamName,
} = require('./sportsConfig');
const { SportsDataService } = require('./sportsData');
const { NewsService } = require('./newsService');

const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error('TELEGRAM_BOT_TOKEN is not set');
  process.exit(1);
}

const bot = new Telegraf(token);
const sportsData = new SportsDataService();
const newsService = new NewsService();

// ── Middleware: register/update user ──
bot.use(async (ctx, next) => {
  if (ctx.from) {
    try {
      upsertUser.run(
        ctx.from.id.toString(),
        ctx.from.username || null,
        ctx.from.first_name || null,
        ctx.from.last_name || null
      );
    } catch (e) {
      console.error('User upsert error:', e.message);
    }
  }
  return next();
});

// ── Helper: main menu keyboard ──
function mainMenu() {
  return Markup.inlineKeyboard([
    [Markup.button.callback('⚡ Live Scores', 'livescores')],
    [Markup.button.callback('📊 Results', 'results')],
    [Markup.button.callback('📰 News', 'news')],
    [Markup.button.callback('⭐ My Teams', 'myteams')],
    [Markup.button.callback('➕ Follow', 'follow'), Markup.button.callback('➖ Unfollow', 'unfollow')],
  ]);
}

// ── Helper: get user DB record ──
function getUser(ctx) {
  if (!ctx.from) return null;
  return getUserByTelegramId.get(ctx.from.id.toString());
}

// ── Helper: send or edit message ──
async function reply(ctx, text, extra) {
  try {
    if (ctx.callbackQuery) {
      await ctx.editMessageText(text, extra);
    } else {
      await ctx.reply(text, extra);
    }
  } catch (e) {
    // If edit fails (e.g. message not modified), try reply
    try { await ctx.reply(text, extra); } catch (_) {}
  }
}

// ── /start ──
bot.start(async (ctx) => {
  await ctx.reply(
    `Welcome to Sports Bot! ⚽🏀🎾\n\nGet live scores, results, and news for your favorite sports.\n\nChoose an option:`,
    mainMenu()
  );
});

bot.command('menu', async (ctx) => {
  await ctx.reply('Main Menu:', mainMenu());
});

// ── LIVE SCORES ──
async function handleLiveScores(ctx) {
  await reply(ctx, '⏳ Fetching live scores...');

  const user = getUser(ctx);
  let prefs = [];
  if (user) {
    prefs = getPreferences.all(user.id);
  }

  if (prefs.length > 0) {
    // Show scores for followed sports/leagues
    const sportLeagues = {};
    prefs.forEach((p) => {
      if (!sportLeagues[p.sport]) sportLeagues[p.sport] = new Set();
      if (p.league) sportLeagues[p.sport].add(p.league);
    });

    let message = '⚡ *Live Scores*\n\n';
    let hasData = false;

    for (const [sport, leagues] of Object.entries(sportLeagues)) {
      if (leagues.size > 0) {
        for (const league of leagues) {
          const matches = await sportsData.getLiveScoresForLeague(sport, league);
          if (matches.length > 0) {
            hasData = true;
            message += `*${getLeagueName(sport, league)}*\n`;
            matches.slice(0, 5).forEach((m) => {
              const icon = m.isLive ? '🔴' : '⏰';
              message += `${icon} ${m.homeTeam} ${m.score.home} - ${m.score.away} ${m.awayTeam}\n`;
              message += `   _${m.status}_\n`;
            });
            message += '\n';
          }
        }
      } else {
        const matches = await sportsData.getLiveScores(sport);
        if (matches.length > 0) {
          hasData = true;
          message += `*${getSportName(sport)}*\n`;
          matches.slice(0, 5).forEach((m) => {
            const icon = m.isLive ? '🔴' : '⏰';
            message += `${icon} ${m.homeTeam} ${m.score.home} - ${m.score.away} ${m.awayTeam}\n`;
            message += `   _${m.status}_\n`;
          });
          message += '\n';
        }
      }
    }

    if (!hasData) message += 'No live matches right now for your followed sports.\n';
    message += '\n';

    const buttons = Markup.inlineKeyboard([
      [Markup.button.callback('🔄 Refresh', 'livescores')],
      [Markup.button.callback('🏠 Menu', 'menu')],
    ]);
    await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
  } else {
    // No preferences — show sport selection for live scores
    const sports = getAllSports();
    const buttons = sports.map((s) => [Markup.button.callback(s.name, `live_sport:${s.id}`)]);
    buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
    await reply(ctx, '⚡ Select a sport for live scores:', Markup.inlineKeyboard(buttons));
  }
}

bot.command('livescores', handleLiveScores);
bot.action('livescores', async (ctx) => { await ctx.answerCbQuery(); await handleLiveScores(ctx); });

bot.action(/^live_sport:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sport = ctx.match[1];
  const leagues = getLeaguesForSport(sport);

  if (leagues.length === 1) {
    // Skip league selection if only one
    return handleLiveForLeague(ctx, sport, leagues[0].id);
  }

  const buttons = leagues.map((l) => [Markup.button.callback(l.name, `live_league:${sport}:${l.id}`)]);
  buttons.push([Markup.button.callback('⬅️ Back', 'livescores')]);
  await reply(ctx, 'Select a league:', Markup.inlineKeyboard(buttons));
});

bot.action(/^live_league:(.+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  await handleLiveForLeague(ctx, ctx.match[1], ctx.match[2]);
});

async function handleLiveForLeague(ctx, sport, league) {
  await reply(ctx, '⏳ Fetching live scores...');
  const matches = await sportsData.getLiveScoresForLeague(sport, league);

  let message = `⚡ *${getLeagueName(sport, league)} - Live*\n\n`;
  if (matches.length === 0) {
    message += 'No live matches right now.\n';
  } else {
    matches.slice(0, 10).forEach((m) => {
      const icon = m.isLive ? '🔴' : '⏰';
      message += `${icon} ${m.homeTeam} ${m.score.home} - ${m.score.away} ${m.awayTeam}\n`;
      message += `   _${m.status}_\n\n`;
    });
  }

  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('🔄 Refresh', `live_league:${sport}:${league}`)],
    [Markup.button.callback('⬅️ Back', `live_sport:${sport}`), Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
}

// ── RESULTS ──
async function handleResults(ctx) {
  const user = getUser(ctx);
  let prefs = [];
  if (user) prefs = getPreferences.all(user.id);

  if (prefs.length > 0) {
    await reply(ctx, '⏳ Fetching results...');
    const sportLeagues = {};
    prefs.forEach((p) => {
      if (!sportLeagues[p.sport]) sportLeagues[p.sport] = new Set();
      if (p.league) sportLeagues[p.sport].add(p.league);
    });

    let message = '📊 *Recent Results*\n\n';
    let hasData = false;

    for (const [sport, leagues] of Object.entries(sportLeagues)) {
      if (leagues.size > 0) {
        for (const league of leagues) {
          const results = await sportsData.getResultsForLeague(sport, league);
          if (results.length > 0) {
            hasData = true;
            message += `*${getLeagueName(sport, league)}*\n`;
            results.slice(0, 5).forEach((r) => {
              const date = new Date(r.date).toLocaleDateString();
              message += `✅ ${r.homeTeam} ${r.finalScore.home} - ${r.finalScore.away} ${r.awayTeam}\n`;
              message += `   _${date}_\n`;
            });
            message += '\n';
          }
        }
      } else {
        const results = await sportsData.getResults(sport);
        if (results.length > 0) {
          hasData = true;
          message += `*${getSportName(sport)}*\n`;
          results.slice(0, 5).forEach((r) => {
            const date = new Date(r.date).toLocaleDateString();
            message += `✅ ${r.homeTeam} ${r.finalScore.home} - ${r.finalScore.away} ${r.awayTeam}\n`;
            message += `   _${date}_\n`;
          });
          message += '\n';
        }
      }
    }

    if (!hasData) message += 'No recent results for your followed sports.\n';

    const buttons = Markup.inlineKeyboard([
      [Markup.button.callback('🔄 Refresh', 'results')],
      [Markup.button.callback('🏠 Menu', 'menu')],
    ]);
    await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
  } else {
    const sports = getAllSports();
    const buttons = sports.map((s) => [Markup.button.callback(s.name, `res_sport:${s.id}`)]);
    buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
    await reply(ctx, '📊 Select a sport for results:', Markup.inlineKeyboard(buttons));
  }
}

bot.command('results', handleResults);
bot.action('results', async (ctx) => { await ctx.answerCbQuery(); await handleResults(ctx); });

bot.action(/^res_sport:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sport = ctx.match[1];
  const leagues = getLeaguesForSport(sport);
  if (leagues.length === 1) return handleResultsForLeague(ctx, sport, leagues[0].id);
  const buttons = leagues.map((l) => [Markup.button.callback(l.name, `res_league:${sport}:${l.id}`)]);
  buttons.push([Markup.button.callback('⬅️ Back', 'results')]);
  await reply(ctx, 'Select a league:', Markup.inlineKeyboard(buttons));
});

bot.action(/^res_league:(.+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  await handleResultsForLeague(ctx, ctx.match[1], ctx.match[2]);
});

async function handleResultsForLeague(ctx, sport, league) {
  await reply(ctx, '⏳ Fetching results...');
  const results = await sportsData.getResultsForLeague(sport, league);

  let message = `📊 *${getLeagueName(sport, league)} - Results*\n\n`;
  if (results.length === 0) {
    message += 'No recent results found.\n';
  } else {
    results.slice(0, 10).forEach((r) => {
      const date = new Date(r.date).toLocaleDateString();
      message += `✅ ${r.homeTeam} ${r.finalScore.home} - ${r.finalScore.away} ${r.awayTeam}\n`;
      message += `   _${date}_\n\n`;
    });
  }

  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('🔄 Refresh', `res_league:${sport}:${league}`)],
    [Markup.button.callback('⬅️ Back', `res_sport:${sport}`), Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
}

// ── NEWS ──
async function handleNews(ctx) {
  await reply(ctx, '⏳ Fetching news...');

  const user = getUser(ctx);
  let keywords = [];
  if (user) {
    const prefs = getPreferences.all(user.id);
    if (prefs.length > 0) {
      keywords = [...new Set(prefs.map((p) => p.sport))];
    }
  }

  const articles = await newsService.getTopHeadlines(keywords, 8);

  let message = '📰 *Latest Sports News*\n\n';
  if (articles.length === 0) {
    message += 'No news articles found.\n';
  } else {
    articles.forEach((a, i) => {
      message += `${i + 1}. ${a.title}\n`;
      message += `   _${a.source}_\n`;
      message += `   ${a.url}\n\n`;
    });
  }

  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('🔄 Refresh', 'news')],
    [Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
}

bot.command('news', handleNews);
bot.action('news', async (ctx) => { await ctx.answerCbQuery(); await handleNews(ctx); });

// ── MY TEAMS ──
async function handleMyTeams(ctx) {
  const user = getUser(ctx);
  if (!user) {
    await reply(ctx, 'Please /start the bot first.');
    return;
  }

  const prefs = getPreferences.all(user.id);
  if (prefs.length === 0) {
    const buttons = Markup.inlineKeyboard([
      [Markup.button.callback('➕ Follow Sports', 'follow')],
      [Markup.button.callback('🏠 Menu', 'menu')],
    ]);
    await reply(ctx, 'You are not following any teams yet!', buttons);
    return;
  }

  let message = '⭐ *Your Followed Teams*\n\n';
  const grouped = {};
  prefs.forEach((p) => {
    const sportLabel = getSportName(p.sport);
    if (!grouped[sportLabel]) grouped[sportLabel] = {};
    const leagueLabel = getLeagueName(p.sport, p.league);
    if (!grouped[sportLabel][leagueLabel]) grouped[sportLabel][leagueLabel] = [];
    grouped[sportLabel][leagueLabel].push(getTeamName(p.sport, p.league, p.team));
  });

  Object.entries(grouped).forEach(([sport, leagues]) => {
    message += `*${sport}*\n`;
    Object.entries(leagues).forEach(([league, teams]) => {
      message += `  ${league}: ${teams.join(', ')}\n`;
    });
    message += '\n';
  });

  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('➕ Follow More', 'follow'), Markup.button.callback('➖ Unfollow', 'unfollow')],
    [Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, message, { parse_mode: 'Markdown', ...buttons });
}

bot.command('myteams', handleMyTeams);
bot.action('myteams', async (ctx) => { await ctx.answerCbQuery(); await handleMyTeams(ctx); });

// ── FOLLOW ──
bot.action('follow', async (ctx) => {
  await ctx.answerCbQuery();
  const sports = getAllSports();
  const buttons = sports.map((s) => [Markup.button.callback(s.name, `f_sport:${s.id}`)]);
  buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
  await reply(ctx, '➕ Select a sport to follow:', Markup.inlineKeyboard(buttons));
});

bot.command('follow', async (ctx) => {
  const sports = getAllSports();
  const buttons = sports.map((s) => [Markup.button.callback(s.name, `f_sport:${s.id}`)]);
  buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
  await ctx.reply('➕ Select a sport to follow:', Markup.inlineKeyboard(buttons));
});

bot.action(/^f_sport:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sport = ctx.match[1];
  const leagues = getLeaguesForSport(sport);
  const buttons = leagues.map((l) => [Markup.button.callback(l.name, `f_league:${sport}:${l.id}`)]);
  buttons.push([Markup.button.callback('⬅️ Back', 'follow')]);
  await reply(ctx, 'Select a league:', Markup.inlineKeyboard(buttons));
});

bot.action(/^f_league:(.+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, sport, league] = ctx.match;
  const teams = getTeamsForLeague(sport, league);
  if (teams.length === 0) {
    await reply(ctx, 'No teams available.');
    return;
  }
  const buttons = teams.map((t) => [Markup.button.callback(t.name, `f_team:${sport}:${league}:${t.id}`)]);
  buttons.push([Markup.button.callback('⬅️ Back', `f_sport:${sport}`)]);
  await reply(ctx, 'Select a team to follow:', Markup.inlineKeyboard(buttons));
});

bot.action(/^f_team:(.+):(.+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, sport, league, team] = ctx.match;
  const user = getUser(ctx);
  if (!user) {
    await reply(ctx, 'Error: user not found.');
    return;
  }
  try {
    addPreference.run(user.id, sport, league, team);
    const teamName = getTeamName(sport, league, team);
    const buttons = Markup.inlineKeyboard([
      [Markup.button.callback('➕ Follow More', 'follow')],
      [Markup.button.callback('🏠 Menu', 'menu')],
    ]);
    await reply(ctx, `✅ Now following *${teamName}*!`, { parse_mode: 'Markdown', ...buttons });
  } catch (e) {
    await reply(ctx, 'Already following this team!');
  }
});

// ── UNFOLLOW ──
bot.action('unfollow', async (ctx) => {
  await ctx.answerCbQuery();
  const user = getUser(ctx);
  if (!user) { await reply(ctx, 'Error: user not found.'); return; }

  const prefs = getPreferences.all(user.id);
  if (prefs.length === 0) {
    await reply(ctx, 'You are not following anything yet.');
    return;
  }

  // Group by sport
  const sports = [...new Set(prefs.map((p) => p.sport))];
  const buttons = sports.map((s) => [Markup.button.callback(getSportName(s), `uf_sport:${s}`)]);
  buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
  await reply(ctx, '➖ Select a sport to unfollow from:', Markup.inlineKeyboard(buttons));
});

bot.command('unfollow', async (ctx) => {
  const user = getUser(ctx);
  if (!user) { await ctx.reply('Error: user not found.'); return; }
  const prefs = getPreferences.all(user.id);
  if (prefs.length === 0) { await ctx.reply('You are not following anything yet.'); return; }
  const sports = [...new Set(prefs.map((p) => p.sport))];
  const buttons = sports.map((s) => [Markup.button.callback(getSportName(s), `uf_sport:${s}`)]);
  buttons.push([Markup.button.callback('🏠 Menu', 'menu')]);
  await ctx.reply('➖ Select a sport to unfollow from:', Markup.inlineKeyboard(buttons));
});

bot.action(/^uf_sport:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sport = ctx.match[1];
  const user = getUser(ctx);
  if (!user) return;

  const prefs = getPreferencesBySport.all(user.id, sport);
  const buttons = prefs.map((p) => {
    const label = getTeamName(p.sport, p.league, p.team);
    return [Markup.button.callback(`❌ ${label}`, `uf_team:${p.sport}:${p.league}:${p.team}`)];
  });
  buttons.push([Markup.button.callback('🗑️ Remove All ' + getSportName(sport), `uf_all:${sport}`)]);
  buttons.push([Markup.button.callback('⬅️ Back', 'unfollow')]);
  await reply(ctx, 'Select a team to unfollow:', Markup.inlineKeyboard(buttons));
});

bot.action(/^uf_team:(.+):(.+):(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const [, sport, league, team] = ctx.match;
  const user = getUser(ctx);
  if (!user) return;

  removePreference.run(user.id, sport, league, team);
  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('➖ Unfollow More', 'unfollow')],
    [Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, `❌ Unfollowed *${getTeamName(sport, league, team)}*`, { parse_mode: 'Markdown', ...buttons });
});

bot.action(/^uf_all:(.+)$/, async (ctx) => {
  await ctx.answerCbQuery();
  const sport = ctx.match[1];
  const user = getUser(ctx);
  if (!user) return;

  removeAllPreferencesForSport.run(user.id, sport);
  const buttons = Markup.inlineKeyboard([
    [Markup.button.callback('➖ Unfollow More', 'unfollow')],
    [Markup.button.callback('🏠 Menu', 'menu')],
  ]);
  await reply(ctx, `🗑️ Removed all *${getSportName(sport)}* preferences`, { parse_mode: 'Markdown', ...buttons });
});

// ── MENU callback ──
bot.action('menu', async (ctx) => {
  await ctx.answerCbQuery();
  await reply(ctx, 'Main Menu:', mainMenu());
});

// ── Launch ──
console.log('Starting Sports Bot...');
bot.launch()
  .then(() => console.log('Bot is running!'))
  .catch((err) => {
    console.error('Failed to start bot:', err);
    process.exit(1);
  });

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
