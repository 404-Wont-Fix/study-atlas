-- Study Atlas 6.0 Phase 2 rollback (safe, additive data is kept).
-- Old code ignores the new tables. This restores the pre-6.0 word_book shape.

DROP VIEW IF EXISTS v_smart_events;
DROP VIEW IF EXISTS v_ability_due;
DROP VIEW IF EXISTS v_ai_words_smart;
DROP VIEW IF EXISTS word_book;

CREATE VIEW word_book AS
 SELECT v.rowid seq,v.*,l.info,p.added,p.met,p.last,coalesce(p.rev,0) rev,coalesce(p.state,'{}') state,
 (v.tries>0 OR p.met IS NOT NULL) seen
 FROM vocabulary v LEFT JOIN lesson_notes l USING(id) LEFT JOIN word_path p USING(id);

-- New tables are intentionally retained to preserve word_events and ability history.
-- After exporting a backup, an operator may optionally run:
-- DROP TABLE IF EXISTS word_ability;
-- DROP TABLE IF EXISTS word_meta;
-- DROP TABLE IF EXISTS word_events;
-- DROP TABLE IF EXISTS learning_sessions;
-- DROP TABLE IF EXISTS learner_settings;
-- DROP TABLE IF EXISTS phrases;
-- DROP TABLE IF EXISTS phrase_ability;
-- DROP TABLE IF EXISTS word_forms;
-- DROP TABLE IF EXISTS word_contexts;
-- DROP TABLE IF EXISTS vocabulary_occurrences;
-- DROP TABLE IF EXISTS smart_migrations;
