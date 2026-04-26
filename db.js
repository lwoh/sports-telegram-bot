const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'data', 'sports-bot.db');

// Ensure data directory exists
const fs = require('fs');
const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// Create tables
db.exec(`
  CREATE TABLE IF NOT EXISTS telegram_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_id TEXT NOT NULL UNIQUE,
    username TEXT,
    first_name TEXT,
    last_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS user_preferences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    telegram_user_id INTEGER NOT NULL,
    sport TEXT NOT NULL,
    league TEXT,
    team TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (telegram_user_id) REFERENCES telegram_users(id),
    UNIQUE(telegram_user_id, sport, league, team)
  );
`);

// Prepared statements
const upsertUser = db.prepare(`
  INSERT INTO telegram_users (telegram_id, username, first_name, last_name)
  VALUES (?, ?, ?, ?)
  ON CONFLICT(telegram_id) DO UPDATE SET
    username = excluded.username,
    first_name = excluded.first_name,
    last_name = excluded.last_name
`);

const getUserByTelegramId = db.prepare(
  'SELECT * FROM telegram_users WHERE telegram_id = ?'
);

const addPreference = db.prepare(`
  INSERT OR IGNORE INTO user_preferences (telegram_user_id, sport, league, team)
  VALUES (?, ?, ?, ?)
`);

const getPreferences = db.prepare(
  'SELECT * FROM user_preferences WHERE telegram_user_id = ?'
);

const getPreferencesBySport = db.prepare(
  'SELECT * FROM user_preferences WHERE telegram_user_id = ? AND sport = ?'
);

const removePreference = db.prepare(
  'DELETE FROM user_preferences WHERE telegram_user_id = ? AND sport = ? AND league = ? AND team = ?'
);

const removeAllPreferencesForSport = db.prepare(
  'DELETE FROM user_preferences WHERE telegram_user_id = ? AND sport = ?'
);

module.exports = {
  db,
  upsertUser,
  getUserByTelegramId,
  addPreference,
  getPreferences,
  getPreferencesBySport,
  removePreference,
  removeAllPreferencesForSport,
};
