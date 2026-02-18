const Database = require("better-sqlite3");

function nowMs() {
  return Date.now();
}

function initDb(dbFilePath) {
  const db = new Database(dbFilePath);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS otp_requests (
      id TEXT PRIMARY KEY,
      purpose TEXT NOT NULL, -- activation | admin_login
      phone TEXT NOT NULL,
      code_salt TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at_ms INTEGER NOT NULL,
      consumed_at_ms INTEGER,
      created_at_ms INTEGER NOT NULL,
      requester_ip TEXT
    );

    CREATE TABLE IF NOT EXISTS activation_sessions (
      id TEXT PRIMARY KEY,
      created_at_ms INTEGER NOT NULL,
      expires_at_ms INTEGER NOT NULL,
      remaining_uses INTEGER NOT NULL,
      linked_otp_id TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_sessions (
      id TEXT PRIMARY KEY,
      created_at_ms INTEGER NOT NULL,
      expires_at_ms INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS calc_events (
      id TEXT PRIMARY KEY,
      created_at_ms INTEGER NOT NULL,
      activation_session_id TEXT,
      air_weight REAL NOT NULL,
      water_loss REAL NOT NULL,
      quotient REAL NOT NULL,
      purity_percent REAL NOT NULL,
      karat_exact REAL NOT NULL,
      karat_label TEXT NOT NULL
    );
  `);

  const setDefault = (key, value) => {
    const existing = db
      .prepare("SELECT value FROM settings WHERE key = ?")
      .get(key);
    if (!existing) {
      db.prepare("INSERT INTO settings(key, value) VALUES (?, ?)").run(
        key,
        String(value),
      );
    }
  };

  setDefault("pure_density", "19.24"); // chosen to match sample output
  setDefault("otp_length", "6");
  setDefault("otp_ttl_seconds", "300");
  setDefault("activation_ttl_seconds", "900");
  setDefault("admin_session_ttl_seconds", "43200"); // 12 hours
  setDefault("credits", "100"); // starter credits for pay-per-use

  return db;
}

function getSetting(db, key) {
  const row = db
    .prepare("SELECT value FROM settings WHERE key = ?")
    .get(key);
  return row ? row.value : null;
}

function setSetting(db, key, value) {
  db.prepare(
    `
      INSERT INTO settings(key, value)
      VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `,
  ).run(key, String(value));
}

function getNumericSetting(db, key, fallback) {
  const v = Number(getSetting(db, key));
  return Number.isFinite(v) ? v : fallback;
}

function cleanupExpired(db) {
  const t = nowMs();
  db.prepare(
    "DELETE FROM otp_requests WHERE (consumed_at_ms IS NOT NULL AND consumed_at_ms < ?) OR expires_at_ms < ?",
  ).run(t - 7 * 24 * 3600 * 1000, t);
  db.prepare("DELETE FROM activation_sessions WHERE expires_at_ms < ?").run(t);
  db.prepare("DELETE FROM admin_sessions WHERE expires_at_ms < ?").run(t);
}

module.exports = {
  initDb,
  getSetting,
  setSetting,
  getNumericSetting,
  cleanupExpired,
  nowMs,
};

