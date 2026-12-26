-- Additive, repeatable installation on 6.2. No backfill or changes to grades.
CREATE TABLE IF NOT EXISTS repair_events(
 nonce TEXT PRIMARY KEY, attempt TEXT NOT NULL, idx INTEGER NOT NULL, revision INTEGER NOT NULL,
 ok INTEGER NOT NULL CHECK(ok IN(0,1)), assisted INTEGER NOT NULL CHECK(assisted IN(0,1)),
 created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY(attempt,idx) REFERENCES responses(id,i) ON DELETE CASCADE);
CREATE INDEX IF NOT EXISTS repair_item ON repair_events(attempt,idx,created);
CREATE VIEW IF NOT EXISTS v_tutor7 AS
SELECT a.s,a.name,substr(a.progress,1,360) progress,substr(a.rules,1,520) rules,a.goal,
 length(a.rules)>520 OR length(a.progress)>360 clipped,
 (SELECT json_group_array(json_array(p,v,id,good,n,guesses,unknowns,revision)) FROM
 (SELECT * FROM history WHERE s=a.s ORDER BY seq DESC LIMIT 3)) recent,
 (SELECT json_group_array(json_array(substr(k,1,80),good,n,guesses,unknowns,streak)) FROM
 (SELECT * FROM v_ai_mastery WHERE s=a.s AND n>0 AND streak<goal ORDER BY n-good+guesses DESC,last DESC LIMIT 6)) focus,
 (SELECT json_group_array(json_array(p,v,n)) FROM
 (SELECT p,v,n FROM v_ai_paper_summary b WHERE b.s=a.s AND NOT EXISTS(SELECT 1 FROM attempts t WHERE t.p=b.p AND t.v=b.v) ORDER BY created DESC LIMIT 4)) pending,
 (SELECT json_array(count(*),coalesce(sum(r.ok AND NOT r.assisted),0)) FROM repair_events r JOIN attempts t ON t.id=r.attempt JOIN papers b ON b.p=t.p AND b.v=t.v WHERE b.s=a.s) repairs,
 CASE WHEN a.name='英语' THEN (SELECT json_group_array(json_array(ability,good,n,known,independent)) FROM
 (SELECT ability,sum(ok) good,count(*) n,count(e.event_key) known,sum(CASE WHEN e.event_key IS NOT NULL THEN solo END) independent FROM word_events w LEFT JOIN event_evidence e USING(event_key) WHERE entry_type='word' AND kind!='初识' AND day>=date('now','+8 hours','-6 days') GROUP BY ability)) END week,
 CASE WHEN a.name='英语' THEN (SELECT json_group_array(word) FROM
 (SELECT v.word FROM word_ability w JOIN vocabulary v ON v.id=w.word_id WHERE v.s=a.s AND w.due>0 AND w.due<=unixepoch() GROUP BY v.id ORDER BY min(w.due) LIMIT 12)) END due,
 CASE WHEN a.name='英语' THEN (SELECT json_group_array(json_array(game,n,solo)) FROM (SELECT game,count(*) n,sum(ok AND NOT assisted) solo FROM game_attempts WHERE day>=date('now','+8 hours','-6 days') GROUP BY game)) END games
FROM subjects a;
-- Compact input uses the existing import validators. No table bypass.
CREATE VIEW IF NOT EXISTS tutor_words7 AS SELECT NULL payload WHERE 0;
CREATE TRIGGER IF NOT EXISTS tutor_words7_write INSTEAD OF INSERT ON tutor_words7 BEGIN
 SELECT CASE WHEN json_type(NEW.payload) IS NOT 'array' OR EXISTS(SELECT 1 FROM json_each(NEW.payload) WHERE type!='array' OR json_array_length(value) NOT BETWEEN 2 AND 3) THEN RAISE(ABORT,'Invalid vocabulary rows') END;
 INSERT INTO add_words(payload) SELECT json_group_array(json_object('word',value->>0,'meaning',value->>1,'example',coalesce(value->>2,''))) FROM json_each(NEW.payload);
END;
CREATE VIEW IF NOT EXISTS tutor_paper7 AS SELECT NULL payload WHERE 0;
CREATE TRIGGER IF NOT EXISTS tutor_paper7_write INSTEAD OF INSERT ON tutor_paper7 BEGIN
 SELECT CASE WHEN json_type(NEW.payload,'$.rows') IS NOT 'array' OR EXISTS(SELECT 1 FROM json_each(NEW.payload,'$.rows') WHERE type!='array' OR json_array_length(value) NOT BETWEEN 6 AND 8 OR json_type(value,'$[2]') IS NOT 'array' OR json_array_length(value,'$[2]')>26) THEN RAISE(ABORT,'Invalid question rows') END;
 INSERT INTO publish(payload)
 SELECT json_object('schema','1.0','papers',json_array(json_set(json_remove(NEW.payload,'$.rows'),'$.q',json_group_array(json_patch(
  json_object('id','q'||(r.key+1),'t',r.value->>0,'stem',r.value->>1,'a',json(r.value->3),'why',r.value->>4,'tags',json(r.value->5),'pts',coalesce(r.value->>6,1)),
  json_object('o',CASE WHEN r.value->>0='fill' THEN NULL ELSE json((SELECT json_group_object(char(65+o.key),o.value) FROM json_each(r.value,'$[2]') o)) END,'g',r.value->>7)
 ))))) FROM json_each(NEW.payload,'$.rows') r;
END;
INSERT OR IGNORE INTO ai_help(topic,body) VALUES('quick7','先 SELECT * FROM v_tutor7 WHERE s=? 。recent 最近三卷 [卷号,版本,提交ID,正确,总题,猜测,不会,重判版本]，focus 为 [知识点,正确,总题,猜测,不会,连续通过]。clipped=1 另读 v_ai_context。week 为近7天 [能力,答对,总数,证据数,有证据独立答对]。repairs 重练与原卷分开。按需读 v_ai_errors。授权发卷 INSERT INTO tutor_paper7(payload) VALUES(?)，参数为 {p,s,v,title,type,rows:[[题型,题干,选项数组,答案数组,解析,标签数组,可选分值,可选材料ID]]} 的 JSON。题型 single/multi/tf/fill，选项从 A 起，填空选项为空数组，答案按空分组。核验 v_ai_paper_summary。授权加词 INSERT INTO tutor_words7(payload) VALUES(?)，参数为 [[单词,释义,可选例句]] 的 JSON，查 vocabulary 核验。');
