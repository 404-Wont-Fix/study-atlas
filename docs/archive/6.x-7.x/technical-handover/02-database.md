# 02 · 数据库与数据架构

> 状态：`[已实现]`/`[已测试]` 等按项标注。审查依据：`database/init.sql`（45 张业务表、21 个视图、35 个触发器、28 个显式索引）以及 `database/upgrade-*.sql`。测试使用 `node:sqlite` 内存库，未读取生产数据。

## 1. 版本与迁移路径

### 1.1 当前版本事实

| 项 | 值 | 说明 |
| --- | --- | --- |
| 协议版本 | `system_meta.version = 1.0` | 这是 API/AI 协议版本，不是应用包版本 |
| 应用包版本 | `6.1.0-phase3` | `package.json` |
| 数据库 schema | 无独立 schema 版本号 | 以 `init.sql` 实际对象和迁移文件为准 |
| 迁移记录 | `smart_migrations(id, applied)` | 表存在；当前代码/迁移没有看到统一的“已执行迁移”登记入口 |
| AI 默认关闭 | `ai_config.enabled=false` | `upgrade-6.1.sql` seed |

`system_meta` 只保存协议说明与安装时间（`database/init.sql:1`），不能用来判断数据库处于哪个 Phase。运维必须根据实际表/列和迁移执行记录判断。

### 1.2 迁移链路

新库只执行 `database/init.sql`。已有库按历史版本执行：

| 顺序 | 文件 | 目标/内容 | 可重复性 |
| --- | --- | --- | --- |
| 0 | `database/init.sql` | 新库完整 schema、view、trigger、seed；包含 Phase 1–3 | 新库专用 |
| 1 | `database/upgrade-400.sql` | 旧 200 题到 400 题的校验 trigger、AI help 更新 | 有 `IF NOT EXISTS`/drop-recreate trigger，基本可重复 |
| 2 | `database/upgrade-desk.sql` | 2.0：删除/试卷守卫、erase 流程 | trigger 重建，基本可重复 |
| 3 | `database/upgrade-ai.sql` | 2.1：`atlas_ai_access`、外部 AI help、AI 直连协议 | `CREATE IF NOT EXISTS` + upsert help |
| 4 | `database/upgrade-delete.sql` | 2.2：学科删除预览/确认 | 可重复 |
| 5 | `database/upgrade-learning.sql` | 2.3：旧 `vocabulary`、`atlas_features`、加词视图 | `IF NOT EXISTS`，基本可重复 |
| 6 | `database/upgrade-studio.sql` | 3.0：日历、考试计划、旧训练批次、时间 | `IF NOT EXISTS`，基本可重复 |
| 7 | `database/upgrade-folio.sql` | 4.0：`word_path`、`word_book`、回执 | `IF NOT EXISTS`，基本可重复 |
| 8 | `database/help-5.sql` | 旧版 AI help 文本刷新 | upsert，可重复 |
| 9 | `database/upgrade-6.0.sql` | Phase 2：能力/事件/会话/短语/词形/语境/设置 | 只新增；测试连续执行两次通过 |
| 10 | `database/help-6.sql` | Phase 2 AI help 刷新 | upsert |
| 11 | `database/upgrade-6.1.sql` | Phase 3：AI 配置/预算/服务商/成本/缓存 | `IF NOT EXISTS`；在当前 schema 上可重复 |
| 12 | `database/upgrade-6.1-preview.sql` | 只修复早期 Phase 3 预览的旧 `ai_providers` 列 | **不可重复**；标准升级不需要 |
| 回滚 | `database/rollback-6.0.sql` | 恢复旧 `word_book` 视图；保留新表 | 只回退视图，不丢能力历史 |
| 回滚 | `database/rollback-6.1.sql` | 删除 AI 表与 `learner_settings_user` | 可选；会丢 AI 配置/费用历史，先导出 |
| 回滚 | `database/rollback-studio.sql` | 恢复旧加词 trigger | 仅旧功能回滚 |

**风险**：`upgrade-6.1.sql` 使用 `CREATE TABLE IF NOT EXISTS ai_providers`；如果早期预览已经创建了旧列（`input_neurons_per_m`/`output_neurons_per_m`），当前文件不会自动加新列，必须显式执行一次 `upgrade-6.1-preview.sql`。这是“预览版兼容”，不是标准 Phase 2 升级步骤。

