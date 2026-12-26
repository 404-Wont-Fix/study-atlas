-- Study Atlas 6.0 Phase 2 migration.
-- Additive only. Safe to run more than once.
-- Historical normal-correct records are never converted into independent records.

CREATE TABLE IF NOT EXISTS smart_migrations(id TEXT PRIMARY KEY, applied TEXT DEFAULT CURRENT_TIMESTAMP);

CREATE TABLE IF NOT EXISTS word_ability(
 word_id TEXT NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE ON UPDATE CASCADE,
 ability TEXT NOT NULL,
 form TEXT NOT NULL DEFAULT '',
 n INTEGER NOT NULL DEFAULT 0,
 good INTEGER NOT NULL DEFAULT 0,
 errors INTEGER NOT NULL DEFAULT 0,
 first_result INTEGER,
 solo INTEGER NOT NULL DEFAULT 0,
 streak INTEGER NOT NULL DEFAULT 0,
 best_streak INTEGER NOT NULL DEFAULT 0,
 last_at INTEGER,
 last_solo_at INTEGER,
 last_round TEXT,
 weak INTEGER NOT NULL DEFAULT 0,
 lapses INTEGER NOT NULL DEFAULT 0,
 due INTEGER NOT NULL DEFAULT 0,
 mastered INTEGER NOT NULL DEFAULT 0,
 difficulty REAL NOT NULL DEFAULT 0,
 stability REAL NOT NULL DEFAULT 0,
 retrievability REAL NOT NULL DEFAULT 0,
 fsrs_state INTEGER NOT NULL DEFAULT 0,
 reps INTEGER NOT NULL DEFAULT 0,
 scheduled_days REAL NOT NULL DEFAULT 0,
 learning_steps INTEGER NOT NULL DEFAULT 0,
 last_review INTEGER,
 error_types TEXT NOT NULL DEFAULT '{}',
 bad_positions TEXT NOT NULL DEFAULT '[]',
 solo_days INTEGER NOT NULL DEFAULT 0,
 last_solo_day TEXT,
 context_solos INTEGER NOT NULL DEFAULT 0,
 solo_contexts TEXT NOT NULL DEFAULT '[]',
 legacy INTEGER NOT NULL DEFAULT 0,
 legacy_merged INTEGER NOT NULL DEFAULT 0,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(word_id,ability,form)
);
CREATE INDEX IF NOT EXISTS ability_due ON word_ability(ability,due);
CREATE INDEX IF NOT EXISTS ability_word ON word_ability(word_id,ability);
CREATE INDEX IF NOT EXISTS ability_weak ON word_ability(weak,due);

