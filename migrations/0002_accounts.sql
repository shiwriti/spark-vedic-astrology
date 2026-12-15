-- Multiple accounts. Each user owns their profiles (and through them the journal), lesson progress and flashcards.
-- The existing single password becomes the admin account "pavan", which keeps all existing data.
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password TEXT NOT NULL,
  version TEXT NOT NULL,
  is_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
INSERT INTO users (id, username, password, version, is_admin, created_at)
  SELECT 1, 'pavan', value, COALESCE((SELECT value FROM auth WHERE key = 'version'), lower(hex(randomblob(16)))), 1,
         strftime('%Y-%m-%dT%H:%M:%SZ', 'now')
  FROM auth WHERE key = 'password';
DELETE FROM auth WHERE key IN ('password', 'version');

ALTER TABLE profiles ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS profiles_user ON profiles(user_id);

CREATE TABLE progress_new (
  user_id INTEGER NOT NULL, lesson_id TEXT NOT NULL, completed_at TEXT, quiz_score INTEGER, quiz_total INTEGER,
  PRIMARY KEY (user_id, lesson_id)
);
INSERT INTO progress_new SELECT 1, lesson_id, completed_at, quiz_score, quiz_total FROM progress;
DROP TABLE progress;
ALTER TABLE progress_new RENAME TO progress;

CREATE TABLE cards_new (
  user_id INTEGER NOT NULL, card_id TEXT NOT NULL, box INTEGER NOT NULL DEFAULT 1, due TEXT NOT NULL,
  PRIMARY KEY (user_id, card_id)
);
INSERT INTO cards_new SELECT 1, card_id, box, due FROM cards;
DROP TABLE cards;
ALTER TABLE cards_new RENAME TO cards;

-- Everyone signs in again once: sessions now belong to a user.
DROP TABLE sessions;
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  csrf TEXT NOT NULL,
  version TEXT NOT NULL,
  persistent INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
