-- Study Atlas 6.0 Phase 2 AI help refresh.
INSERT INTO ai_help(topic,body) VALUES('folio','# 词汇与统计 6.0

仅按用户要求查询。默认先读摘要。HTTP 使用 GET /folio，或 D1 查询 word_book、word_ability、word_meta。不要代签、代练、替用户提交进度。

- 能力：word_ability 每个词 × 9 项能力独立记录 n/good/errors/solo/streak/solo_days/weak/lapses/due/mastered；ability 为 meaning_en_zh、meaning_zh_en、context、audio_meaning、audio_word、spelling、recall、dictation、phonics。form 为空表示原形。
- 掌握：word_meta.mastery 0–5（未学习、已接触、初步认识、稳定识别、语境掌握、主动回忆）。L4 需要不同例句的语境独立正确；L5 还需要主动回忆与拼写/听写。专升本以 L4 为主要目标。
- 独立：初识、同轮、90 秒内、猜测、提示、订正、搁置不计独立；同日满足条件可到 L2，跨日 solo_days≥2 才到 L3。word_events.reason 记录实际依据。历史普通 good 不自动升级；显式 legacy solo 仅作弱证据。
- 设置：learner_settings_user 按 user_key 保存每日新词 0–100、时间预算等；learner_settings 只作旧用户兼容回退。
- AI：AI 是可选增强，不判分、不写掌握；应用级 AI 预算/模型只能由管理员配置，用户只能查看自己的预算。
- 到期：word_ability.due 是能力级 FSRS due；word_book.due 是核心能力最早 due。GET /study/plan 按每日预算（默认 25 分钟，可 POST 调整 dailyMinutes）编排任务，每日新词目标默认 10、可设 0–100（0 表示只复习）；专升本核心为英选中/中选英/语境，独立回忆/拼写等辅助能力可延后；items 是实际任务，due/coreBacklog/auxBacklog/fullDueMinutes 是到期与延后量，不删除到期任务。
- 短语：phrases 与 phrase_ability 独立掌握，不从组成词继承。词形：word_forms 关联原形，word_ability.form 保留独立记录。
- GET /skills?id=词条ID&smart=1 返回分能力明细。GET /phrases、GET /forms?id= 读取短语/词形。不要把 AI 分析写回学习记录。
') ON CONFLICT(topic) DO UPDATE SET body=excluded.body;
