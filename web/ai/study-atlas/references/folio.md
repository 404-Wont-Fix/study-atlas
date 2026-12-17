# 词汇与统计 5.0

仅按用户要求查询。默认先读摘要。HTTP 使用 GET /folio，或 D1 查询 SELECT count(*) total,sum(NOT seen) fresh,sum(seen AND due<=unixepoch()) due FROM word_book。不要代签、代练、替用户提交进度。新增词条仍走 words.md 的同一个批量入口。

- 读到期词用 GET /folio?mode=due&size=8；mode 可选 fresh、due、weak、all、studied、mix。size 为 1 至 40。按需指定 offset。D1 用 SELECT word,meaning,due,state FROM word_book WHERE seen AND due<=unixepoch() ORDER BY due LIMIT 8。查未学词用 WHERE NOT seen ORDER BY added DESC,seq LIMIT 8。时间均为 Unix 秒，added 录入，met 首次接触，last 最近新版练习，due 到期。NULL 表示无记录，不推断日期。
- state 在 D1 为 JSON 文本，/folio 返回对象。按词义认读、拼写、独立回忆、听音选词、听音选义、听写、自然拼读分别看 streak、weak、n、errors、at、due。未出现的键表示无该专项轮次证据。streak 达 2 是该能力阶段通过。旧版 level 只代表原拼写进度。工具箱练习和浏览不等同于词汇轮次通过。初识和复测不增加独立正确。
- 仅需要综合分析时 GET /insights?days=28&s=en，或按需使用 history、evidence、skill_totals 和 study_events 查询。按北京时间统计，答题普通正确包含猜对，独立正确只计未标猜测或不会的正确答案。小时分布只涵盖带 hour 的词汇训练事件。累计词数、签到与知识点证据不受时间窗口限制。只在聊天中解释。

- 摘要 done 为今日练过的在库不同词数，newDone 为当日首次接触的在库词数，recent 为最多五个最近练习词。英选中与中选英合并为词义认读，独立回忆用完整默写判分。听音选义独立统计。初识卡、错题回插、猜测和提示不能当作独立掌握。没有分项记录时写未测。仅在用户要求时读取学习进度。

网页 5.2 的智能入口优先新词，用 mode=fresh 先今日再历史未学。每批 8 张仅为展示分页，干扰项不计入目标。今日目标已完成或没有未学词时，再次启动优先到期、薄弱及其他已学词。暂停或提前结算仅保存已发生的事件，未考察不能推断掌握。朗读偏好仅在本机保存。
