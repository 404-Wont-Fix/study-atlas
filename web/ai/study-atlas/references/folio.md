> 6.2.0-rc.1 更新　L3 要求双向识别各跨日稳定独立答对，L4 增加两个不同的已核对语境，L5 属于强化。游戏作答仅用于辅助分析，不能折算成正式独立答对或直接写入 FSRS。旧事件缺少的证据保留未知。

# 词汇与统计 6.0

仅按用户要求查询。默认先读摘要。HTTP 使用 GET /folio，或 D1 查询 `word_book`、`word_ability`、`word_meta`。不要代签、代练、替用户提交进度。新增词条仍走 words.md 的同一个批量入口。

- 读到期词用 GET /folio?mode=due&size=8；mode 可选 fresh、due、weak、all、studied、mix。size 为 1 至 40。D1 查询 `SELECT word,meaning,due,state FROM word_book WHERE seen AND due<=unixepoch() ORDER BY due LIMIT 8`。查未学词用 `WHERE NOT seen ORDER BY added DESC,seq LIMIT 8`。时间均为 Unix 秒，added 录入，met 首次接触，last 最近练习，due 最早核心能力到期。
- `word_book.state` 是旧版兼容镜像；新版权威数据在 `word_ability`。按词义认读、中选英、语境、拼写、独立回忆、听音选词、听音选义、听写、自然拼读分别看 `n/good/errors/solo/streak/solo_days/weak/lapses/due/mastered`。`form=''` 为原形；词形练习记录在 `word_forms` 关联下。
- `word_meta.mastery` 为 L0–L5：未学习、已接触、初步认识、稳定识别、语境掌握、主动回忆。L4 需要不同例句的语境独立正确至少 2 次；L5 还需要主动回忆与拼写/听写。专升本以 L4 为主要目标。
- 独立正确：初识、同轮、90 秒内、猜测、提示、订正、搁置不计；同日独立可到 L2，跨日 `solo_days>=2` 才到 L3。`word_events.reason` 是可追踪依据。历史普通 `good` 不会自动迁移成独立；显式 legacy `solo` 仅作弱证据，跨日事件证据才参与 L3。
- `GET /study/plan` 返回按每日时间预算（默认 25 分钟，可 POST 同日接口调整 `dailyMinutes`）编排的任务：每日新词目标默认 10、可设 0–100（0 表示只复习），专升本核心为英选中/中选英/语境，独立回忆/拼写等辅助能力可延后；`due` 是 FSRS 到期，`items` 是实际任务，`deferred`/`coreBacklog`/`auxBacklog` 不隐藏。`GET /skills?id=词条ID&smart=1` 返回九项能力明细。
- 短语：`GET /phrases`、`POST /phrases`；`phrases` 与 `phrase_ability` 独立，不从组成单词继承。词形：`GET /forms?id=词条ID`。
- 仅需要综合分析时 GET /insights?days=28&s=en，或按需使用 `word_events`、`learning_batches`、`study_events`。按北京时间统计；普通正确包含猜对，独立正确只计未标猜测或不会的正确答案。只在聊天中解释。
- 不虚构未发生的学习、成绩或掌握；数据不足时写“尚未考察/数据积累中”。
