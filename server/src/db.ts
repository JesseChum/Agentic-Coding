// node:sqlite is built into Node 22+ (stable in Node 24) — no npm install needed
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite') as {
  DatabaseSync: new (path: string) => NodeSQLiteDB;
};

interface StatementSync {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
}

interface NodeSQLiteDB {
  exec(sql: string): void;
  prepare(sql: string): StatementSync;
  close(): void;
}

import path from 'path';

const dbFile = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.resolve(__dirname, '..', 'finance_tracker.db');

export const db: NodeSQLiteDB = new DatabaseSync(dbFile);

db.exec('PRAGMA journal_mode = WAL');
db.exec('PRAGMA foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS categories (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    name           TEXT    NOT NULL UNIQUE,
    color          TEXT    NOT NULL DEFAULT '#6366f1',
    monthly_budget REAL,
    created_at     DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    amount      REAL    NOT NULL,
    description TEXT    NOT NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    date        DATE    NOT NULL,
    type        TEXT    NOT NULL CHECK(type IN ('expense', 'income')),
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS regret_ratings (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_id INTEGER NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    rating         INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    note           TEXT,
    rated_at       DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(transaction_id)
  );

  CREATE TABLE IF NOT EXISTS wishlist_items (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    amount      REAL    NOT NULL,
    description TEXT    NOT NULL,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    added_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
    unlock_at   DATETIME NOT NULL,
    status      TEXT    NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'converted', 'resisted')),
    resolved_at DATETIME
  );

  CREATE TABLE IF NOT EXISTS subscriptions (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    name             TEXT    NOT NULL,
    amount           REAL    NOT NULL,
    billing_cycle    TEXT    NOT NULL CHECK(billing_cycle IN ('monthly', 'annual', 'weekly')),
    category_id      INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    usage_rating     INTEGER CHECK(usage_rating BETWEEN 1 AND 5),
    next_billing_date DATE,
    is_active        INTEGER NOT NULL DEFAULT 1,
    created_at       DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

export function seedDefaultCategories() {
  const row = db.prepare('SELECT COUNT(*) as c FROM categories').get() as { c: number };
  if (row.c > 0) return;

  const insert = db.prepare(
    'INSERT OR IGNORE INTO categories (name, color, monthly_budget) VALUES (?, ?, ?)'
  );
  const defaults: [string, string, number | null][] = [
    ['Food & Dining',  '#22c55e',  400],
    ['Transportation', '#3b82f6',  150],
    ['Entertainment',  '#a855f7',  100],
    ['Shopping',       '#ec4899',  200],
    ['Housing',        '#f97316',  null],
    ['Healthcare',     '#ef4444',  null],
    ['Subscriptions',  '#6366f1',  50],
    ['Income',         '#10b981',  null],
  ];
  for (const [name, color, budget] of defaults) {
    insert.run(name, color, budget);
  }
}

seedDefaultCategories();