## 2. 全部业务表

以下 45 张表均存在于 `database/init.sql`。字段类型按 SQLite 实际声明缩写；`JSON` 表示 `TEXT` + `json_valid` 或应用层 JSON；`PK` 为主键，`FK` 为声明外键。

### 2.1 试卷、答题、权限与旧内容

| 表名 | 业务用途 | 关键字段与类型 | 主键/索引 | 关联/读写 | 权威性/风险 |
| --- | --- | --- | --- | --- | --- |
| `system_meta` | 协议版本、安装说明 | `version TEXT PK`, `guide TEXT`, `installed TEXT` | PK version | `app.js:76` 读；init seed | 协议权威；不记录 schema 版本 |
| `ai_help` | 外部 AI 的分主题 D1 查询/发布指南 | `topic TEXT PK`, `body TEXT` | PK topic | 外部 AI/D1 读取；`help-*.sql`/`upgrade-ai.sql` 写 | 静态内容；不是业务事实 |
| `subjects` | 学科档案与目标 | `s TEXT PK`, `name TEXT UNIQUE`, `rules TEXT`, `progress TEXT`, `goal INT`, `updated TEXT` | PK s；unique name | paper/vocabulary/phrases FK；`/subject`、档案页读写 | 权威；`goal` 是旧复习目标，新计划另用 settings |
| `points` | 旧知识点目录/分类 | `s TEXT PK+FK`, `k TEXT PK`, `category TEXT`, `learned INT` | PK(s,k) | papers 发布 trigger 写入；错误/知识点查询 | 旧题库权威；与新 `word_meta` 不互通 |
| `papers` | 试卷版本与 JSON 文档 | `p TEXT PK`, `v INT PK`, `s TEXT FK`, `doc JSON<=400KB`, `created` | PK(p,v)；`by_subject` | `/api/ai/publish` 写；卷库/答题/结果读 | **权威**；append-only trigger 禁止 update/delete |
| `attempts` | 一次交卷 | `id TEXT PK`, `h TEXT`, `p/v FK`, `seconds INT`, `created` | PK id；`by_paper` | `/attempt` 写；history/result 读 | **权威**；append-only；`h` 是提交摘要 |
| `responses` | 每题作答 | `id/i PK`, `q TEXT`, `chosen JSON`, `c TEXT`（unknown/guessed/unmarked）, `flag`, `earned` | PK(id,i)；unique(id,q) | 交卷批写；`grades`/result 读 | **权威**；append-only；`chosen` 无逐题耗时 |
| `reviews` | 旧 AI/人工复盘记录 | `id/revision PK`, `analysis`, `hypothesis`, `feedback`, `plan`, `confirmed JSON` | PK(id,revision) | 旧视图/删除流程读；当前路由没有写入入口 | 历史分析；`[已实现未使用]` |
| `tasks` | 旧复测任务 | `id/k PK`, `due TEXT`, `advice`, `done` | PK(id,k) | 旧 teaching/home/shelf 读；旧代码写 | 旧计划；与 Phase 2 `plan.js` 并存 |
| `corrections` | 重判版本 | `id/revision PK`, `reason`, `grades JSON` | PK(id,revision) | `apply_revision` trigger | 权威重判；append-only |
| `audit` | 旧实体审计 | `seq PK`, `entity`, `ref`, `details JSON`, `created` | PK seq | triggers 写入；几乎无读取 | 审计权威；append-only |
| `doubts` | 旧选择题犹豫对 | `id/i PK`, `pair TEXT`, `FK responses` | PK(id,i) | 交卷写；`grades.pair` 读 | 权威；与新 `word_events` 无关 |
| `owner_auth` | Owner Token 摘要与轮换 | `singleton INT PK`, `digest TEXT` | PK singleton | `app.js:71-74`；`/rotate` | 认证权威；Token 不以明文入库 |
| `atlas_ai_access` | 外部 AI 直连 Key 摘要 | `singleton INT PK`, `digest TEXT` | PK singleton | `/ai-key`、AI 鉴权 | 认证权威；只有摘要 |
| `erase_request` | 试卷删除确认票据 | `p PK`, `v`, `n`, `stamp` | PK p | `/erase` 插入；trigger 校验 | 删除安全；不是一个通用撤销日志 |
| `atlas_features` | 功能开关种子 | `id TEXT PK` | PK id | init 写入 `words`；代码未读取 | 历史残留/扩展点 |
| `vocabulary` | 旧/当前英语词条主表 | `id TEXT PK`, `s TEXT FK`, `word`, `meaning`, `example`, `level/streak/tries/errors/recalls`, `due INT`, `lastBatch` | PK id；unique(s,word)；`word_due` | `/words`、`/word`、`/practice`；`word_book` 读 | 兼容/显示权威；进度镜像到新表，存在双写 |
| `word_path` | 旧词路径/镜像状态 | `id TEXT PK+FK`, `added/met/last INT`, `rev INT`, `state JSON` | PK id | 旧 `/practice`、`/folio` 镜像；`word_book` 读 | 兼容权威；`rev` 乐观锁 |
| `lesson_notes` | 词条教学资料 | `id TEXT PK+FK`, `info JSON<=4000` | PK id | `/lesson` 写；词卡/朗读读 | 教学资料权威；无版本历史 |
| `learning_batches` | 旧/新学习批次 JSON | `batch TEXT PK`, `kind`, `events JSON`, `created` | PK batch | `/practice`、`/folio` 写；`study_events`/insights/calendar 读 | 兼容统计镜像；与 `word_events` 重叠 |
| `exam_clock` | 试卷按日有效时间 | `id TEXT PK+FK`, `days JSON` | PK id | `/attempt` 写；insights/calendar 读 | 时间权威；旧卷可能无记录 |
| `study_receipt` | 词汇批次幂等回执 | `batch TEXT PK`, `digest TEXT` | PK batch | `/folio` 写/读 | 幂等权威；只覆盖 `/folio` |
| `smart_migrations` | Phase 2 迁移标记表 | `id TEXT PK`, `applied` | PK id | 当前代码未发现统一登记逻辑 | 迁移审计缺口 |
| `learner_settings_user` | 旧多用户设置兼容 | `user_key PK`, `json JSON` | PK | 当前无读写 | `[已实现未使用]`；单用户化残留 |

