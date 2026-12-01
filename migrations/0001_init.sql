-- Spark Vedic Astrology — D1 (SQLite) schema. Mirrors app/db.py plus session and login-throttle tables.
CREATE TABLE IF NOT EXISTS profiles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  birth_date TEXT NOT NULL,
  birth_time TEXT,
  time_accuracy TEXT NOT NULL CHECK (time_accuracy IN ('exact','approximate','unknown')),
  uncertainty_minutes INTEGER NOT NULL DEFAULT 0,
  place TEXT NOT NULL,
  lat REAL NOT NULL, lon REAL NOT NULL,
  tz_name TEXT NOT NULL,
  manual_offset REAL,
  settings TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS journal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id INTEGER NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  title TEXT NOT NULL,
  prediction TEXT NOT NULL,
  basis TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'me',
  window_start TEXT, window_end TEXT,
  chart_snapshot TEXT NOT NULL DEFAULT '{}'
);
CREATE TRIGGER IF NOT EXISTS journal_immutable BEFORE UPDATE ON journal
BEGIN SELECT RAISE(ABORT, 'Journal predictions are immutable'); END;
CREATE TABLE IF NOT EXISTS outcomes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  journal_id INTEGER NOT NULL REFERENCES journal(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  verdict TEXT NOT NULL CHECK (verdict IN ('match','partial','miss','ambiguous','too-early')),
  note TEXT NOT NULL DEFAULT ''
);
CREATE TRIGGER IF NOT EXISTS outcomes_append_only BEFORE UPDATE ON outcomes
BEGIN SELECT RAISE(ABORT, 'Outcomes are append-only'); END;
CREATE INDEX IF NOT EXISTS journal_profile ON journal(profile_id);
CREATE INDEX IF NOT EXISTS outcomes_journal ON outcomes(journal_id);
CREATE TABLE IF NOT EXISTS progress (
  lesson_id TEXT PRIMARY KEY, completed_at TEXT, quiz_score INTEGER, quiz_total INTEGER
);
CREATE TABLE IF NOT EXISTS cards (
  card_id TEXT PRIMARY KEY, box INTEGER NOT NULL DEFAULT 1, due TEXT NOT NULL
);
-- Login secrets: never exported, survive "delete all data".
CREATE TABLE IF NOT EXISTS auth (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Sessions are stored by SHA-256 of the cookie token, never the token itself.
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  csrf TEXT NOT NULL,
  version TEXT NOT NULL,
  persistent INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS login_fails (client TEXT PRIMARY KEY, fails INTEGER NOT NULL, window_start INTEGER NOT NULL);
