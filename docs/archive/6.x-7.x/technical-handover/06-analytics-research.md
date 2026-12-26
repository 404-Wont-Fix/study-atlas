# 06 · 第四阶段 Analytics Engine 技术调研

> 状态：`[未实现]`（本轮没有编码、没有创建 Binding、没有查询真实 AE）、`[建议]` 为调研建议。涉及 Cloudflare 价格/限制的内容在 **2026-12-25** 从官方文档核实；价格为动态信息，部署前应再次核对。

## 1. 原始第四阶段需求与“14 项分析”

### 1.1 当前仓库能确认的原始要求

`IMPLEMENTATION_PLAN.md:145-163` 的 AE 需求：

| 编号 | 原始要求 |
| --- | --- |
| AE01 | `ANALYTICS` Binding + 数据集 |
| AE02 | `writeDataPoint` |
| AE03 | SQL API Token 仅 Secret |
| AE04 | D1 权威 |
| AE05 | 采样与 3 个月保留 |
| AE06 | 全部学习/AI/考试事件 |
| AE07 | 字段映射/版本/文档 |
| AE08 | 不采集敏感/高频数据 |
| AE09 | 主写入后发送、失败不影响 |
| AE10 | **14 项分析** |
| AE11 | 样本不足“数据积累中” |
| AE12 | 统计缓存 15–60 分钟 |
| AE13 | 写入/查询阈值、独立关闭 |
| AE14 | 正式/QA 隔离 |
| AE15 | 长期汇总落 D1 |

此外 `PROGRESS.md:138` 只写了“Analytics Engine、14 项分析”，没有逐项展开。

### 1.2 原始“14 项”逐项定义：当前无法找到

我检索了当前文件和全部 Git 提交中的 `14 项分析`/`14 维`/`保持率`/分析相关文本，**没有找到 14 项的名称、SQL 口径或优先级清单**。因此：

- 不能声称下面某一组就是“原始 14 项”；
- 不能把早期设计稿中不存在的分析补写成“已约定”；
- 需要产品负责人补充原始定义，或在第四阶段启动前确认一份新清单。

### 1.3 建议重建的 14 项（明确不是原始需求）

以下是基于当前 D1 字段和现有统计页可落地的候选，供负责人选择/改名，不代表原始约定：

| 建议编号 | 分析 | 依赖 |
| --- | --- | --- |
| A01 | 学习时长/活跃日/时段热力 | `word_events.at/seconds`、`exam_clock.days`、`learning_batches` |
| A02 | 新词/复习/到期/积压/延期 | `word_ability.due`、`word_events.fresh`、plan |
| A03 | 九能力正确率/独立率/提示率/猜测率 | `word_events.ability/reason/solo` |
| A04 | L0–L5 分布与跨周期迁移 | `word_meta.mastery` + 历史快照 |
| A05 | 复习间隔 vs 保持率/遗忘曲线 | `word_ability.stability/difficulty/last_review` + events |
| A06 | 薄弱词/错误类型/错位/易混 | `word_events.error_type/bad_positions`、`word_ability.error_types` |
| A07 | 语境覆盖/不同语境独立数 | `word_contexts`、`word_events.context_id`、`solo_contexts` |
| A08 | 短语/词形表现 | `phrases/phrase_ability/word_forms` |
| A09 | 计划完成率/超预算/核心 vs 辅助 | `/study/plan` 响应、`learning_sessions` |
| A10 | 试卷成绩/题型/用时趋势 | `papers/attempts/responses/exam_clock` |
| A11 | 学习节奏/疲劳/正确率连续下降 | events 序列 |
| A12 | AI 调用量/Token/费用/降级率 | `ai_usage`、`ai_cost_usage`、`ai_requests`（单独数据域） |
| A13 | 7/28/90 天环比与目标达成 | 汇总表/查询 |
| A14 | 事件级异常/重复/数据质量 | `word_events` 与 `learning_batches` 对账 |

