# 英语词库与复测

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
