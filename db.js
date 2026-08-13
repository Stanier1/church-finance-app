// Database layer — Turso (libSQL) in production, a local SQLite file for
// zero-setup local development if TURSO_DATABASE_URL isn't set.

const { createClient } = require('@libsql/client');

const DB_URL = process.env.TURSO_DATABASE_URL || 'file:local.db';

if (!process.env.TURSO_DATABASE_URL) {
  console.warn(
    '[db] TURSO_DATABASE_URL not set — using a local SQLite file (local.db) for development.\n' +
    '[db] Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN to use a real Turso database (required for Render deployment).'
  );
}

const client = createClient({
  url: DB_URL,
  authToken: process.env.TURSO_AUTH_TOKEN || undefined,
});

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    logo TEXT,
    opening_balance REAL NOT NULL DEFAULT 0,
    opening_date TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS account_members (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    name TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    account_id TEXT NOT NULL,
    date TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('income','expense')),
    category TEXT NOT NULL,
    description TEXT,
    amount REAL NOT NULL,
    created_by TEXT,
    created_by_name TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS custom_categories (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK (type IN ('income','expense')),
    name TEXT NOT NULL,
    UNIQUE(type, name)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_members_account ON account_members(account_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id)`,
  `CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(date)`,
];

async function initSchema() {
  for (const stmt of SCHEMA) {
    await client.execute(stmt);
  }
}

module.exports = { client, initSchema };