### 2.2 Phase 2 词汇/能力/语境

| 表名 | 业务用途 | 关键字段与类型 | 主键/索引 | 关联/读写 | 权威性/风险 |
| --- | --- | --- | --- | --- | --- |
| `word_ability` | 单词×能力×词形的 FSRS/掌握明细 | `word_id PK+FK`, `ability PK`, `form PK`, `n/good/errors`, `solo/streak/best_streak`, `last_at/last_solo_at/last_round`, `weak/lapses`, `due INT`, `mastery`, `difficulty/stability/retrievability`, `fsrs_state/reps/scheduled_days/learning_steps/last_review`, `error_types JSON`, `bad_positions JSON`, `solo_days/last_solo_day`, `context_solos/solo_contexts JSON`, `legacy` | PK(word_id,ability,form)；`ability_due`、`ability_word`、`ability_weak` | `engine.js` 计算；`/folio` 批量写；`/study/plan`/`skills` 读 | **Phase 2 权威**；核心表；form 维度已预留但前端未充分使用 |
| `word_meta` | 单词 L0–L5、legacy、考试权重 | `word_id PK+FK`, `mastery INT`, `legacy`, `exam_weight REAL` | PK | `engine.js`/`/folio` 写；`word_book`/plan 读 | **权威聚合**；`mastery` 由 `computeMastery` 算，不等于 FSRS |
| `word_events` | 详细学习事件日志 | `seq PK`, `event_key UNIQUE`, `batch`, `session_id`, `round_id`, `entry_type`, `entry_id`, `word_id`, `ability`, `kind`, `form`, `fresh`, `day`, `at`, `ok`, `solo`, `reason`, `stage`, `question_id`, `context_id`, `input_len`, `seconds`, `duration_ms`, `gap_seconds`, `error_type`, `bad_positions`, `mastery_before/after`, `client_reason`, `source` | PK seq；unique event_key；`event_day`、`event_word_ability`、`event_round`、`event_batch` | `engine.js` 生成；`app.js:258` 插入；`/study/plan`、`/solo-audit` 读 | **事件权威**；没有 FK/删除级联；**没有 retry 列**，retry 只由 reason 间接表达 |
| `learning_sessions` | 学习会话统计 | `session_id PK`, `started_at`, `ended_at`, `plan_json`, `stats_json`, `rounds` | PK | `/folio` upsert；当前无读取 | 计划 JSON 始终 `'{}'`，主要用于审计/未来 |
| `learner_settings` | 单用户计划设置 | `singleton PK`, `json JSON` | PK | `/study/plan` GET/POST；seed | **权威设置**；Token 轮换不清除 |
| `phrases` | 短语/搭配/句型 | `id PK`, `s FK`, `text`, `normalized`, `kind`, `meaning`, `example`, `examples JSON`, `info JSON`, `course_id`, `difficulty`, `tags JSON`, `status`, `source`, `seen/met/last`, `mastery`, `rev` | PK id；unique(s,normalized)；`phrase_subject`、`phrase_course` | `/phrases` GET/POST；短语练习；`phrase_ability` | 短语权威；无删除/更新 API |
| `phrase_ability` | 短语×能力 FSRS | 与 `word_ability` 类似的 `phrase_id PK`, `ability`, `form`, 计数/FSRS/`solo_days` | PK(phrase_id,ability,form)；`phrase_ability_due` | `engine.js`/`/folio` 写；短语状态读 | 短语权威；不从组成词继承 |
| `word_forms` | 词形（规则/不规则） | `id PK`, `base_id FK`, `form`, `form_type`, `irregular`, `source`, `verified` | PK id；unique(base_id,form)；`form_base`、`form_text` | `/forms` GET/POST；`engine` 可用 `form` | 词形权威；前端尚未形成完整词形练习 |
| `word_contexts` | 可核验语境题/例句 | `id PK`, `word_id FK`, `kind`, `sentence`, `translation`, `options JSON`, `answer_key`, `explanation`, `source`, `status`, `prompt_version`, `checksum`, `last_used` | PK id；unique(word_id,checksum)；`context_word`、`context_status` | `/study/context` GET、`/study/feedback` POST；plan `context_ready` | 语境权威；候选/verified 状态；前端当前主要用 `vocabulary.example` |
| `vocabulary_occurrences` | 复用/被动/主动出现记录 | `id PK`, `entry_type/id`, `form`, `course_id`, `context_type/id`, `sentence_checksum`, `passive`, `active`, `day` | PK id；`occurrence_entry`、`occurrence_day` | **当前代码没有读写引用** | `[已实现未使用]`；为 Phase 4/5 预留但无写入 |

