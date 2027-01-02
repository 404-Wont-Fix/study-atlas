-- E09 拼读掌握档案：把音素/写法/方向写入学习事件，供只读聚合查询。
-- 只新增可空列，不改写旧记录；未执行时接口返回 migrated:false，前端回退本地档案。
-- 回退：ALTER TABLE word_events DROP COLUMN phonics_phoneme; ...（SQLite ≥3.35）
ALTER TABLE word_events ADD COLUMN phonics_phoneme TEXT;
ALTER TABLE word_events ADD COLUMN phonics_letters TEXT;
ALTER TABLE word_events ADD COLUMN phonics_start INTEGER;
ALTER TABLE word_events ADD COLUMN phonics_direction TEXT;
CREATE INDEX IF NOT EXISTS event_phonics ON word_events(ability,phonics_phoneme,phonics_letters,day);
