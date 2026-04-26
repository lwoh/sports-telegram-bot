# Sports Telegram Bot

A free, self-hosted Telegram bot for live sports scores, results, and news.

## Features

- **Live Scores** — Real-time scores from ESPN
- **Results** — Recent match results
- **Sports News** — Headlines from ESPN, BBC Sport, Sky Sports RSS feeds
- **Follow/Unfollow** — Configure your favorite sports, leagues, and teams
- **Button-driven UI** — Easy inline keyboard navigation
- **SQLite database** — No external database needed, runs forever for free
- **Configurable** — Easily add/remove sports, leagues, and teams in `sportsConfig.js`

## Supported Sports

- Football (Premier League, La Liga, Serie A, Bundesliga, Champions League)
- Basketball (NBA)
- Tennis (ATP, WTA)
- Cricket (IPL, International)
- Formula 1

## Quick Start

```bash
# Clone the repo
git clone https://github.com/lwoh/sports-telegram-bot.git
cd sports-telegram-bot

# Install dependencies
npm install

# Set your bot token
echo "TELEGRAM_BOT_TOKEN=your_token_here" > .env

# Run
npm start
```

## Deploy to Render (Free Forever)

1. Push this repo to your GitHub
2. Go to https://dashboard.render.com
3. Click **New** → **Web Service**
4. Connect your GitHub repo
5. Set **Runtime** to **Docker**
6. Set **Plan** to **Free**
7. Add environment variable: `TELEGRAM_BOT_TOKEN` = your bot token
8. Click **Create Web Service**

Note: Render free tier spins down after 15 min of inactivity. The bot will restart automatically when it receives a message (may take a few seconds).

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `TELEGRAM_BOT_TOKEN` | Yes | Your Telegram bot token from @BotFather |
| `DB_PATH` | No | Custom path for SQLite database (default: `./data/sports-bot.db`) |

## Bot Commands

- `/start` — Show main menu
- `/menu` — Show main menu
- `/livescores` — View live scores
- `/results` — View recent results
- `/news` — View sports news
- `/myteams` — View followed teams
- `/follow` — Follow a sport/league/team
- `/unfollow` — Unfollow a sport/league/team

## Adding Sports/Leagues/Teams

Edit `sportsConfig.js` to add or remove sports, leagues, and teams. The structure is straightforward — just follow the existing pattern.