### 2.3 日历、旧学习与 AI

| 表名 | 业务用途 | 关键字段与类型 | 主键/索引 | 关联/读写 | 权威性/风险 |
| --- | --- | --- | --- | --- | --- |
| `day_marks` | 打卡/补签/休息 | `day TEXT PK`, `kind`（manual/makeup/off） | PK | `/mark` 写；`/calendar` 读 | 日历权威 |
| `exam_plans` | 考试计划 | `id PK`, `title`, `day`, `created` | PK | `/plan` 写；`/calendar` 读 | 计划权威 |
| `exam_pin` | 唯一主考试 | `slot PK CHECK=1`, `id FK` | PK slot | `/plan`；`/calendar` | 权威；slot=1 |
| `ai_config` | 应用级 AI 开关/模型/Neurons/并发/缓存 | `singleton PK`, `json JSON` | PK | `/ai-service/config`；`service.js` | **AI 权威配置**；`defaultProviderId` 也在 JSON |
| `ai_budget` | Workers 应用 Neurons 日预算 | `scope PK`, `user_key PK`, `period PK`, `reserved/spent/calls/in_flight`, `limit_neurons`, `concurrency`, `call_limit` | PK(scope,user_key,period)；`ai_budget_period` | `service.js` 原子预留/结算 | **Workers 预算权威**；无历史清理 |
| `ai_requests` | AI 请求幂等/结果/错误 | `request_key PK`, `user_key`, `task`, `status`, `result_json`, `error`, `reserved`, `spent`, `model`, `expires` | PK；`ai_requests_pending`、`ai_requests_user` | `runAITask` | 幂等权威；pending 无超时回收任务 |
| `ai_providers` | 第三方/Workers 服务商 | `id PK`, `name`, `kind`, `base_url`, `model`, `api_key_cipher`, `params JSON`, `currency`, `input/output/cached_price`, `daily_cost_limit`, `free_confirmed`, `enabled` | PK；`ai_providers_enabled` | `providers.js` CRUD；`ai-service/*` | **服务商权威**；API Key 加密；价格/币种可改 |
| `ai_cost_budget` | 第三方每服务商日费用预算 | `provider_id PK+FK`, `period PK`, `currency`, `reserved_cost/spent_cost`, `calls/in_flight`, `limit_cost` | PK(provider_id,period)；`ai_cost_budget_period` | `reserveCost`/`settleCost` | **第三方预算权威**；currency 不随修改刷新 |
| `ai_cost_usage` | 第三方每次 Token/费用历史 | `seq PK`, `request_key`, `provider_id`, `task`, `currency`, `period`, `input/output/cached_tokens`, `prices`, `cost`, `status` | PK seq；`ai_cost_usage_period` | `runAITask` 写；`getCostUsage` 读 | **费用历史权威**；按行保存币种/单价；聚合有币种混算缺陷 |
| `ai_cache` | 持久结果缓存 | `cache_key PK`, `task`, `model`, `prompt_version`, `result_json`, `expires`, `hits` | PK；`ai_cache_expiry` | `runAITask`；过期清理仅在成功路径 | 缓存非权威；可能残留过期行 |
| `ai_usage` | Workers 每次 Token/Neurons 历史 | `seq PK`, `request_key`, `user_key`, `task`, `model`, `period`, `input/output_tokens`, `neurons`, `status` | PK；`ai_usage_period` | `runAITask` 写；状态/审计读 | Workers 用量权威；与 `ai_cost_usage` 分表 |

