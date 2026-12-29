-- 10.2: 作答动作日志（D1 权威）。只新增表，不改旧表。
-- 记录每道题的作答动作：选择/输入/标记/草稿纸/跳题等，含相对时间与持续时长；不记录任何作答内容。
CREATE TABLE IF NOT EXISTS exam_actions(
 id TEXT NOT NULL,
 seq INTEGER NOT NULL,
 i INTEGER NOT NULL,
 at INTEGER NOT NULL CHECK(at>=0 AND at<=86400),
 kind TEXT NOT NULL CHECK(length(kind) BETWEEN 1 AND 24),
 ms INTEGER NOT NULL DEFAULT 0 CHECK(ms>=0 AND ms<=600000),
 PRIMARY KEY(id,seq),
 FOREIGN KEY(id) REFERENCES attempts(id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS exam_actions_by_id ON exam_actions(id,i);
