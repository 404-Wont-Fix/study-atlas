# 英语词库与复测

只在用户要求时按进度加词。先查名为「英语」的真实学科和教学范围，缺失时先说明，获授权再按 subjects.md 创建。不要从卷面自动采集生词。用 q 检索或按候选词查重，分小批补入。每批 1–50 条，word 为 1–48 个英文字母，meaning 为 1–160 字中文释义，可选 example 最多 240 字。拼写忽略大小写去重，已有词保持不变。需修改或删除时让用户在词条索引中操作。

示例数组
```json
[{"word":"student","meaning":"学生","example":"I am a student."},{"word":"teacher","meaning":"老师"}]
```

## HTTP

GET /words?mode=due 取到期词，mode 可选 all、new、weak（有过失误）、due、deck（练习顺序），q 按拼写或中文查找。默认每页 20 条，deck 最多 5 条。按 next 传 offset。summary 包括 total、fresh、due、mastered 和 upcoming。POST /words 发送 {"words":[...]}。回执 rows 是写入后读回的词和释义，核对后再报告，已有词不算新增。

短语与固定搭配使用 POST /phrases（text、meaning、kind、example 可选），独立掌握，不从组成词继承；词形关系用 GET /forms?id=词条ID，手工补充用 POST /forms。6.0 的 word_ability 是九项能力权威数据，旧字段只作兼容。

## D1

用参数化 SELECT word,level,streak,tries,errors,recalls,due FROM v_ai_words WHERE tries>0 AND due<=unixepoch() ORDER BY due LIMIT 10 查待复习。加词用 INSERT INTO add_words(payload) VALUES(?)，参数为上述数组 JSON 字符串。前后用 SELECT word,meaning FROM v_ai_words WHERE word IN (SELECT value FROM json_each(?))，参数为拼写数组 JSON。禁止直接改 vocabulary、代为提交练习或删除。

## 解释进度

旧版按 level 记录拼写，4.0 按分项能力查询，旧 tries 为零也可能已初识。请优先使用 word_book 和 /folio 判断是否未学。

## 可选教学资料

两通道共用同一结构。每词可附 info 对象，序列化后不超过 4000 字符。pos、ipa、syllables、guide、translation、variants 为字符串，分别记录词性、音标、音节、拼读指导、例句译文和其他读法。多义合并到 meaning，主读法用于拆音。没有依据则省略，禁止猜测。

```json
{"word":"teacher","meaning":"教师","example":"She is a teacher.","info":{"pos":"名词","ipa":"ˈtiːtʃə","syllables":"teach·er","parts":[["t","t"],["ea","iː"],["ch","tʃ"],["er","ə"]],"guide":"ea 在这里读长音。","translation":"她是一位老师。"}}
```

parts 按拼写顺序列出字母组与英式音素，多个音用 + 连接，静音用 -。合并后必须分别还原原词和去掉重音、分隔符的 IPA。重复添加只补首份缺失的 info，不改旧资料。GET /words?detail=1&q=teacher&exact=1 返回 id、example、info。筛选另支持 mastered、studied，sort 可取 az、due、errors。D1 按需 SELECT id,word,info FROM studio_words WHERE word=?，info 为 JSON 文本。能力明细见 studio.md。

5.0 词汇分项进度、到期顺序及学习统计按需读 [folio.md](folio.md)。