## 3. 视图、触发器与索引

### 3.1 视图（21 个）

`active_days`、`add_words`、`attendance`、`evidence`、`grades`、`history`、`publish`、`regrade`、`skill_totals`、`studio_words`、`study_events`、`subject_delete_preview`、`v_ai_attempt_details`、`v_ai_context`、`v_ai_errors`、`v_ai_mastery`、`v_ai_paper_summary`、`v_ai_statistics`、`v_ai_subjects`、`v_ai_words`、`word_book`。

- `word_book` 把 `vocabulary`、`lesson_notes`、`word_path`、`word_meta` 合成前端口径；`seen = tries>0 OR met IS NOT NULL`，`mastery` 来自 `word_meta`。
- `study_events` 从 `learning_batches.events` JSON 展开；不是 `word_events` 的视图。
- `v_ai_mastery`/`evidence` 是老试卷知识点口径，不是 Phase 2 九能力口径。
- `v_ai_words_smart`/`v_ability_due` 是 Phase 2 AI/查询视图。

### 3.2 触发器（35 个）

- **只追加保护**：`lock_papers_*`、`lock_attempts_*`、`lock_responses_*`、`lock_reviews_*`、`lock_corrections_*`、`lock_audit_*`；删除需 `erase_request` 守卫。
- **内容校验**：`validate_paper_400`、`extra_check`、`publish_batch`、`apply_revision`、`delete_subject_checked`。
- **词汇联动**：`path_add`、`path_reset`、`before_practice`、`forget_word_stats`、`follow_word_stats`、`follow_word_reset`、`ingest_words`、`guard_folio`。
- **旧审计**：`track_subject`、`track_paper`、`audit_point`、`audit_task`。
- `erase_one` 删除某试卷的所有版本/提交/作答/复盘/任务/重判；`subject_delete_checked` 是学科删除的 guard。

### 3.3 索引

显式索引 28 个，关键性能索引：

- `word_ability(ability,due)`、`word_ability(word_id,ability)`、`word_ability(weak,due)`：新计划按能力到期扫描。
- `word_events(day)`、`(word_id,ability,at)`、`(round_id)`、`(batch)`：事件审计；**没有 event_type/session 索引**。
- `phrase_ability(ability,due)`；`word_due(s,due)` 是旧 `vocabulary`。
- `by_paper`、`by_subject`、`clock_by_date` 等旧卷查询。
- `ai_*_period`、`ai_requests_pending`、`ai_cache_expiry`。

## 4. Mermaid ER（核心学习链，非全表）