CREATE TABLE IF NOT EXISTS word_meta(
 word_id TEXT PRIMARY KEY REFERENCES vocabulary(id) ON DELETE CASCADE ON UPDATE CASCADE,
 mastery INTEGER NOT NULL DEFAULT 0,
 legacy INTEGER NOT NULL DEFAULT 0,
 exam_weight REAL NOT NULL DEFAULT 1,
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS word_events(
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 event_key TEXT UNIQUE,
 batch TEXT NOT NULL,
 session_id TEXT,
 round_id TEXT,
 entry_type TEXT NOT NULL DEFAULT 'word',
 entry_id TEXT NOT NULL,
 word_id TEXT,
 ability TEXT NOT NULL,
 kind TEXT,
 form TEXT NOT NULL DEFAULT '',
 fresh INTEGER NOT NULL DEFAULT 0,
 day TEXT NOT NULL,
 at INTEGER NOT NULL,
 ok INTEGER NOT NULL DEFAULT 0,
 solo INTEGER NOT NULL DEFAULT 0,
 reason TEXT NOT NULL,
 stage TEXT,
 question_id TEXT,
 context_id TEXT,
 input_len INTEGER,
 seconds INTEGER,
 duration_ms INTEGER,
 gap_seconds INTEGER,
 error_type TEXT,
 bad_positions TEXT,
 mastery_before INTEGER,
 mastery_after INTEGER,
 client_reason TEXT,
 source TEXT,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS event_day ON word_events(day);
CREATE INDEX IF NOT EXISTS event_word_ability ON word_events(word_id,ability,at);
CREATE INDEX IF NOT EXISTS event_round ON word_events(round_id);
CREATE INDEX IF NOT EXISTS event_batch ON word_events(batch);

CREATE TABLE IF NOT EXISTS learning_sessions(
 session_id TEXT PRIMARY KEY,
 started_at INTEGER NOT NULL,
 ended_at INTEGER,
 plan_json TEXT NOT NULL DEFAULT '{}',
 stats_json TEXT NOT NULL DEFAULT '{}',
 rounds INTEGER NOT NULL DEFAULT 0,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS learner_settings(
 singleton INTEGER PRIMARY KEY CHECK(singleton=1),
 json TEXT NOT NULL,
 updated TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS phrases(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 s TEXT NOT NULL REFERENCES subjects ON DELETE CASCADE,
 text TEXT NOT NULL COLLATE NOCASE CHECK(length(trim(text)) BETWEEN 1 AND 120),
 normalized TEXT NOT NULL,
 kind TEXT NOT NULL DEFAULT 'phrase' CHECK(kind IN('phrase','collocation','pattern','grammar')),
 meaning TEXT NOT NULL CHECK(length(trim(meaning)) BETWEEN 1 AND 240),
 example TEXT NOT NULL DEFAULT '',
 examples TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(examples)),
 info TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(info)),
 course_id TEXT NOT NULL DEFAULT '',
 difficulty INTEGER NOT NULL DEFAULT 1,
 tags TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(tags)),
 status TEXT NOT NULL DEFAULT 'active',
 source TEXT NOT NULL DEFAULT '',
 seen INTEGER NOT NULL DEFAULT 0,
 met INTEGER,
 last INTEGER,
 mastery INTEGER NOT NULL DEFAULT 0,
 rev INTEGER NOT NULL DEFAULT 0,
 created INTEGER NOT NULL DEFAULT (unixepoch()),
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(s,normalized)
);
CREATE INDEX IF NOT EXISTS phrase_subject ON phrases(s,normalized);
CREATE INDEX IF NOT EXISTS phrase_course ON phrases(course_id);

CREATE TABLE IF NOT EXISTS phrase_ability(
 phrase_id TEXT NOT NULL REFERENCES phrases(id) ON DELETE CASCADE,
 ability TEXT NOT NULL,
 form TEXT NOT NULL DEFAULT '',
 n INTEGER NOT NULL DEFAULT 0,
 good INTEGER NOT NULL DEFAULT 0,
 errors INTEGER NOT NULL DEFAULT 0,
 first_result INTEGER,
 solo INTEGER NOT NULL DEFAULT 0,
 streak INTEGER NOT NULL DEFAULT 0,
 best_streak INTEGER NOT NULL DEFAULT 0,
 last_at INTEGER,
 last_solo_at INTEGER,
 last_round TEXT,
 weak INTEGER NOT NULL DEFAULT 0,
 lapses INTEGER NOT NULL DEFAULT 0,
 due INTEGER NOT NULL DEFAULT 0,
 mastered INTEGER NOT NULL DEFAULT 0,
 difficulty REAL NOT NULL DEFAULT 0,
 stability REAL NOT NULL DEFAULT 0,
 retrievability REAL NOT NULL DEFAULT 0,
 fsrs_state INTEGER NOT NULL DEFAULT 0,
 reps INTEGER NOT NULL DEFAULT 0,
 scheduled_days REAL NOT NULL DEFAULT 0,
 learning_steps INTEGER NOT NULL DEFAULT 0,
 last_review INTEGER,
 error_types TEXT NOT NULL DEFAULT '{}',
 bad_positions TEXT NOT NULL DEFAULT '[]',
 solo_days INTEGER NOT NULL DEFAULT 0,
 last_solo_day TEXT,
 context_solos INTEGER NOT NULL DEFAULT 0,
 solo_contexts TEXT NOT NULL DEFAULT '[]',
 legacy INTEGER NOT NULL DEFAULT 0,
 legacy_merged INTEGER NOT NULL DEFAULT 0,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(phrase_id,ability,form)
);
CREATE INDEX IF NOT EXISTS phrase_ability_due ON phrase_ability(ability,due);

CREATE TABLE IF NOT EXISTS word_forms(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 base_id TEXT NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE ON UPDATE CASCADE,
 form TEXT NOT NULL COLLATE NOCASE,
 form_type TEXT NOT NULL,
 irregular INTEGER NOT NULL DEFAULT 0,
 source TEXT NOT NULL DEFAULT '',
 verified INTEGER NOT NULL DEFAULT 1,
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(base_id,form)
);
CREATE INDEX IF NOT EXISTS form_base ON word_forms(base_id);
CREATE INDEX IF NOT EXISTS form_text ON word_forms(form);

CREATE TABLE IF NOT EXISTS word_contexts(
 id TEXT PRIMARY KEY,
 word_id TEXT NOT NULL REFERENCES vocabulary(id) ON DELETE CASCADE ON UPDATE CASCADE,
 kind TEXT NOT NULL DEFAULT 'meaning',
 sentence TEXT NOT NULL,
 translation TEXT NOT NULL DEFAULT '',
 options TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(options)),
 answer_key TEXT NOT NULL DEFAULT '',
 explanation TEXT NOT NULL DEFAULT '',
 source TEXT NOT NULL DEFAULT 'template',
 status TEXT NOT NULL DEFAULT 'verified',
 prompt_version TEXT NOT NULL DEFAULT '',
 checksum TEXT NOT NULL,
 last_used INTEGER NOT NULL DEFAULT 0,
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(word_id,checksum)
);
CREATE INDEX IF NOT EXISTS context_word ON word_contexts(word_id,status);
CREATE INDEX IF NOT EXISTS context_status ON word_contexts(status);

