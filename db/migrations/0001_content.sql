CREATE TABLE contents(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK(kind IN ('paper','figure','milestone','news')),
  slug TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'zh' CHECK(lang IN ('zh','en')),
  title TEXT NOT NULL,
  summary TEXT,
  body_md TEXT,
  payload TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  version INTEGER NOT NULL DEFAULT 1,
  published_at INTEGER,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  UNIQUE(kind, slug, lang)
);
CREATE INDEX idx_contents_kind_status ON contents(kind, status, published_at DESC);
CREATE INDEX idx_contents_slug ON contents(slug);

CREATE TABLE content_revisions(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id INTEGER NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  snapshot TEXT NOT NULL,
  author TEXT,
  note TEXT,
  created_at INTEGER NOT NULL,
  UNIQUE(content_id, version)
);

CREATE TABLE media(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  content_id INTEGER REFERENCES contents(id) ON DELETE SET NULL,
  path TEXT NOT NULL,
  mime TEXT NOT NULL,
  bytes INTEGER NOT NULL,
  sha256 TEXT,
  caption TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_media_content ON media(content_id);
