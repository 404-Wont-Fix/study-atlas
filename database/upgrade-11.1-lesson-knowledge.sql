-- Additive migration for the lesson knowledge boundary.
CREATE TABLE IF NOT EXISTS lesson_knowledge(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 kind TEXT NOT NULL CHECK(kind IN('word','phrase','grammar','phonics')),
 key TEXT NOT NULL,
 label TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'guided' CHECK(status IN('guided','verified','retired')),
 source TEXT NOT NULL DEFAULT 'manual',
 metadata TEXT NOT NULL DEFAULT '{}',
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(kind,key)
);
CREATE INDEX IF NOT EXISTS lesson_knowledge_status ON lesson_knowledge(status,kind);

CREATE TABLE IF NOT EXISTS phonics_patterns(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 pattern TEXT NOT NULL,
 phoneme TEXT NOT NULL,
 label TEXT NOT NULL,
 examples TEXT NOT NULL DEFAULT '[]',
 mouth TEXT NOT NULL DEFAULT '',
 audio TEXT NOT NULL DEFAULT '',
 status TEXT NOT NULL DEFAULT 'guided' CHECK(status IN('guided','verified','retired')),
 source TEXT NOT NULL DEFAULT 'manual',
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(pattern,phoneme)
);
CREATE INDEX IF NOT EXISTS phonics_patterns_status ON phonics_patterns(status);

CREATE TABLE IF NOT EXISTS lesson_catalog(
 id TEXT PRIMARY KEY,
 kind TEXT NOT NULL CHECK(kind IN('plugin','scene')),
 version INTEGER NOT NULL DEFAULT 1,
 label TEXT NOT NULL,
 definition TEXT NOT NULL DEFAULT '{}',
 enabled INTEGER NOT NULL DEFAULT 1,
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS lesson_catalog_enabled ON lesson_catalog(kind,enabled);

CREATE TABLE IF NOT EXISTS learning_rewards(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 day TEXT NOT NULL,
 kind TEXT NOT NULL,
 amount INTEGER NOT NULL DEFAULT 1,
 source TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(day,kind,source)
);
CREATE TABLE IF NOT EXISTS learner_streak(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 last_day TEXT,
 current_days INTEGER NOT NULL DEFAULT 0,
 best_days INTEGER NOT NULL DEFAULT 0,
 total_days INTEGER NOT NULL DEFAULT 0,
 xp INTEGER NOT NULL DEFAULT 0,
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);