## 2. 当前已记录的学习行为数据

### 2.1 详细事件：`word_events`

每个 `/folio` 事件包含：

- 主体：`entry_type/entry_id/word_id`、`ability/form`、`kind/stage`、`session_id/round_id/batch`；
- 时间：`day`（上海日）、`at`（epoch）、`seconds`、`duration_ms`、`gap_seconds`；
- 结果：`ok/solo/reason`、`input_len`、`error_type/bad_positions`；
- 教学：`mastery_before/after`、`context_id/question_id`、`client_reason`、`source`；
- 首次：`fresh`。

这是 Phase 4 最可靠的事件源。

### 2.2 兼容/镜像：`learning_batches`

`/folio` 同时写 `learning_batches(kind, events JSON)`，每条事件只保留：

```text
key, day, seconds, fresh, ok, solo, reason, clientReason, retry,
receipt, hour, reasonLabel, error
```

它被 `study_events` 视图、`/insights`、`/calendar`、`/home` 的旧统计使用；**没有** `duration_ms/input_len/bad_positions/mastery_before/after/context_id/question_id/session_id`。`word_events` 则没有 `retry` 列。两者是互补但不完全等价的日志。

### 2.3 聚合状态

- `word_ability`：能力级 FSRS/streak/weak/lapses/error_types/solo_contexts。
- `word_meta`：L0–L5、legacy、exam_weight。
- `phrases/phrase_ability`、`word_forms`、`word_contexts`。
- 旧试卷：`papers/attempts/responses/corrections/doubts/exam_clock`。
- AI：`ai_usage`（Workers Neurons）与 `ai_cost_usage`（第三方费用）。
- 日历：`day_marks/exam_plans/exam_pin`。

### 2.4 哪些行为没有可追溯记录

| 行为 | 现状 |
| --- | --- |
| 打开/浏览词库、听发音、查资料 | 只有部分 `training`/工具事件；普通浏览/朗读/查词典无独立事件 |
| 使用词汇题内工具并提示 | 有 `help=true` 写进该题事件；工具会话本身无独立事件 |
| 词条编辑/删除/改拼写 | `vocabulary` 无业务审计；`word_path` 重置、`learning_batches` 清理，历史 `word_events` 保留旧 id |
| 教学资料编辑 | `lesson_notes` 原地 upsert，无版本/操作者/时间历史 |
| 短语创建/状态变化 | 只有创建/使用；没有短语更新/删除 API，也无审计 |
| 语境反馈 | `/study/feedback` 把 verified 改 candidate，但没有 feedback 事件表 |
| AI 配置/服务商/价格变更 | `ai_providers` 有 updated，但没有变更审计/操作者 |
| AI 结果人工编辑/重生成 | 没有结果版本/编辑功能 |
| 页面浏览、计划预览、路线保存 | 本地 localStorage/无服务端事件 |
| 每道试卷题的独立耗时 | 只有整卷 `seconds` 和按日 `exam_clock.days`，没有题级 seconds（`responses` 无耗时） |
| 学习会话计划 | `learning_sessions.plan_json` 始终 `'{}'` |

## 3. 当前统计页的真实能力

### 3.1 `/insights`

`backend/app.js:386-409` 用 14 条查询（batch）返回：

- `exams`：按日/学科的旧试卷数、题数、good/guessed/unknowns；
- `types`：旧试卷题型正确/独立/猜测/不会；
- `clock`/`tools`：旧卷按日时长、Phase 2 训练时长/次数；
- `points`：旧知识点 `v_ai_mastery`；
- `hard`：`vocabulary.errors` 前 8；
- `words`：总词数/fresh/due/soon/later/passed/mastery4；
- `marks`：打卡；
- `papers/done`：累计试卷数/已交卷数；
- `solo`：旧题独立正确按日（用于上期比较）；
- `hours/errors4`：词汇活动 6 小时时段、错误类型；
- `change4`：知识点本期/累计变化。

