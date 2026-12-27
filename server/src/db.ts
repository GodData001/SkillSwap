// Database setup (SQLite through better-sqlite3).
// better-sqlite3 is synchronous, so queries return results directly without await.
import Database from "better-sqlite3";
import path from "node:path";

const dbFile = process.env.DB_PATH || path.join(__dirname, "..", "skillswap.db");

export const db = new Database(dbFile);

// Make SQLite enforce foreign keys and use a safer journal mode.
db.pragma("foreign_keys = ON");
db.pragma("journal_mode = WAL");

// Create the tables the first time the server starts.
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    name          TEXT NOT NULL,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    bio           TEXT NOT NULL DEFAULT '',
    contact       TEXT NOT NULL DEFAULT '',
    credits       INTEGER NOT NULL DEFAULT 3 CHECK (credits >= 0),
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- One row per login. Only a hash of the token is kept, so reading this file does not let anyone log in.
  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TEXT NOT NULL
  );

  -- A skill that a user offers to teach.
  CREATE TABLE IF NOT EXISTS skills (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    category    TEXT NOT NULL DEFAULT 'Other',
    created_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- A lesson request from a learner to a teacher.
  -- skill_title is a copy, so the history still makes sense if the skill is deleted later.
  CREATE TABLE IF NOT EXISTS requests (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    skill_id      INTEGER REFERENCES skills(id) ON DELETE SET NULL,
    skill_title   TEXT NOT NULL,
    learner_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    teacher_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    message       TEXT NOT NULL DEFAULT '',
    proposed_time TEXT NOT NULL DEFAULT '',
    status        TEXT NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending','accepted','declined','cancelled','completed')),
    rating        INTEGER CHECK (rating BETWEEN 1 AND 5),
    review        TEXT NOT NULL DEFAULT '',
    -- 1 while the learner's wish to cancel an accepted lesson waits for the teacher's answer.
    cancel_requested INTEGER NOT NULL DEFAULT 0,
    -- When the teacher said the lesson happened (NULL = not yet). Starts the auto-confirm countdown.
    taught_at     TEXT,
    -- 1 if the learner answered that the lesson did not happen. Stops the countdown.
    disputed      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  -- A history of every credit movement, so balances are explainable.
  CREATE TABLE IF NOT EXISTS credit_transactions (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount     INTEGER NOT NULL,
    reason     TEXT NOT NULL,
    request_id INTEGER REFERENCES requests(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

// Databases created before a field existed get the column added here.
function addColumnIfMissing(table: string, column: string, definition: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
addColumnIfMissing("users", "contact", "TEXT NOT NULL DEFAULT ''");
addColumnIfMissing("requests", "cancel_requested", "INTEGER NOT NULL DEFAULT 0");
addColumnIfMissing("requests", "taught_at", "TEXT");
addColumnIfMissing("requests", "disputed", "INTEGER NOT NULL DEFAULT 0");
