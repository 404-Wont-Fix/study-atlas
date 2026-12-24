-- Study Atlas 6.0 Phase 1 diagnostic queries (read-only)
-- Run on a production export/copy, not on the live database.

-- 1. Solo reason distribution for the last 28 days.
SELECT
  coalesce(json_extract(j.value, '$.reason'), 'legacy_unknown') AS reason,
  coalesce(json_extract(j.value, '$.kind'), 'unknown') AS kind,
  count(*) AS n,
  sum(CASE WHEN CAST(json_extract(j.value, '$.solo') AS INTEGER) = 1 THEN 1 ELSE 0 END) AS solo
FROM learning_batches, json_each(events) j
WHERE json_extract(j.value, '$.day') >= date('now', '-27 days')
GROUP BY reason, kind
ORDER BY n DESC;

-- 2. Per-word ability state: zero independent streak despite many correct.
SELECT
  w.id,
  w.word,
  json_extract(w.state, '$.词义认读.n') AS recognition_n,
  json_extract(w.state, '$.词义认读.streak') AS recognition_streak,
  json_extract(w.state, '$.词义认读.at') AS recognition_at,
  json_extract(w.state, '$.词义认读.due') AS recognition_due
FROM word_book w
WHERE json_extract(w.state, '$.词义认读.n') > 0
ORDER BY recognition_n DESC
LIMIT 50;

-- 3. First-contact time range and suspicious unit/value.
SELECT
  count(*) AS words_with_path,
  min(met) AS min_met,
  max(met) AS max_met,
  min(last) AS min_last,
  max(last) AS max_last,
  sum(CASE WHEN met > unixepoch() THEN 1 ELSE 0 END) AS met_in_future,
  sum(CASE WHEN met > 100000000000 THEN 1 ELSE 0 END) AS met_looks_like_ms
FROM word_path;

-- 4. Due backlog and invalid due values.
SELECT
  count(*) AS total,
  sum(seen) AS seen,
  sum(seen AND due <= unixepoch()) AS due_now,
  sum(seen AND due > unixepoch()) AS future,
  sum(CASE WHEN due IS NULL OR due <> due THEN 1 ELSE 0 END) AS invalid_due
FROM word_book;

-- 5. Round / batch / receipt volume.
SELECT
  (SELECT count(*) FROM learning_batches) AS batches,
  (SELECT count(DISTINCT batch) FROM learning_batches) AS distinct_batches,
  (SELECT count(*) FROM study_receipt) AS receipts,
  (SELECT count(*) FROM word_path WHERE rev = 0) AS never_synced_words;

-- 6. Repeated submissions / duplicate receipts.
SELECT batch, count(*) AS n
FROM learning_batches
GROUP BY batch
HAVING n > 1
ORDER BY n DESC
LIMIT 20;

-- 7. Events without a reason (legacy data).
SELECT count(*) AS events_without_reason
FROM learning_batches, json_each(events) j
WHERE json_extract(j.value, '$.reason') IS NULL;

-- Phase 2: ability and mastery distribution.
SELECT ability, count(*) words, sum(n) answers, sum(solo) solo, sum(weak) weak, sum(streak>=2) passed
FROM word_ability GROUP BY ability ORDER BY ability;
SELECT mastery, count(*) n FROM word_meta GROUP BY mastery ORDER BY mastery;
SELECT count(*) events, sum(solo) solo FROM word_events;