注意：`words.passed` 是任一能力 `streak>=2`，不是 L4；`words.mastery4` 才是 `word_meta.mastery>=4`。`hard` 用旧 `vocabulary.errors`，不是新 `word_ability`。

### 3.2 前端计算（非持久）

`web/js/pages/insights.js` 的 `atlas4()` 在浏览器中计算：

- `duration=clock+tools`、时间范围筛选、活跃日、本期/前期；
- 每日 `days` 序列、正确率、柱高、签到标记；
- 时间账本：今天/本周/本月/累计、按学科时长和百分比；
- 题型/学科正确率、词汇已接触/掌握/待复习、能力正确/独立/考察；
- 知识点风险/达标/环比变化（百分点）；
- `streaks` 日历连续天数。

这些是**展示层重算**，没有写入 `analytics` 表；刷新/跨设备可重算，但阈值/口径由前端决定。

### 3.3 `/calendar`

后端返回按月 `marks/plans/papers/clock/tools` 聚合；前端 `calendar.js` 计算月网格、连续天数、每日总题数/时长、未来/今日状态。日页把旧卷和词汇工具数据合并展示。

### 3.4 `/study/plan`

后端 `buildDailyPlan` 返回 `counts/due/budget/new/items/deferred`；计划页只展示，不在前端重算预算，但自定路线会另编译题目，可能不遵守 `plan` 预算。

## 4. 准确性风险

| 风险 | 事实 | 影响 | 建议 |
| --- | --- | --- | --- |
| 双日志口径 | `word_events` vs `learning_batches`；`/insights` 用 batches，`/study/plan` todayNew 用 word_events | 今日新词/复习数可能不一致；字段缺失 | Phase 4 前确定唯一事件源；D1 对账 |
| 旧/新能力统计混用 | `hard` 用 `vocabulary.errors`；`points` 用旧 `v_ai_mastery`；`skills4` 用新 state | 同一页面“薄弱/掌握”口径不同 | 标记来源或统一 |
| `history.good` 含猜对 | 旧 `history` 以 `earned>0` 计 good | 正确率偏高 | 统计时单列 `c='guessed'`，不要混为正常 |
| 独立率定义 | 前端 `solo` 有的来自旧试卷 `c='unmarked'`，有的来自 word_events reason | 新旧不可直接相加 | 分开域/标签 |
| 计时 | `meter` 只计可见且间隔合理；旧卷无 `exam_clock` 时没有有效时长；页面 10/11 计学习秒 | 时长偏低/不同页面不可比 | 事件 `duration_ms` + 设备端可信度标注 |
| 删除/改拼写 | `forget_word_stats` 清理 batches JSON，`word_events` 保留 | 历史统计随删除改变；事件仍可追溯 | 以 append-only `word_events` 为准，聚合可重算 |
| 迁移 | 旧普通 good 不升 solo；legacy 弱证据只到 L2 | 新旧同一指标不同基期 | 报表标 `legacy`/`migrated` |
| 同一事件重放 | 新 batch 可重放旧内容 | 统计/FSRS 可重复 | 内容级 event_id/服务端去重 |
| 前端重算 | `atlas4` 的阈值/时段在 JS；不同版本结果不同 | 跨版本不可复现 | 服务端固定口径/缓存 |
| AI 费用币种 | 不同币种被直接求和 | 费用统计错误 | 按币种分组/禁止改币种 |

## 5. Analytics Engine 应承担的职责

`ARCHITECTURE.md` 已定原则：**AE 只做统计，D1 权威**。

AE 适合：

- 高频、只追加、可采样的事件（答题、页面/工具、AI 调用）；
- 可承受近似的趋势/时段/分位/相关分析；
- 3 个月内的大维度聚合，减少 D1 扫描；
- 未来多用户/高 cardinality 的事件分析（当前单用户用不到规模优势）。

AE 不应承担：

