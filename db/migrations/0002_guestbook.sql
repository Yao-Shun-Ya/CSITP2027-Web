CREATE TABLE guestbook(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  display_name TEXT NOT NULL CHECK(length(display_name) BETWEEN 1 AND 40),
  affiliation TEXT CHECK(affiliation IS NULL OR length(affiliation) <= 80),
  message TEXT NOT NULL CHECK(length(message) BETWEEN 1 AND 1200),
  ip_hash TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','spam')),
  is_read INTEGER NOT NULL DEFAULT 0 CHECK(is_read IN (0,1)),
  created_at INTEGER NOT NULL,
  approved_at INTEGER
);
CREATE INDEX idx_guestbook_status ON guestbook(status, created_at DESC);

CREATE TABLE reactions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT NOT NULL CHECK(target_type IN ('guestbook','figure','news')),
  target_id INTEGER NOT NULL,
  emoji TEXT NOT NULL CHECK(emoji IN ('like','insight','repro','question')),
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(target_type, target_id, emoji, ip_hash)
);
CREATE INDEX idx_reactions_target ON reactions(target_type, target_id);
