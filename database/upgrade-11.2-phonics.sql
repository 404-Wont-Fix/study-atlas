-- E01 拼读映射结构：词级分段映射（字母范围 / 音素 / 位置 / 录音 / 口音 / 审核状态）
-- 可重复执行。只新增表，不改动 lesson_notes.info、phonics_patterns 或既有学习记录。
-- 旧数据（lesson_notes.info.parts）保持只读，由后端按需转换为 origin='legacy' 的内存结构，
-- 不写回本表，也不会自动升级为 verified。
-- 回退：DROP INDEX IF EXISTS phonics_segments_word; DROP TABLE IF EXISTS phonics_segments;

CREATE TABLE IF NOT EXISTS phonics_segments(
 id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(12)))),
 word TEXT NOT NULL,
 start INTEGER NOT NULL,
 end INTEGER NOT NULL,
 letters TEXT NOT NULL,
 phoneme TEXT NOT NULL,
 phonemes TEXT NOT NULL DEFAULT '[]',
 position INTEGER NOT NULL DEFAULT 0,
 audio TEXT NOT NULL DEFAULT '',
 accent TEXT NOT NULL DEFAULT '',
 silent INTEGER NOT NULL DEFAULT 0,
 status TEXT NOT NULL DEFAULT 'guided' CHECK(status IN('guided','verified','retired')),
 origin TEXT NOT NULL DEFAULT 'manual' CHECK(origin IN('manual','legacy')),
 source TEXT NOT NULL DEFAULT '',
 note TEXT NOT NULL DEFAULT '',
 created TEXT DEFAULT CURRENT_TIMESTAMP,
 updated TEXT DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(word,start,end),
 CHECK(length(word) BETWEEN 1 AND 48),
 CHECK(start >= 0 AND start < end AND end <= length(word)),
 CHECK(length(letters) = end - start),
 CHECK(length(phoneme) BETWEEN 1 AND 24),
 CHECK(length(audio) <= 40),
 CHECK(length(accent) <= 16),
 CHECK(silent IN(0,1)),
 CHECK(position >= 0 AND position < 48),
 CHECK(length(source) <= 120),
 CHECK(length(note) <= 240)
);
CREATE INDEX IF NOT EXISTS phonics_segments_word ON phonics_segments(word,status,start);
