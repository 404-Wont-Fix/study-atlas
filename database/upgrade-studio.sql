-- 2.3 -> 3.0. No existing rows are rewritten.
CREATE TABLE IF NOT EXISTS day_marks(day TEXT PRIMARY KEY, kind TEXT NOT NULL CHECK(kind IN ('manual','makeup','off')));
CREATE TABLE IF NOT EXISTS exam_plans(id TEXT PRIMARY KEY,title TEXT NOT NULL,day TEXT NOT NULL,created TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS exam_pin(slot INTEGER PRIMARY KEY CHECK(slot=1),id TEXT NOT NULL REFERENCES exam_plans ON DELETE CASCADE);
CREATE TABLE IF NOT EXISTS lesson_notes(id TEXT PRIMARY KEY REFERENCES vocabulary(id) ON UPDATE CASCADE ON DELETE CASCADE,info TEXT NOT NULL CHECK(json_valid(info) AND json_type(info)='object' AND length(info)<=4000));
CREATE TABLE IF NOT EXISTS learning_batches(batch TEXT PRIMARY KEY,kind TEXT NOT NULL,events TEXT NOT NULL CHECK(json_valid(events)),created TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS exam_clock(id TEXT PRIMARY KEY REFERENCES attempts(id) ON DELETE CASCADE,days TEXT NOT NULL CHECK(json_valid(days)));
CREATE INDEX IF NOT EXISTS clock_by_date ON attempts(created);
CREATE VIEW IF NOT EXISTS study_events AS
 SELECT batch,kind,j.value->>'day' day,j.value->>'key' item,j.value->>'ok' ok,j.value->>'fresh' fresh,j.value->>'seconds' seconds,j.value->>'solo' solo
 FROM learning_batches,json_each(events) j;
CREATE VIEW IF NOT EXISTS skill_totals AS SELECT kind,item,count(*) n,sum(ok) good,sum(solo) independent,max(day) last FROM study_events GROUP BY kind,item;
CREATE VIEW IF NOT EXISTS active_days AS SELECT day FROM study_events UNION SELECT date(created,'+8 hours') FROM attempts JOIN exam_clock USING(id);
CREATE VIEW IF NOT EXISTS attendance AS SELECT day,kind FROM day_marks WHERE kind!='off' UNION ALL SELECT day,'auto' FROM active_days WHERE NOT EXISTS(SELECT 1 FROM day_marks m WHERE m.day=active_days.day);
CREATE VIEW IF NOT EXISTS studio_words AS SELECT v.*,l.info FROM vocabulary v LEFT JOIN lesson_notes l USING(id);
CREATE TRIGGER IF NOT EXISTS before_practice BEFORE INSERT ON learning_batches WHEN NEW.kind='拼写' BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM json_each(NEW.events) j LEFT JOIN vocabulary v ON v.id=j.value->>'key' WHERE v.lastBatch IS NOT NEW.batch) THEN RAISE(ABORT,'stale round') END;
END;
CREATE TRIGGER IF NOT EXISTS forget_word_stats AFTER DELETE ON vocabulary BEGIN
 UPDATE learning_batches SET events=(SELECT json_group_array(json(CASE WHEN value->>'key'=OLD.id THEN json_remove(value,'$.key') ELSE value END)) FROM json_each(events)) WHERE instr(events,OLD.id)>0;
END;
CREATE TRIGGER IF NOT EXISTS follow_word_stats AFTER UPDATE OF id ON vocabulary WHEN OLD.id<>NEW.id BEGIN
 UPDATE learning_batches SET events=replace(events,OLD.id,NEW.id) WHERE instr(events,OLD.id)>0 AND OLD.word=NEW.word;
END;
CREATE TRIGGER IF NOT EXISTS follow_word_reset AFTER UPDATE OF id ON vocabulary WHEN OLD.word<>NEW.word BEGIN
 DELETE FROM lesson_notes WHERE id IN (NEW.id,OLD.id);
 UPDATE learning_batches SET events=replace(events,OLD.id,'') WHERE instr(events,OLD.id)>0;
END;
DROP TRIGGER IF EXISTS ingest_words;
CREATE TRIGGER ingest_words INSTEAD OF INSERT ON add_words BEGIN
 SELECT CASE WHEN json_type(NEW.payload) IS NOT 'array' OR json_array_length(NEW.payload) NOT BETWEEN 1 AND 50 OR NOT EXISTS(SELECT 1 FROM subjects WHERE name='英语') OR EXISTS(SELECT 1 FROM json_each(NEW.payload) WHERE json_type(value,'$.word') IS NOT 'text' OR json_type(value,'$.meaning') IS NOT 'text' OR coalesce(json_type(value,'$.example'),'text')<>'text' OR coalesce(json_type(value,'$.info'),'object')<>'object') THEN RAISE(ABORT,'invalid vocabulary') END;
 INSERT INTO vocabulary(s,word,meaning,example) SELECT s,trim(value->>'word'),trim(value->>'meaning'),coalesce(value->>'example','') FROM subjects,json_each(NEW.payload) WHERE name='英语' ON CONFLICT(s,word) DO NOTHING;
 INSERT INTO lesson_notes(id,info) SELECT v.id,w.value->'info' FROM json_each(NEW.payload) w JOIN vocabulary v ON v.word=trim(w.value->>'word') JOIN subjects u USING(s) WHERE u.name='英语' AND json_type(w.value,'$.info')='object' ON CONFLICT(id) DO NOTHING;
END;
INSERT INTO ai_help(topic,body) VALUES('studio','# 学习日历与能力记录

按北京时间 YYYY-MM-DD 解读。先查指定月份摘要，必要时按词条 id 取能力记录。没有日记录不能推断没学习。历史交卷按提交日统计，早期时长、背词和签到不补造。打卡允许手动取消，浏览不等于答对。

- HTTP 教学接口 GET /calendar?month=2026-12 返回 today、off（今日取消）、marks（全部有效打卡）、plans（全部计划，pinned 为主目标）、papers（当月分日分科）、clock（有效答题秒数）、tools（每日分项）。GET /skills?id=词条ID 取单词能力明细，省略 id 则按 next 传 offset，每页最多 100 项。
- D1 查询 SELECT day,kind FROM attendance WHERE day BETWEEN ? AND ?。考试用 SELECT e.title,e.day,p.id IS NOT NULL pinned FROM exam_plans e LEFT JOIN exam_pin p USING(id)。专项按需 SELECT kind,n,good,independent,last FROM skill_totals WHERE item=?，item 可用 studio_words.id、字母或音素。每日摘要 SELECT kind,count(*) n,sum(ok) good,sum(solo) solo,sum(seconds) seconds FROM study_events WHERE day=? GROUP BY kind。
- manual、makeup、auto 分别为手动、补签、自动。n 是练习次数，good 含提示后答对，solo 或 independent 是独立正确次数。拼写 fresh 表示首次接触。浏览类只报次数。不可由拼写推断听力或发音水平。不得代打卡、修改计划或提交成绩。
') ON CONFLICT(topic) DO UPDATE SET body=excluded.body;
INSERT INTO ai_help(topic,body) VALUES('words','# 英语词库与复测

只在用户要求时按进度加词。先查名为「英语」的真实学科和教学范围，缺失时先说明，获授权再按 subjects.md 创建。不要从卷面自动采集生词。用 q 检索或按候选词查重，分小批补入。每批 1–50 条，word 为 1–48 个英文字母，meaning 为 1–160 字中文释义，可选 example 最多 240 字。拼写忽略大小写去重，已有词保持不变。需修改或删除时让用户在词条索引中操作。

示例数组
```json
[{"word":"student","meaning":"学生","example":"I am a student."},{"word":"teacher","meaning":"老师"}]
```

## HTTP

GET /words?mode=due 取到期词，mode 可选 all、new、weak（有过失误）、due、deck（练习顺序），q 按拼写或中文查找。默认每页 20 条，deck 最多 5 条。按 next 传 offset。summary 包括 total、fresh、due、mastered 和 upcoming。POST /words 发送 {"words":[...]}。回执 rows 是写入后读回的词和释义，核对后再报告，已有词不算新增。

## D1

用参数化 SELECT word,level,streak,tries,errors,recalls,due FROM v_ai_words WHERE tries>0 AND due<=unixepoch() ORDER BY due LIMIT 10 查待复习。加词用 INSERT INTO add_words(payload) VALUES(?)，参数为上述数组 JSON 字符串。前后用 SELECT word,meaning FROM v_ai_words WHERE word IN (SELECT value FROM json_each(?))，参数为拼写数组 JSON。禁止直接改 vocabulary、代为提交练习或删除。

## 解释进度

due 为 Unix 秒，tries 是练习次数，errors 包含想不起来，recalls 只计独立正确，streak 是本级独立连对。level 0–2 为逐步扩大挖空，3 为全词默写，4 为过关后复测。看答案后立即练习不增加连对，独立连对两次晋级。不得把同轮穿插复测说成隔日掌握。词库进度独立于试卷分数。

## 可选教学资料

两通道共用同一结构。每词可附 info 对象，序列化后不超过 4000 字符。pos、ipa、syllables、guide、translation、variants 为字符串，分别记录词性、音标、音节、拼读指导、例句译文和其他读法。多义合并到 meaning，主读法用于拆音。没有依据则省略，禁止猜测。

```json
{"word":"teacher","meaning":"教师","example":"She is a teacher.","info":{"pos":"名词","ipa":"ˈtiːtʃə","syllables":"teach·er","parts":[["t","t"],["ea","iː"],["ch","tʃ"],["er","ə"]],"guide":"ea 在这里读长音。","translation":"她是一位老师。"}}
```

parts 按拼写顺序列出字母组与英式音素，多个音用 + 连接，静音用 -。合并后必须分别还原原词和去掉重音、分隔符的 IPA。重复添加只补首份缺失的 info，不改旧资料。GET /words?detail=1&q=teacher&exact=1 返回 id、example、info。筛选另支持 mastered、studied，sort 可取 az、due、errors。D1 按需 SELECT id,word,info FROM studio_words WHERE word=?，info 为 JSON 文本。能力明细见 studio.md。
') ON CONFLICT(topic) DO UPDATE SET body=excluded.body;
INSERT INTO ai_help(topic,body) VALUES('desk','# 操作学习桌

左侧目录可收起，窄屏使用顶部导航。首页点学科卡打开对应试卷夹。整卷每页 10 题，操作栏固定，逐题和整卷可随时切换。成绩单每页 4 道解析，题号可以跨页定位。错题本先选学科，每页 5 条。知识点先选学科，再按类别筛选。统计的正确率含猜对，得分率按分值计算，优先复习按失分题次再按猜测次数排序。

删除试卷只由使用者在「试卷夹 → 删除」核对提示、输入卷号并确认。永久移除该编号所有版本、提交、逐题记录、任务、重判和本机相关草稿，学科与知识点保留，其他设备可能留有缓存。AI 不代为调用删除接口，不直接执行 DELETE 或操作 erase_request。已删除或找不到的卷子不推断作答、不自动重建、不复用旧卷号。

学科删除仅由使用者在「学科档案 → 删除学科」核对关联范围，输入或复制粘贴完整学科名后确认。将永久清除该学科档案、知识点、所有试卷和相关作答，保留审计记录。其他学科不受影响。不得通过 AI 或 SQL 代删，禁止操作 subject_delete_preview、erase_request。找不到学科时先查学科目录，不自动重建。

记单词支持加词、查找、编辑、确认删除和英语语音。删除英语会清除关联词条和进度。学习工具中的遮挡背诵和一分钟白纸不保存数据。

学习日历按北京时间显示，点击日期查看明细和补签，考试计划可以编辑、删除和设置主目标。记单词支持暂停续练、批量管理、教学资料和卡片内快捷工具。学习工具提供字母、音标、拼读、听力、朗读和临时跟读录音。详见 studio.md 和 words.md。
') ON CONFLICT(topic) DO UPDATE SET body=excluded.body;
