DROP TRIGGER IF EXISTS ingest_words;
CREATE TRIGGER IF NOT EXISTS ingest_words INSTEAD OF INSERT ON add_words BEGIN
 SELECT CASE WHEN json_type(NEW.payload) IS NOT 'array' OR json_array_length(NEW.payload) NOT BETWEEN 1 AND 50 OR NOT EXISTS(SELECT 1 FROM subjects WHERE name='英语') OR EXISTS(SELECT 1 FROM json_each(NEW.payload) WHERE json_type(value,'$.word') IS NOT 'text' OR json_type(value,'$.meaning') IS NOT 'text' OR coalesce(json_type(value,'$.example'),'text')<>'text') THEN RAISE(ABORT,'invalid vocabulary') END;
 INSERT INTO vocabulary(s,word,meaning,example) SELECT s,trim(value->>'word'),trim(value->>'meaning'),coalesce(value->>'example','') FROM subjects,json_each(NEW.payload) WHERE name='英语' ON CONFLICT(s,word) DO NOTHING;
END;