CREATE TABLE IF NOT EXISTS vocabulary_occurrences(
 id INTEGER PRIMARY KEY AUTOINCREMENT,
 entry_type TEXT NOT NULL DEFAULT 'word',
 entry_id TEXT NOT NULL,
 form TEXT NOT NULL DEFAULT '',
 course_id TEXT NOT NULL DEFAULT '',
 context_type TEXT NOT NULL DEFAULT 'example',
 context_id TEXT,
 sentence_checksum TEXT,
 passive INTEGER NOT NULL DEFAULT 0,
 active INTEGER NOT NULL DEFAULT 0,
 day TEXT NOT NULL,
 created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS occurrence_entry ON vocabulary_occurrences(entry_id,entry_type);
CREATE INDEX IF NOT EXISTS occurrence_day ON vocabulary_occurrences(day);

INSERT OR IGNORE INTO learner_settings(singleton,json) VALUES(1,'{"mode":"exam","dailyNew":10,"dailyMinutes":25,"reviewTarget":20,"weakTarget":8,"contextTarget":8,"desiredRetention":0.9,"fatigue":true}');

DROP VIEW IF EXISTS word_book;
CREATE VIEW word_book AS
 SELECT v.rowid seq,v.*,l.info,p.added,p.met,p.last,coalesce(p.rev,0) rev,coalesce(p.state,'{}') state,
 (v.tries>0 OR p.met IS NOT NULL) seen,coalesce(m.mastery,0) mastery
 FROM vocabulary v LEFT JOIN lesson_notes l USING(id) LEFT JOIN word_path p USING(id) LEFT JOIN word_meta m ON m.word_id=v.id;

DROP VIEW IF EXISTS v_ai_words_smart;
CREATE VIEW v_ai_words_smart AS
 SELECT v.word,v.meaning,v.level,v.streak,v.tries,v.errors,v.recalls,v.due,m.mastery,p.met,p.last,
 (SELECT count(*) FROM word_ability a WHERE a.word_id=v.id AND a.weak=1) weak_abilities
 FROM vocabulary v JOIN subjects s ON s.s=v.s LEFT JOIN word_path p USING(id) LEFT JOIN word_meta m ON m.word_id=v.id
 WHERE s.name='英语';

DROP VIEW IF EXISTS v_ability_due;
CREATE VIEW v_ability_due AS
 SELECT a.word_id,v.word,v.meaning,a.ability,a.form,a.due,a.retrievability,a.stability,a.difficulty,a.weak,a.lapses,
 coalesce(m.mastery,0) mastery
 FROM word_ability a JOIN vocabulary v ON v.id=a.word_id LEFT JOIN word_meta m ON m.word_id=a.word_id;

DROP VIEW IF EXISTS v_smart_events;
CREATE VIEW v_smart_events AS SELECT * FROM word_events;

INSERT OR IGNORE INTO word_meta(word_id,mastery,legacy)
 SELECT v.id,CASE WHEN p.met IS NOT NULL THEN 1 ELSE 0 END,1
 FROM vocabulary v LEFT JOIN word_path p USING(id);

INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'meaning_en_zh','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'meaning_zh_en','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'context','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'audio_meaning','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'audio_word','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'spelling','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'recall','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'dictation','' FROM vocabulary;
INSERT OR IGNORE INTO word_ability(word_id,ability,form) SELECT id,'phonics','' FROM vocabulary;

-- One-time legacy state import. Ordinary counts and explicit solo are imported; timestamped event evidence is merged below.
UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."词义认读".n'),0),
 good=coalesce(json_extract(p.state,'$."词义认读".good'),0),
 errors=coalesce(json_extract(p.state,'$."词义认读".errors'),0),
 last_at=json_extract(p.state,'$."词义认读".at'),
 due=coalesce(json_extract(p.state,'$."词义认读".due'),0),
 weak=coalesce(json_extract(p.state,'$."词义认读".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='meaning_en_zh' AND json_type(p.state,'$."词义认读"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."拼写".n'),0),
 good=coalesce(json_extract(p.state,'$."拼写".good'),0),
 errors=coalesce(json_extract(p.state,'$."拼写".errors'),0),
 last_at=json_extract(p.state,'$."拼写".at'),
 due=coalesce(json_extract(p.state,'$."拼写".due'),0),
 weak=coalesce(json_extract(p.state,'$."拼写".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='spelling' AND json_type(p.state,'$."拼写"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."独立回忆".n'),0),
 good=coalesce(json_extract(p.state,'$."独立回忆".good'),0),
 errors=coalesce(json_extract(p.state,'$."独立回忆".errors'),0),
 last_at=json_extract(p.state,'$."独立回忆".at'),
 due=coalesce(json_extract(p.state,'$."独立回忆".due'),0),
 weak=coalesce(json_extract(p.state,'$."独立回忆".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='recall' AND json_type(p.state,'$."独立回忆"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."听音选词".n'),0),
 good=coalesce(json_extract(p.state,'$."听音选词".good'),0),
 errors=coalesce(json_extract(p.state,'$."听音选词".errors'),0),
 last_at=json_extract(p.state,'$."听音选词".at'),
 due=coalesce(json_extract(p.state,'$."听音选词".due'),0),
 weak=coalesce(json_extract(p.state,'$."听音选词".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='audio_word' AND json_type(p.state,'$."听音选词"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."听音选义".n'),0),
 good=coalesce(json_extract(p.state,'$."听音选义".good'),0),
 errors=coalesce(json_extract(p.state,'$."听音选义".errors'),0),
 last_at=json_extract(p.state,'$."听音选义".at'),
 due=coalesce(json_extract(p.state,'$."听音选义".due'),0),
 weak=coalesce(json_extract(p.state,'$."听音选义".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='audio_meaning' AND json_type(p.state,'$."听音选义"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."听写".n'),0),
 good=coalesce(json_extract(p.state,'$."听写".good'),0),
 errors=coalesce(json_extract(p.state,'$."听写".errors'),0),
 last_at=json_extract(p.state,'$."听写".at'),
 due=coalesce(json_extract(p.state,'$."听写".due'),0),
 weak=coalesce(json_extract(p.state,'$."听写".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='dictation' AND json_type(p.state,'$."听写"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."自然拼读".n'),0),
 good=coalesce(json_extract(p.state,'$."自然拼读".good'),0),
 errors=coalesce(json_extract(p.state,'$."自然拼读".errors'),0),
 last_at=json_extract(p.state,'$."自然拼读".at'),
 due=coalesce(json_extract(p.state,'$."自然拼读".due'),0),
 weak=coalesce(json_extract(p.state,'$."自然拼读".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='phonics' AND json_type(p.state,'$."自然拼读"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."中选英".n'),0),
 good=coalesce(json_extract(p.state,'$."中选英".good'),0),
 errors=coalesce(json_extract(p.state,'$."中选英".errors'),0),
 last_at=json_extract(p.state,'$."中选英".at'),
 due=coalesce(json_extract(p.state,'$."中选英".due'),0),
 weak=coalesce(json_extract(p.state,'$."中选英".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='meaning_zh_en' AND json_type(p.state,'$."中选英"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

UPDATE word_ability AS a SET
 n=coalesce(json_extract(p.state,'$."语境".n'),0),
 good=coalesce(json_extract(p.state,'$."语境".good'),0),
 errors=coalesce(json_extract(p.state,'$."语境".errors'),0),
 last_at=json_extract(p.state,'$."语境".at'),
 due=coalesce(json_extract(p.state,'$."语境".due'),0),
 weak=coalesce(json_extract(p.state,'$."语境".weak'),0),
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id AND a.ability='context' AND json_type(p.state,'$."语境"')='object'
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

-- `good` is ordinary correctness, not independent evidence. Preserve only
-- explicit legacy solo counters here; timestamped event evidence is merged below.
UPDATE word_ability AS a SET
 solo=max(a.solo,CASE a.ability
  WHEN 'meaning_en_zh' THEN coalesce(json_extract(p.state,'$."词义认读".solo'),0)
  WHEN 'meaning_zh_en' THEN coalesce(json_extract(p.state,'$."中选英".solo'),0)
  WHEN 'context' THEN coalesce(json_extract(p.state,'$."语境".solo'),0)
  WHEN 'audio_word' THEN coalesce(json_extract(p.state,'$."听音选词".solo'),0)
  WHEN 'audio_meaning' THEN coalesce(json_extract(p.state,'$."听音选义".solo'),0)
  WHEN 'spelling' THEN coalesce(json_extract(p.state,'$."拼写".solo'),0)
  WHEN 'recall' THEN coalesce(json_extract(p.state,'$."独立回忆".solo'),0)
  WHEN 'dictation' THEN coalesce(json_extract(p.state,'$."听写".solo'),0)
  WHEN 'phonics' THEN coalesce(json_extract(p.state,'$."自然拼读".solo'),0)
  ELSE 0 END),
 streak=max(a.streak,CASE a.ability
  WHEN 'meaning_en_zh' THEN coalesce(json_extract(p.state,'$."词义认读".streak'),0)
  WHEN 'meaning_zh_en' THEN coalesce(json_extract(p.state,'$."中选英".streak'),0)
  WHEN 'context' THEN coalesce(json_extract(p.state,'$."语境".streak'),0)
  WHEN 'audio_word' THEN coalesce(json_extract(p.state,'$."听音选词".streak'),0)
  WHEN 'audio_meaning' THEN coalesce(json_extract(p.state,'$."听音选义".streak'),0)
  WHEN 'spelling' THEN coalesce(json_extract(p.state,'$."拼写".streak'),0)
  WHEN 'recall' THEN coalesce(json_extract(p.state,'$."独立回忆".streak'),0)
  WHEN 'dictation' THEN coalesce(json_extract(p.state,'$."听写".streak'),0)
  WHEN 'phonics' THEN coalesce(json_extract(p.state,'$."自然拼读".streak'),0)
  ELSE 0 END),
 best_streak=max(a.best_streak,CASE a.ability
  WHEN 'meaning_en_zh' THEN coalesce(json_extract(p.state,'$."词义认读".streak'),0)
  WHEN 'meaning_zh_en' THEN coalesce(json_extract(p.state,'$."中选英".streak'),0)
  WHEN 'context' THEN coalesce(json_extract(p.state,'$."语境".streak'),0)
  WHEN 'audio_word' THEN coalesce(json_extract(p.state,'$."听音选词".streak'),0)
  WHEN 'audio_meaning' THEN coalesce(json_extract(p.state,'$."听音选义".streak'),0)
  WHEN 'spelling' THEN coalesce(json_extract(p.state,'$."拼写".streak'),0)
  WHEN 'recall' THEN coalesce(json_extract(p.state,'$."独立回忆".streak'),0)
  WHEN 'dictation' THEN coalesce(json_extract(p.state,'$."听写".streak'),0)
  WHEN 'phonics' THEN coalesce(json_extract(p.state,'$."自然拼读".streak'),0)
  ELSE 0 END),
 last_solo_at=CASE WHEN a.solo>0 THEN a.last_at ELSE a.last_solo_at END,
 legacy=1,legacy_merged=1
FROM word_path p
WHERE a.word_id=p.id
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

INSERT OR IGNORE INTO word_events(event_key,batch,session_id,round_id,entry_type,entry_id,word_id,ability,kind,form,fresh,day,at,ok,solo,reason,stage,seconds,client_reason,source)
 SELECT b.batch||':'||j.key,b.batch,NULL,json_extract(j.value,'$.round'),'word',coalesce(json_extract(j.value,'$.key'),''),coalesce(json_extract(j.value,'$.key'),''),
 CASE coalesce(json_extract(j.value,'$.kind'),'')
  WHEN '拼写' THEN 'spelling' WHEN '独立回忆' THEN 'recall' WHEN '听音选词' THEN 'audio_word'
  WHEN '听音选义' THEN 'audio_meaning' WHEN '听写' THEN 'dictation' WHEN '自然拼读' THEN 'phonics'
  WHEN '词义认读' THEN 'meaning_en_zh' WHEN '英选中' THEN 'meaning_en_zh' WHEN '中选英' THEN 'meaning_zh_en'
  WHEN '语境' THEN 'context' WHEN '句中词义' THEN 'context' ELSE 'meaning_en_zh' END,
 coalesce(json_extract(j.value,'$.kind'),''),'',coalesce(json_extract(j.value,'$.fresh'),0),
 coalesce(json_extract(j.value,'$.day'),date(b.created,'+8 hours')),
 coalesce(json_extract(j.value,'$.at'),unixepoch(b.created)),
 coalesce(json_extract(j.value,'$.ok'),0),coalesce(json_extract(j.value,'$.solo'),0),
 coalesce(json_extract(j.value,'$.reason'),'legacy_import'),json_extract(j.value,'$.stage'),
 coalesce(json_extract(j.value,'$.seconds'),0),json_extract(j.value,'$.clientReason'),'legacy_import'
 FROM learning_batches b,json_each(b.events) j
 WHERE NOT EXISTS(SELECT 1 FROM word_events e WHERE e.event_key=b.batch||':'||j.key);

-- Merge only timestamped solo evidence. Ordinary `ok`/`good` values are not
-- independent correctness and never promote a legacy row by themselves.
UPDATE word_ability AS a SET
 solo=max(a.solo,e.solo),
 streak=CASE WHEN e.solo>0 THEN max(a.streak,CASE WHEN e.days>=2 THEN 2 ELSE 1 END) ELSE a.streak END,
 best_streak=max(a.best_streak,CASE WHEN e.days>=2 THEN 2 ELSE e.solo END),
 solo_days=max(a.solo_days,e.days),
 last_solo_day=CASE WHEN e.solo>0 THEN e.last_day ELSE a.last_solo_day END,
 last_solo_at=CASE WHEN e.solo>0 THEN e.last_at ELSE a.last_solo_at END,
 context_solos=CASE WHEN a.ability='context' THEN max(a.context_solos,e.solo) ELSE a.context_solos END,
 legacy=1,legacy_merged=1
FROM (
 SELECT word_id,ability,count(*) solo,count(distinct day) days,max(day) last_day,max(at) last_at
 FROM word_events WHERE solo=1 AND source='legacy_import'
 GROUP BY word_id,ability
) e
WHERE a.word_id=e.word_id AND a.ability=e.ability
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

WITH evidence AS (
 SELECT m.word_id,
  (SELECT solo FROM word_ability WHERE word_id=m.word_id AND ability='meaning_en_zh') msolo,
  (SELECT streak FROM word_ability WHERE word_id=m.word_id AND ability='meaning_en_zh') mstreak,
  (SELECT solo_days FROM word_ability WHERE word_id=m.word_id AND ability='meaning_en_zh') mdays
 FROM word_meta m
)
UPDATE word_meta AS m SET mastery=max(m.mastery,CASE
 WHEN coalesce(e.msolo,0)>=1 THEN
  CASE WHEN coalesce(e.mstreak,0)>=2 AND coalesce(e.mdays,0)>=2 THEN 3 ELSE 2 END
 ELSE m.mastery END)
FROM evidence e
WHERE e.word_id=m.word_id AND m.legacy=1
 AND NOT EXISTS(SELECT 1 FROM smart_migrations WHERE id='phase2-backfill');

INSERT OR IGNORE INTO word_contexts(id,word_id,kind,sentence,translation,options,answer_key,source,status,checksum)
 SELECT 'ctx:'||v.id,v.id,'meaning',v.example,coalesce(json_extract(l.info,'$.translation'),''),'[]',v.meaning,'legacy_example',
 CASE WHEN instr(lower(v.example),lower(v.word))>0 THEN 'verified' ELSE 'candidate' END,
 'legacy:'||v.id
 FROM vocabulary v LEFT JOIN lesson_notes l USING(id)
 WHERE trim(v.example)<>'';

INSERT OR IGNORE INTO smart_migrations(id) VALUES('phase2-backfill');
