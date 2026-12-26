-- Additive contract. Existing mastery and evidence retained until next evaluation.
CREATE TABLE IF NOT EXISTS event_evidence(
 event_key TEXT PRIMARY KEY REFERENCES word_events(event_key) ON DELETE CASCADE,
 action_id TEXT NOT NULL UNIQUE, schema_version INTEGER NOT NULL DEFAULT 2,
 retry INTEGER, helped INTEGER, guessed INTEGER, attempt_index INTEGER,
 received_at INTEGER NOT NULL, extensions TEXT CHECK(json_valid(extensions)));
CREATE TABLE IF NOT EXISTS game_attempts(
 id TEXT PRIMARY KEY, session TEXT NOT NULL, word_id TEXT NOT NULL, game TEXT NOT NULL,
 ok INTEGER NOT NULL, assisted INTEGER NOT NULL, seconds INTEGER NOT NULL,
 day TEXT NOT NULL, received INTEGER NOT NULL, version INTEGER NOT NULL DEFAULT 1);
CREATE INDEX IF NOT EXISTS game_day ON game_attempts(day,game);
CREATE TABLE IF NOT EXISTS ai_leases(
 request_key TEXT PRIMARY KEY, provider TEXT NOT NULL, period TEXT NOT NULL, currency TEXT NOT NULL,
 amount REAL NOT NULL, deadline INTEGER NOT NULL, state TEXT NOT NULL, actual REAL);
CREATE INDEX IF NOT EXISTS lease_deadline ON ai_leases(state,deadline);
DROP VIEW IF EXISTS study_events;
CREATE VIEW study_events AS
 SELECT batch,CASE WHEN entry_type='phrase' THEN '短语'||kind ELSE kind END kind,
 day,entry_id item,ok,fresh,seconds,solo FROM word_events WHERE source IS NOT 'legacy_import'
 UNION ALL
 SELECT b.batch,b.kind,j.value->>'day',j.value->>'key',j.value->>'ok',j.value->>'fresh',j.value->>'seconds',j.value->>'solo'
 FROM learning_batches b,json_each(b.events) j
 WHERE NOT EXISTS(SELECT 1 FROM study_receipt r WHERE r.batch=coalesce(j.value->>'receipt',b.batch)
 AND EXISTS(SELECT 1 FROM word_events w WHERE w.batch=r.batch AND w.source IS NOT 'legacy_import'));
INSERT OR IGNORE INTO smart_migrations(id) VALUES('6.2-evidence-v2');
CREATE TRIGGER IF NOT EXISTS reserve_ai_v2 AFTER INSERT ON ai_leases BEGIN
 SELECT CASE WHEN NEW.currency!='NEURONS' AND NOT EXISTS(SELECT 1 FROM ai_providers WHERE id=NEW.provider AND currency=NEW.currency) THEN RAISE(ABORT,'currency changed') END;
 UPDATE ai_budget SET reserved=reserved+NEW.amount,calls=calls+1,in_flight=in_flight+1
 WHERE NEW.currency='NEURONS' AND period=NEW.period AND scope='app' AND user_key=''
 AND reserved+spent+NEW.amount<=limit_neurons AND in_flight<concurrency AND (call_limit=0 OR calls<call_limit);
 SELECT CASE WHEN NEW.currency='NEURONS' AND changes()!=1 THEN RAISE(ABORT,'budget_app') END;
 UPDATE ai_cost_budget SET reserved_cost=reserved_cost+NEW.amount,calls=calls+1,in_flight=in_flight+1
 WHERE NEW.currency!='NEURONS' AND period=NEW.period AND provider_id=NEW.provider AND currency=NEW.currency
 AND reserved_cost+spent_cost+NEW.amount<=limit_cost
 AND in_flight<coalesce((SELECT json->>'concurrency' FROM ai_config WHERE singleton=1),2)
 AND calls<coalesce((SELECT json->>'maxCallsPerApp' FROM ai_config WHERE singleton=1),200);
 SELECT CASE WHEN NEW.currency!='NEURONS' AND changes()!=1 THEN RAISE(ABORT,'budget_provider') END;
END;
CREATE TRIGGER IF NOT EXISTS settle_ai_v2 AFTER UPDATE OF state ON ai_leases
WHEN OLD.state IN ('held','sent') AND NEW.state IN ('settled','unknown','released') BEGIN
 UPDATE ai_budget SET reserved=max(0,reserved-NEW.amount),spent=spent+NEW.actual,in_flight=max(0,in_flight-1)
 WHERE NEW.currency='NEURONS' AND period=NEW.period AND scope='app' AND user_key='';
 UPDATE ai_cost_budget SET reserved_cost=max(0,reserved_cost-NEW.amount),spent_cost=spent_cost+NEW.actual,in_flight=max(0,in_flight-1)
 WHERE NEW.currency!='NEURONS' AND period=NEW.period AND provider_id=NEW.provider AND currency=NEW.currency;
 UPDATE ai_requests SET status='error',error=NEW.state,spent=NEW.actual,updated=CURRENT_TIMESTAMP WHERE request_key=NEW.request_key AND NEW.state!='settled';
END;
CREATE TRIGGER IF NOT EXISTS lock_currency_v2 BEFORE UPDATE OF currency ON ai_providers
WHEN NEW.currency!=OLD.currency AND EXISTS(SELECT 1 FROM ai_cost_budget WHERE provider_id=OLD.id AND (in_flight>0 OR (period=date('now') AND calls>0)))
BEGIN SELECT RAISE(ABORT,'currency locked'); END;
CREATE INDEX IF NOT EXISTS event_followup_v2 ON word_events(word_id,day,at);
CREATE VIEW IF NOT EXISTS v_learning_daily_v2 AS
 SELECT day,ability,count(*) answers,sum(seconds) seconds,sum(ok) correct,sum(solo) independent,
 sum(e.retry) retries,count(e.action_id) evidence
 FROM word_events w LEFT JOIN event_evidence e USING(event_key)
 WHERE w.entry_type='word' AND w.kind!='初识' GROUP BY day,ability;