- 学习事实、FSRS 状态、掌握、交卷/作答、权限、AI 预算/账单；
- 需要精确个体回放/删除/审计的权威记录；
- 作为 D1 不可用时的替代写入；
- 无版本、无去重的“任意 JSON”。

## 6. 哪些数据必须继续保留在 D1

必须 D1 权威：

1. `word_ability/word_meta/word_path/vocabulary` 当前状态；
2. `word_events` 详细事件（至少保留完整审计/去重）；
3. `learning_sessions`、`learner_settings`；
4. `papers/attempts/responses/reviews/corrections/tasks` 旧试卷与提交；
5. `phrases/phrase_ability/word_forms/word_contexts`；
6. `day_marks/exam_plans/exam_pin/exam_clock`；
7. `owner_auth/atlas_ai_access/ai_config/ai_budget/ai_requests/ai_providers/ai_cost_budget/ai_cost_usage/ai_usage/ai_cache`；
8. 长期日报/月报汇总（AE15）。

AE 可以是**派生副本**：从 D1 事件投影，查询失败/采样不影响 D1。

## 7. AE 与 D1 的一致性

建议顺序：

```mermaid
sequenceDiagram
  participant W as Worker
  participant D as D1
  participant A as Analytics Engine
  W->>D: 事务写入权威事件/状态
  D-->>W: 提交成功/回执
  W-->>A: writeDataPoint(event_id,...)
  Note over W,A: AE 失败只记日志，不回滚 D1
  W-->>C: 返回学习结果
```

- 先 D1 再 AE；AE 调用不 await（或 await 但 try/catch），不能影响学习响应。
- 事件 id 必须稳定（不能每次重试生成新 id）；D1 `event_key`/回执作为幂等依据。
- AE 没有唯一约束，重复写入可能重复计数；应在 D1 侧只发一次，并在汇总查询用 `count(distinct event_id)` 或接受可解释的近似。
- 每日/每小时用 D1 聚合对账 AE 总量（事件数、独立数、时长）。
- AE 只有 3 个月；D1 必须保留长期/可重建的聚合或原始事件（按成本选择）。
- 回填：从 D1 事件重新发 AE；不要从 AE 回写 D1。

## 8. 分析服务异常不影响正常学习

- `ANALYTICS_ENABLED=false`/无 Binding：所有分析 API 返回 `data accumulating`/空，不阻止 `/folio`。
- `writeDataPoint` 包在 `try/catch`，超时/异常只写本地日志；不改变事务。
- 查询 API 超时/429/采样不足：返回缓存汇总或“数据积累中”，不抛到学习路由。
- 统计缓存 15–60 分钟（AE12）；缓存键含天数/学科/版本。
- 读写预算独立；超阈值关闭 AE，不影响 D1。

## 9. 统一、可扩展、带版本的事件规范

建议 schema（Phase 4 设计，不是现有表）：

```json
{
  "schema_version": 1,
  "event_id": "uuid-or-hash",
  "occurred_at": 1795600000,
  "study_day": "2026-12-25",
  "event_type": "word_attempt",
  "source": "folio",
  "entry_type": "word",
  "entry_id": "...",
  "word_id": "...",
  "ability": "meaning_en_zh",
  "form": "",
  "session_id": "...",
  "round_id": "...",
  "batch": "...",
  "stage": "英选中",
  "ok": true,
  "solo": true,
  "reason": "independent_correct",
  "help": false,
  "guess": false,
  "retry": false,
  "duration_ms": 3200,
  "input_len": 7,
  "error_type": "",
  "context_id": "",
  "question_id": "",
  "mastery_before": 2,
  "mastery_after": 2,
  "client_version": "6.1.0-phase3",
  "server_version": "6.1.0-phase3"
}
```

