CREATE TABLE events(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('pageview','download','verify','outbound')),
  path TEXT NOT NULL,
  referrer TEXT,
  country TEXT,
  region TEXT,
  device TEXT,
  ip_hash TEXT NOT NULL,
  target TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_events_type_time ON events(type, created_at DESC);
CREATE INDEX idx_events_path_time ON events(path, created_at DESC);
CREATE INDEX idx_events_created ON events(created_at);

CREATE TABLE daily_stats(
  day TEXT NOT NULL,
  path TEXT NOT NULL,
  type TEXT NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  uniques INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(day, path, type)
);
CREATE INDEX idx_daily_day ON daily_stats(day DESC);

CREATE TABLE presence(
  session_id TEXT PRIMARY KEY,
  path TEXT NOT NULL,
  country TEXT,
  last_seen INTEGER NOT NULL
);
CREATE INDEX idx_presence_seen ON presence(last_seen DESC);

CREATE TABLE audit_log(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  target TEXT,
  detail TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_audit_time ON audit_log(created_at DESC);