```mermaid
erDiagram
  subjects ||--o{ vocabulary : contains
  subjects ||--o{ phrases : contains
  vocabulary ||--|| word_path : mirrors
  vocabulary ||--o{ lesson_notes : has
  vocabulary ||--o{ word_ability : ability_state
  vocabulary ||--|| word_meta : aggregate
  vocabulary ||--o{ word_events : emits
  vocabulary ||--o{ word_forms : forms
  vocabulary ||--o{ word_contexts : contexts
  vocabulary ||--o{ vocabulary_occurrences : occurrence
  phrases ||--o{ phrase_ability : ability_state
  word_events }o--o{ learning_sessions : session_id
  learning_batches ||--o{ word_events : mirrors_batch
  papers ||--o{ attempts : versions
  attempts ||--o{ responses : answers
  attempts ||--o{ exam_clock : timing
  attempts ||--o{ reviews : reviews
  attempts ||--o{ tasks : tasks
  papers ||--o{ corrections : revisions
  ai_providers ||--o{ ai_cost_budget : budget
  ai_providers ||--o{ ai_cost_usage : usage
  ai_config ||--o{ ai_budget : app_budget
```

注：`learning_batches` 与 `word_events` 没有物理 FK，只是同一批次的逻辑镜像；图中 `mirrors_batch` 是逻辑关系，不是数据库外键。

## 5. 数据删除、级联与历史保留

### 5.1 试卷/旧题库

- `papers`、`attempts`、`responses`、`reviews`、`corrections`、`audit` 有 append-only trigger；直接 UPDATE/DELETE 会被 `RAISE(ABORT)`。
- `/erase` 通过 `erase_request` 写入 `p/v/n/stamp`，`erase_one` trigger 校验版本、最新版本和提交数后删除整套试卷；`subject-delete` 使用快照确认。
- 旧试卷、提交、答案属于**不可变历史**；删除是显式、可审计的例外操作。

### 5.2 词汇/短语

- `vocabulary` 删除时：`word_path`、`word_ability`、`word_meta`、`lesson_notes`、`word_forms`、`word_contexts` 通过 `ON DELETE CASCADE` 删除；`word_events`、`learning_batches` 不删，保留历史。
- `phrases` 删除/级联：`phrase_ability` 声明 `ON DELETE CASCADE`；但目前没有短语删除 API。
- `forget_word_stats` 会从 `learning_batches.events` JSON 移除被删除词的 key，并可能改变历史统计口径；`word_events` 仍保留旧事件。**这是统计与事件日志不一致的一个来源**。
- 改拼写（`vocabulary.word` 变化）会重置 `vocabulary` 进度、删除 `lesson_notes`，并清理 `learning_batches` 中的词 id；这是有意重置，但历史 `word_events` 仍可指向旧 id（无 FK）。删除/改拼写前应导出审计。

### 5.3 AI

- `ai_providers` 删除：`ai_cost_budget` 声明 `ON DELETE CASCADE`；`ai_cost_usage` 没有 FK，**历史费用行保留**。
- `ai_config`、`ai_budget`、`ai_requests`、`ai_cache`、`ai_usage`、`ai_cost_usage` 没有自动保留期限清理（缓存只在成功任务后清理过期项）。
- `rollback-6.1.sql` 会删除 AI 表（含费用历史），执行前必须导出。

## 6. 重复请求、并发与事务一致性

### 6.1 `/folio`（新词汇）

1. `app.js:168` 校验 `batch`/`round` UUID、事件 1–250、字段白名单。
2. `study_receipt(batch)` 存在：digest 相同 → 直接 `done4()` 返回；digest 不同 → 409。
3. 读取词条和 `word_ability`，校验每个词的 `rev`/`tries` 乐观锁；旧设备冲突 409。
4. `processLearningBatch` 计算完整结果。
5. 一个 `db.batch(ops)` 原子写：回执、`vocabulary` 进度、`word_ability`、`word_events`、`word_meta`、`learning_batches`、`word_path`、`phrases`、`learning_sessions`。
6. 如果 batch 抛错：若 receipt digest 不一致，返回 409“同步未完成”；没有部分提交。

**结论**：同一个 batch 重复提交不会重复更新 FSRS；**不同 batch 携带同一事件可以重复更新**，因为事件幂等键是 `batch:index`，不是内容哈希。客户端必须以“一轮/一次作答”生成新 batch，不能重放旧事件。

### 6.2 旧 `/practice`

- `learning_batches` batch 存在时：相同 `kind/events` 直接返回 `{ok:true}`；不同内容 409。
- `before_practice` 要求 `vocabulary.lastBatch` 与新 batch 匹配，防止 stale round。
- 它只写旧 `spelling` 能力兼容镜像，不执行 Phase 2 九能力完整逻辑（见 03/08）。

