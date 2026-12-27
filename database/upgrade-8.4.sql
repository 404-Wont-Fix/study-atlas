-- 8.4: 每道题的作答计时（D1 权威）。AE 只做采样统计，不替代本表。
CREATE TABLE IF NOT EXISTS response_clock(
 id TEXT NOT NULL,
 i INTEGER NOT NULL,
 seconds INTEGER NOT NULL CHECK(seconds>=0 AND seconds<=86400),
 PRIMARY KEY(id,i),
 FOREIGN KEY(id,i) REFERENCES responses(id,i) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS response_clock_by_id ON response_clock(id);
