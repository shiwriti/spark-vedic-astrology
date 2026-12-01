"""Local SQLite storage. All queries are parameterized; the DB file is created 0600."""
from __future__ import annotations

import datetime as dt
import json
import os
import sqlite3
import threading
from pathlib import Path

SCHEMA = """
PRAGMA foreign_keys = ON;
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
CREATE TABLE IF NOT EXISTS progress (
  lesson_id TEXT PRIMARY KEY, completed_at TEXT, quiz_score INTEGER, quiz_total INTEGER
);
CREATE TABLE IF NOT EXISTS cards (
  card_id TEXT PRIMARY KEY, box INTEGER NOT NULL DEFAULT 1, due TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
-- Login secrets live apart from app_settings so they are never exported and survive "delete all data".
CREATE TABLE IF NOT EXISTS auth (key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""

PROFILE_FIELDS = ("name", "birth_date", "birth_time", "time_accuracy", "uncertainty_minutes", "place",
                  "lat", "lon", "tz_name", "manual_offset", "settings", "notes")


def _now():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class DB:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            fd = os.open(self.path, os.O_CREAT | os.O_WRONLY, 0o600)
            os.close(fd)
        os.chmod(self.path, 0o600)
        self._lock = threading.Lock()
        self.conn = sqlite3.connect(self.path, check_same_thread=False)
        self.conn.row_factory = sqlite3.Row
        self.conn.executescript(SCHEMA)

    def _q(self, sql, args=()):
        with self._lock:
            cur = self.conn.execute(sql, args)
            self.conn.commit()
            return cur

    # ---- profiles
    def list_profiles(self):
        return [self._profile(r) for r in self._q("SELECT * FROM profiles ORDER BY name COLLATE NOCASE").fetchall()]

    def get_profile(self, pid: int):
        r = self._q("SELECT * FROM profiles WHERE id = ?", (pid,)).fetchone()
        return self._profile(r) if r else None

    @staticmethod
    def _profile(r):
        d = dict(r)
        d["settings"] = json.loads(d["settings"])
        return d

    def save_profile(self, data: dict, pid: int | None = None) -> int:
        vals = [json.dumps(data["settings"]) if f == "settings" else data.get(f) for f in PROFILE_FIELDS]
        if pid is None:
            cols = ", ".join(PROFILE_FIELDS) + ", created_at, updated_at"
            ph = ", ".join("?" * (len(PROFILE_FIELDS) + 2))
            return self._q(f"INSERT INTO profiles ({cols}) VALUES ({ph})", (*vals, _now(), _now())).lastrowid
        sets = ", ".join(f"{f} = ?" for f in PROFILE_FIELDS) + ", updated_at = ?"
        self._q(f"UPDATE profiles SET {sets} WHERE id = ?", (*vals, _now(), pid))
        return pid

    def delete_profile(self, pid: int):
        self._q("DELETE FROM profiles WHERE id = ?", (pid,))

    # ---- journal
    def add_entry(self, pid: int, e: dict) -> int:
        return self._q("INSERT INTO journal (profile_id, created_at, title, prediction, basis, source, window_start, "
                       "window_end, chart_snapshot) VALUES (?,?,?,?,?,?,?,?,?)",
                       (pid, _now(), e["title"], e["prediction"], e.get("basis", ""), e.get("source", "me"),
                        e.get("window_start"), e.get("window_end"), json.dumps(e.get("chart_snapshot", {})))).lastrowid

    def list_entries(self, pid: int):
        rows = [dict(r) for r in self._q("SELECT * FROM journal WHERE profile_id = ? ORDER BY created_at DESC, id DESC",
                                         (pid,)).fetchall()]
        for r in rows:
            r["chart_snapshot"] = json.loads(r["chart_snapshot"])
            r["outcomes"] = [dict(o) for o in self._q("SELECT * FROM outcomes WHERE journal_id = ? ORDER BY id",
                                                      (r["id"],)).fetchall()]
        return rows

    def entry_profile(self, jid: int):
        r = self._q("SELECT profile_id FROM journal WHERE id = ?", (jid,)).fetchone()
        return r["profile_id"] if r else None

    def add_outcome(self, jid: int, verdict: str, note: str) -> int:
        return self._q("INSERT INTO outcomes (journal_id, created_at, verdict, note) VALUES (?,?,?,?)",
                       (jid, _now(), verdict, note)).lastrowid

    def delete_entry(self, jid: int):
        self._q("DELETE FROM journal WHERE id = ?", (jid,))

    # ---- learning
    def progress(self):
        return {r["lesson_id"]: dict(r) for r in self._q("SELECT * FROM progress").fetchall()}

    def set_progress(self, lesson_id: str, score: int | None, total: int | None):
        self._q("INSERT INTO progress (lesson_id, completed_at, quiz_score, quiz_total) VALUES (?,?,?,?) "
                "ON CONFLICT(lesson_id) DO UPDATE SET completed_at = excluded.completed_at, "
                "quiz_score = COALESCE(excluded.quiz_score, quiz_score), quiz_total = COALESCE(excluded.quiz_total, quiz_total)",
                (lesson_id, _now(), score, total))

    def cards(self):
        return {r["card_id"]: dict(r) for r in self._q("SELECT * FROM cards").fetchall()}

    def review_card(self, card_id: str, correct: bool):
        """Leitner boxes 1-5; intervals 1, 2, 4, 8, 16 days."""
        r = self._q("SELECT box FROM cards WHERE card_id = ?", (card_id,)).fetchone()
        box = min(5, (r["box"] if r else 1) + 1) if correct else 1
        due = (dt.date.today() + dt.timedelta(days=2 ** (box - 1))).isoformat()
        self._q("INSERT INTO cards (card_id, box, due) VALUES (?,?,?) ON CONFLICT(card_id) DO UPDATE SET box = ?, due = ?",
                (card_id, box, due, box, due))
        return {"box": box, "due": due}

    # ---- settings
    def get_setting(self, key, default=None):
        r = self._q("SELECT value FROM app_settings WHERE key = ?", (key,)).fetchone()
        return json.loads(r["value"]) if r else default

    def set_setting(self, key, value):
        self._q("INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
                (key, json.dumps(value)))

    # ---- export / delete
    def export_all(self):
        return {"exported_at": _now(), "format": "vedic-jyotish-app/1",
                "profiles": self.list_profiles(),
                "journal": {p["id"]: self.list_entries(p["id"]) for p in self.list_profiles()},
                "progress": self.progress(), "cards": self.cards(),
                "settings": {r["key"]: json.loads(r["value"]) for r in self._q("SELECT * FROM app_settings").fetchall()}}

    # ---- auth (never included in export_all)
    def get_auth(self, key):
        r = self._q("SELECT value FROM auth WHERE key = ?", (key,)).fetchone()
        return r["value"] if r else None

    def set_auth(self, key, value):
        self._q("INSERT INTO auth (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", (key, value))

    def delete_all(self):
        with self._lock:
            for t in ("outcomes", "journal", "profiles", "progress", "cards", "app_settings"):
                self.conn.execute(f"DELETE FROM {t}")  # table names are constants, not user input
            self.conn.commit()
            self.conn.execute("VACUUM")