- `schema_version` 与 validator 绑定；新增字段只追加，不改语义。
- `event_id` 是 D1 `event_key` 或稳定 hash；建议 `schema_version` 不参与 id，避免升级重复。
- 事件名/ability/form 用枚举/代码，不用自由文本；`reason` 用现有 reason 枚举。
- 游戏化增加 `game_type/seed/resource_id/answer_hash/assist_level`；考试增加 `paper_id/attempt_id/question_id`。
- 文档要为每个字段给类型、来源、是否可空、聚合口径；变更走 migration + 双读期。

## 10. 重复事件与重复统计

- D1：`word_events.event_key UNIQUE`，`study_receipt` batch digest；同一 batch 重复不写 FSRS。
- 新 batch 重放旧事件：需要增加内容级 `event_id`（不是 batch:index）或服务端拒绝同 `round_id` 重放。
- AE：没有唯一约束；建议：
  1. 只在 D1 提交成功且 `receipt` 新建时发送；
  2. `event_id` 作为 blob，查询时 `COUNT(DISTINCT event_id)`（采样下仍需 `_sample_interval` 权重，distinct 近似）；
  3. 日汇总 D1 对账，重复率超阈值告警。
- 统计缓存/预聚合：同一时间窗重复查询返回同一结果；缓存键加 `schema_version`。

## 11. 采样、保留期与历史分析

- AE 采样是**加权自适应**：`_sample_interval` 是每个存储行代表的原始行数；查询必须 `SUM(_sample_interval)`、`SUM(double*_sample_interval)`、`SUM(double*_sample_interval)/SUM(_sample_interval)`，不能直接 count/sum/avg。
- index 选择应匹配查询：单用户当前可以让 index 是 `owner` 或 `study_day`；但把所有事件塞进一个 index 可能被采样。建议按 `owner:event_type` 或 `study_day`，并用 D1 精确对账。
- 保留 3 个月；长期分析：
  - D1 保留原始事件或每日/每周汇总；
  - AE 只覆盖近 3 个月；
  - 跨年/迁移用 D1 汇总，不依赖 AE 历史。
- 长窗口查询会被 ABR 降采样；UI 显示“估算/样本”而不是绝对精确。

## 12. 当前 Cloudflare 架构接入限制

已核实官方（2026-12-25）：

| 项 | 官方事实 |
| --- | --- |
| Binding | `analytics_engine_datasets` / `[[analytics_engine_datasets]]`，`binding` + `dataset`；dataset 首次写入自动创建 |
| 写入 | `env.BINDING.writeDataPoint({blobs,doubles,indexes})`；`indexes` 只允许一个 |
| 单点容量 | ≤20 blobs、≤20 doubles、1 index；所有 blob 合计 ≤16 KB；index ≤96 bytes |
| 单次 Worker 调用 | ≤250 data points；`writeDataPoint` 可立即返回、后台写 |
| 保留 | 3 个月 |
| SQL API | `POST https://api.cloudflare.com/client/v4/accounts/<account_id>/analytics_engine/sql`；Bearer API Token（Account Analytics Read）；也可用 Workers Analytics SQL Binding |
| 采样 | 写入/读取自适应；查询必须考虑 `_sample_interval` |
| 价格 | Workers Free：100,000 data points/day 写入、10,000 read queries/day；Workers Paid：10M 写入/月、1M 查询/月，超出按量（当前官方页面说明“暂未开始计费”，上线时间以官方为准） |
| 查询返回 | SQL 结果含 meta/data；大结果/长查询受平台时间/结果限制；大窗口靠 ABR |

来源：