### 6.3 AI

- `ai_requests` 以 `request_key` 去重；pending 直接降级，success 且未过期返回缓存结果。
- Workers `ai_budget` 使用条件 UPDATE：`reserved+spent+amount<=limit AND in_flight+1<=concurrency AND calls+1<=call_limit`；D1 单库串行写入，条件更新原子。
- 第三方 `ai_cost_budget` 同构，按 `provider_id/period` 隔离。
- **缺口**：预留后进程崩溃/isolate 终止，`reserved/in_flight` 可能一直不释放；没有定时回收/过期校对。`ai_requests.pending` 也没有超时回收。

## 7. 时间、时区、自然日

| 场景 | 实现 |
| --- | --- |
| 上海学习日 | `dayAt(at)=new Date((at+28800)*1000).toISOString().slice(0,10)`；`cnDay()`；`backend/app.js:840-841` |
| 前端学习日 | `studyDay(ms)=new Date(ms+28800000).toISOString().slice(0,10)`；`web/js/pages/calendar.js:2` |
| 事件日 | 服务端 `app.js:226-229` 用 `dayAt(at)` 覆盖客户端 `day`，避免客户端时区 |
| 旧卷历史 | `date(created,'+8 hours')`；`insights/calendar` 查询 |
| AI 预算 | `utcDay(now)`，00:00 UTC 重置；与上海学习日不同 |
| D1 默认时间 | `CURRENT_TIMESTAMP` 是 UTC 字符串；前端 `date()` 把空格替换为 T 并补 Z 后本地化 |
| 跨日 | 前端 `civilToday` 每秒检查，只在主页/日历刷新；**正在进行的词汇回合不会自动关闭**；每个事件按 `at` 的上海日期入账 |
| 客户端时间 | 客户端传 `at`，服务端 `Math.max(1, Math.min(now, at))` 限制未来；可回填过去（单用户客户端信任边界） |

## 8. 扩展性、事件结构与未来题型

`word_events` 已经比旧 `learning_batches` 更适合扩展：逐事件、带 `ability/form/stage/context/question/gap/error/mastery_before/after`。但要支持 Phase 4 分析/Phase 5 游戏化，还缺：

- 事件 schema 版本（如 `schema_version`）、游戏类型/资源 id、确定性 seed、题目 hash、服务端判分结果、帮助级别、客户端版本。
- `retry` 独立列（当前 engine 生成 `retry`，但 `EVENT_COLUMNS` 没有它，落库丢失；只能从 reason 看）。
- `entry_type`/`session_id`/`source` 的索引；`game/quiz` 事件类型白名单。
- `word_events` 与 `learning_batches` 只保留一份权威事件，或明确“word_events 权威、batches 兼容”并停止在新统计中使用 batches。

当前结构**能支持**大量新题型的前提：新增 ability 或复用现有 ability、扩展 `kind/stage`、扩展 `word_events` 字段和 validator；但**不能直接支持**“同一题多次重放/资源版本/唯一答案验证”而未加事件字段和题目资源表。

## 9. 性能与扩展风险

| 风险 | 位置/原因 | 级别 |
| --- | --- | --- |
| `word_book` 多表 join + 旧/新 due 双口径 | `word_book` view；folio/plan/home 频繁查询 | P2 |
| `word_ability` 全表 due 扫描 | `/study/plan` `WHERE due<=?` LIMIT 2000；索引是 `(ability,due)`，按能力分组有效但跨 9 能力会多次扫描 | P2 |
| `learning_batches` JSON 展开 | `study_events`/insights/calendar/hour/error 查询 `json_each`，数据量增长后 CPU/扫描上升 | P1（Phase 4 前） |
| 双写事件存储膨胀 | 每个 `/folio` 事件同时进 `word_events` + `learning_batches.events` | P1（统计一致性/存储） |
| `word_events` 无 FK/无批次删除 | 删词保留事件，统计/审计可追溯但垃圾增长 | P2 |
| AI 费用无保留策略 | `ai_cost_usage` 每次调用一行，长期无分区/归档 | P2 |
| no-schema-version | 迁移状态靠人工 | P2 |
| `vocabulary_occurrences` 空表索引 | 预留但无写入，查询/维护成本 | P3 |

更完整的缺陷分级见 `08-technical-debt.md`。