- https://developers.cloudflare.com/analytics/analytics-engine/pricing/ （核实 2026-12-25；页面 `dateModified` 2026-04-23）
- https://developers.cloudflare.com/analytics/analytics-engine/limits/ （同上）
- https://developers.cloudflare.com/analytics/analytics-engine/get-started/ （同上）
- https://developers.cloudflare.com/analytics/analytics-engine/sql-api/ （同上）
- https://developers.cloudflare.com/analytics/analytics-engine/sampling/ （同上）
- https://developers.cloudflare.com/analytics/analytics-engine/worker-querying/ （同上）
- D1：https://developers.cloudflare.com/d1/platform/pricing/ 、https://developers.cloudflare.com/d1/platform/limits/ （同上）
- Pages：https://developers.cloudflare.com/pages/platform/limits/ （同上）
- Workers AI：https://developers.cloudflare.com/workers-ai/platform/pricing/ 、https://developers.cloudflare.com/workers-ai/platform/limits/ （同上）

## 13. 需要用户手动完成的配置

1. 在 Cloudflare 账户确认 Analytics Engine 可用（当前 Free/Paid 配额以官方为准）。
2. 在 Pages/Worker 配置 dataset Binding：
   ```toml
   [[analytics_engine_datasets]]
   binding = "ANALYTICS"
   dataset = "study_atlas_events"
   ```
3. 若要 Worker 内 SQL 查询：设置 `ACCOUNT_ID`（非秘密）和 `ANALYTICS_API_TOKEN`（Secret，Account Analytics Read）；或使用 Analytics SQL binding（若当前账户/框架支持）。
4. 配置 QA 与正式 dataset 不同；不要把同一 dataset 给 preview/prod。
5. 设置 `ANALYTICS_ENABLED=false/true`、采样/阈值/缓存 TTL；默认关闭。
6. 运行 D1 迁移/事件规范迁移；准备 3 个月保留和 D1 汇总策略。
7. 配置 429/超时/预算告警；验证 `writeDataPoint` 失败不影响学习。
8. 为查询接口设 Owner/AI 权限和速率限制，不把 SQL Token 发到浏览器。

本轮未执行上述任何一项。

## 14. 资源、费用与维护成本估算

### 14.1 写入

单用户学习：

- 一次词题约 1 个事件；每天 100–500 词题 + 旧卷/训练；约 0.01–0.1 万 data points/day（极低）。
- 若未来 1,000 用户，每用户 300 事件/day，则 30 万/day ≈ 900 万/月，接近 Workers Paid 10M 写入包含量；需要采样/只写关键事件。

### 14.2 查询

- 统计页 7/28/90 天，4 个章节，可能每次 5–20 个查询；单用户远低于 1M/月。
- 若每次页面刷新都查 AE 且不做缓存，会浪费配额；AE12 要求 15–60 分钟缓存。
- 建议 D1 预聚合 + AE 明细，不在每次页面渲染查 AE。

### 14.3 费用

- 当前官方页面说明 Analytics Engine **暂不收费**，但给出了未来价格（Free 100k/day；Paid 10M 写入/1M 查询，超出 $0.25/百万点、$1/百万查询）。这意味着“现在 $0”不能作为长期成本假设。
- D1：当前数据量远低于 Free 5 GB/5M reads/day/100k writes/day；但每次 `learning_batches` JSON 展开、多次 batch 查询会增加 rows read。Phase 4 若高频查询 AE，D1 读取应减少而不是增加。
- Workers：请求/CPU 计入 Workers 计划；AE 查询 API 额外 subrequest；需要限制。
- 维护：dataset/binding、token 轮换、schema version、采样权重、对账任务、QA/prod 隔离、3 个月归档；不是零维护功能。

## 15. 第四阶段建议的验收顺序

1. 产品负责人补齐/确认“14 项”的逐项定义（当前缺失）。
2. 先做 D1 事件规范 v1 + 唯一事件 id + D1 对账，不接 AE。
3. 再接 AE 影子写入（D1 主，AE 只读），比较 7/28 天事件数/独立数/时长。
4. 再做 14 项查询 + 15–60 分钟缓存 + “数据积累中”。
5. 最后做 UI/管理开关；全程不把 AE 作为权威。

在定义缺失和双日志问题未解决前，直接开发 14 项查询会导致“查询结果不稳定/不可解释”，不建议先做 UI。
