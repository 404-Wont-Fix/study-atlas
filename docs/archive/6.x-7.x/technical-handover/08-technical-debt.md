# 08 · 工程质量与技术债务

> 状态：`[已实现]`/`[已测试]`/`[建议]`/`[未实现]`。本文按实际源码和本轮验证写，不把未验证的生产问题写成已确认事实。P0–P3 是维护优先级，不是产品验收分数。

## 分级定义

| 级别 | 含义 |
| --- | --- |
| P0 | 会立即造成不可恢复的数据丢失、全面不可用或安全突破；当前本地未确认 P0 |
| P1 | 会造成错误统计/错误费用/错误掌握，或阻塞 Phase 4/付费 AI 的关键契约；应在下一阶段前处理 |
| P2 | 明显维护/性能/体验/兼容风险；可排期处理 |
| P3 | 清理项/文档/死代码/轻微体验 |

---

## P0

### 未发现已在本地复现的 P0

- 本轮所有 Node 测试、5 个阶段 UI 测试通过；未发现正常路径的不可恢复数据丢失。
- **但**生产 D1/Cloudflare 未验证，不能把“本地无 P0”当作生产无 P0。
- 真实 Workers AI 的故障/配额/账单行为未验证，不能声明 P0 安全。
- 若发现生产写入错误，应先停写、导出 D1，再按迁移/回滚处理。

---

## P1

### P1-1 第三方费用跨币种混算

**位置**：`backend/ai/service.js:119-132`（`getCostUsage`）、`:134-150`（`reserveCost` 不更新 `ai_cost_budget.currency`）、`/ai-service/status` 返回。

**事实**：`ai_cost_usage` 每行按调用时 `currency` 保存是正确的；但 `getCostUsage` 只按 `provider_id/period` 求和，把 USD 0.024 + CNY 0.024 显示为 CNY 0.048。`ai_cost_budget` 的币种列在 provider 改币种后也不刷新。

**影响**：第三方付费统计、每日费用上限、剩余额度全部可能错误；用户会以为 CNY 预算被 USD 消耗。

**建议**：

1. 已产生历史的 provider 禁止改币种；或
2. `costUsage` 按 `currency` 分组返回数组，`ai_cost_budget` 加币种约束/重建；
3. 预算按币种独立（不要直接相加）。
4. 正式启用第三方付费前必须修复并加回归测试。

**是否 Phase 4 前**：**是**（如果第四阶段要显示 AI 费用；即使暂不显示，也不应在付费功能中保留错误口径）。

### P1-2 两套事件日志导致统计口径不一致

**位置**：`backend/app.js:240-263`（`learning_batches` + `word_events` 同批写入）；`app.js:386-409`（insights 用 `learning_batches`）；`app.js:148-151`（home 用 `study_events`）；`app.js:294`（plan todayNew 用 `word_events`）。

**事实**：

- `word_events` 是详细事件；
- `learning_batches.events` 是子集 JSON，统计视图 `study_events` 从它展开；
- `learning_batches` 保留 `retry/hour` 等，`word_events` 没有 `retry`；
- `word_events` 保留 `duration_ms/input_len/bad_positions/context` 等，`learning_batches` 没有。

**影响**：同一用户同一天，首页、统计页、计划页可能显示不同的“今日新词/复习”；Phase 4 若选错源，历史不可解释。

**建议**：声明 `word_events` 为唯一事件权威；把 `learning_batches` 降为旧兼容/只读；所有新统计从 `word_events` 或 D1 汇总读取；补 `word_events.retry/event_id`；建立对账查询/测试。

**是否 Phase 4 前**：**是**（Analytics 的事件契约依赖它）。

### P1-3 `word_events` 丢失 retry 独立字段

**位置**：`backend/learning/engine.js:251-273` 的 `logs` 有 `retry`；`backend/app.js:35-38` 的 `EVENT_COLUMNS` 没有 `retry`。

**影响**：Phase 4/D1 无法直接筛选“重试/订正”；只能从 `reason` 推断，且不同客户端 reason 可能不同。`learning_batches` JSON 有 `retry`，造成数据分叉。

**建议**：加 `retry INTEGER`（以及 `game_type/seed` 预留），迁移旧事件为 null；或者明确 reason 是唯一依据并在事件规范中写清。

**是否 Phase 4 前**：**是**。

### P1-4 今日新词/首页完成度口径可能不同

**位置**：`backend/app.js:294`（`word_events` distinct fresh/day）与 `app.js:148-151`（`study_events`/`learning_batches`）。

**影响**：如果 `/folio` 写入成功但旧 batches 写入失败/迁移，或反之，首页“今日新知识”和计划“今日新词”不一致；每日目标可能提前完成或继续要求新词。

**建议**：统一从 `word_events` 计算，或把 batches 降级为异步镜像；加测试覆盖迁移/删除/重放。

**是否 Phase 4 前**：**是**（与 P1-2 一起）。

### P1-5 AI pending/预留没有回收/对账

**位置**：`backend/ai/service.js:278-323`（插入 pending）、`:134-166`（reserve/settle）；没有后台任务/超时 reaper。

**影响**：Worker 在 reserve 后崩溃/isolate 终止，`ai_budget/ai_cost_budget` 的 `reserved/in_flight` 可能一直占用，直到 UTC 日结束；`ai_requests.pending` 也可能让同一 requestId 永远 `duplicate_pending`。

**建议**：加 `expires`/lease 回收（按 `updated` 超时把 pending→error、reserved→0），在请求前/状态查询时懒惰清理；加并发/失败注入测试。

**是否 Phase 4 前**：建议是（与 AI 真实启用绑定）。

### P1-6 `desiredRetention` 设置不生效

**位置**：`backend/app.js:280-292` 保存/校验 `desiredRetention`；`backend/learning/scheduler.js:8-16,26-32` 只使用固定 `ABILITY_RETENTION`。

**影响**：用户在设置中改目标保持率，不会改变 FSRS 间隔；界面承诺与行为不一致。

**建议**：要么把 `desiredRetention` 传入 `schedulerFor`（按能力/全局），要么从 UI/API 移除该字段并标明固定保留率。

**是否 Phase 4 前**：建议是（影响学习引擎解释）。

### P1-7 AI 服务没有真实业务接入/前端

**位置**：`backend/app.js:90-124`；`web/` 无 `ai-service/task` 调用；`web/js/app.js:264-285` 只有旧 AI 接入。

**影响**：第三阶段“AI 生成例句/语境/提示”对用户不可见；验收只能证明 API，不是功能完成。真实 Binding 也未验证。

**建议**：明确 Phase 3 的交付边界（API only）或补一个最小安全前端（需另行授权）；不要把 Mock 当作真实内容质量。

**是否 Phase 4 前**：不阻塞 Analytics，但应在 Phase 4 计划里明确是否先补 UI。

### P1-8 真实 Workers AI/第三方连通性未验证

**位置**：`backend/ai/providers.js`、`service.js`；`wrangler.toml.example` 仅示例。

**影响**：无法证明 Binding 权限、模型存在、真实 usage 字段、超时/错误码、第三方 `/models` 兼容性；账单/配额风险未知。

**建议**：在 QA 项目配置 `AI`、D1、`TOKEN`、`AI_ENABLED`、`AI_SECRET`，用最小 `example` 任务做一次；第三方另用测试 Key/低限额。未验证前保持 `AI_ENABLED=false`。

**是否 Phase 4 前**：不是 Analytics 前提，但 AI 付费/上线前必须。

---

## P2

### P2-1 `meaning_zh_en` 是 exam 核心但不参与 L2/L3

**位置**：`backend/learning/abilities.js:1-6`（exam core 包含 meaning_zh_en）；`backend/learning/mastery.js:14-31`（只读 meaning_en_zh 计算 L2/L3）。

**影响**：用户可能中选英很强/很弱，L2/L3 完全由英选中决定；“核心能力”定义和 mastery 不一致，统计会误读。

**建议**：明确 L2/L3 是否要求两种方向都独立；若要求，改 mastery 并迁移/重算；若不要求，文档/UI 明确“L2/L3 只由英选中”。

**是否 Phase 4 前**：建议是（影响分析口径）。

### P2-2 `CORE_ABILITIES` 与 `ABILITY_PROFILES.exam` 冲突

**位置**：`abilities.js:1-12`（spelling/recall core=true）与 `abilities.js:17-24`（exam auxiliary 包含 spelling/recall）；`plan.js` 用 profile，`engine.js` 的 legacy due 用 `CORE_ABILITIES`。

**影响**：同一能力在计划里是辅助、在旧 due 镜像里是核心；计划/统计/兼容行为解释困难。

**建议**：区分 `EXAM_CORE` 与 `LEGACY_CORE` 命名；把 `legacyFields` 的 due 只用于显示，不参与新计划；或移除全局 core 布尔。

**是否 Phase 4 前**：建议（事件/能力口径要统一）。

### P2-3 `word_events` 与 `learning_batches` 重复存储

见 P1-2；额外成本：双写、存储、统计扫描、迁移对账。建议在 Phase 4 前定权威源，后续只保留一份新事件（旧 batches 只读）。

### P2-4 旧 `/practice` 兼容只写 spelling，绕过新引擎

**位置**：`backend/app.js:548-588`；旧 `web/js/app.js:1005-1029`/`practiceCard`。

**影响**：旧客户端/旧本地回合只更新 `spelling` 兼容行与 `learning_batches`，不产生完整九能力事件；可能让统计看起来“有学习但没有新能力”。正常新 UI 不会走 `wcStart` 旧分支，但旧缓存/旧客户端仍可能。

**建议**：在 `/practice` 响应中标 `legacy:true`；统计排除或单列；计划/掌握只用 `word_events`；逐步下线旧入口。

**是否 Phase 4 前**：建议（否则新统计会被旧数据污染）。

### P2-5 `word_meta`/`mastery` 语义不完整

- L5 要求 recall+spelling/dictation，但 L4 不要求 meaning_zh_en/audio；见 P2-1。
- `mastery` 是教学聚合，不是 FSRS；`words.mastery4` 在 insights 与 `words.passed` 不同口径。
- 没有 `mastery_history`；跨周期 L0–L5 迁移只能从当前值/事件重算。

**建议**：加快照/事件投影；报表明确“当前值 vs 历史迁移”。

### P2-6 学习事件客户端可控的时间/辅助字段

**位置**：`folio.js:131-168`、`app.js:226-229`、`engine.js:147-216`。

**影响**：单用户可信客户端可伪造 `at/seconds/help/guess/retry/study`；`at` 可回填过去，`seconds` 影响 Easy，`help` 可省略。当前不是多租户安全模型。

**建议**：单用户文档明确“客户端可信”；Phase 4 事件加入服务端签名/时间漂移检查；游戏/多人时不能沿用。

### P2-7 `learning_sessions.plan_json` 永远空

`backend/app.js:263` 以 `'{}'` 插入，且 `stats_json` 只存 reasons；没有读取 API。导致“计划版本/计划执行”不可审计。建议写 `plan` 摘要（脱敏）或明确该表仅作会话计数。

### P2-8 迁移没有统一 schema version/ledger

`smart_migrations` 表存在但未用于统一登记；`system_meta.version` 是协议 1.0。升级/回滚依赖文档顺序，容易漏执行。

**建议**：Phase 4 前加 `schema_migrations` 记录每次 migration id/hash/applied；`/check` 返回 schema 版本；部署前自动检查。

### P2-9 `api/index.html` 是错误页快照

**位置**：`api/index.html`。文件标题 `Study Atlas API`，但正文是 `api-study.tianjiaji.top` 的 Chrome 连接失败页（约 41KB）。它不是 UI，也不是 API 文档；作为 Pages 输出目录的静态兜底可能误导/浪费。

**建议**：删除或用真正的健康/说明页替换；部署前确认 Pages Functions advanced mode 不依赖该文件。

### P2-10 健康接口 release 字符串过期

`backend/app.js:54` 返回 `release:'6.0-phase2'`，而包版本是 `6.1.0-phase3`。影响运维/验收判断。改为从配置/构建注入版本，或至少同步。

### P2-11 前端资源版本重复/不一致

`web/index.html` preload `/style.css?v=55`，`web/js/boot.js` 又 load `/style.css?v=54`；同一资源不同 query，缓存重复/版本不明。`index.html` 里各脚本版本也需手改。建议统一版本注入或构建时替换。

### P2-12 浏览器基线测试失效

`tests/browser.py:56` 假设 `q.opts` 一定存在；当前 `prompt4` 在选项不足/输入题会没有 opts，测试失败。影响：主基线不能作为回归门禁。

**建议**：按 `q.opts/q.mask/q.kind` 分支作答（phase2-ui 已实现）；保留 `browser.py` 作为冒烟，或标记 legacy 并从 CI 移除；修复后重新记录 baseline。

### P2-13 Provider 预算缺少正式回归

`tests/ai-providers.mjs` 没有 `budget_provider`；本轮临时脚本验证了分支，但未提交。建议加两个用例：日限额低于保守预留、调用数上限；同时验证 app budget 与 provider budget 隔离。

### P2-14 Base URL 仍有 DNS/网络边界

`providers.js` 只做主机名字面校验，无法阻止域名解析到私网（DNS rebinding）；依赖 Cloudflare 网络。建议 QA 用解析到私网的测试域名验证，或增加出口策略/allowlist；不要宣称完整 SSRF 防护。

### P2-15 AI 服务无真实重试/跨 provider fallback

当前一次调用失败即降级；没有自动重试/切换 provider。若产品要求高可用，需要显式策略（只在幂等任务、有限次数、预算内重试），不要默认加无限重试。

### P2-16 前端单文件/全局状态

`web/js/app.js` 95KB、`style.css` 58KB；全局变量/函数，`innerHTML` 全量替换，缺少组件边界。影响可维护性/性能/测试定位。建议按页面/领域拆模块，但仍保持无框架或引入最小运行时；优先拆 `app.js` 的试卷/词库/设置。

### P2-17 词库全量加载/候选计算

`night.js:16-22` `pool5` 读取全部词；`folio.js:14-25` `candidates` 遍历 pool 做干扰项。词数大/移动端会变慢；选项质量也有限。建议分页/服务端候选缓存/按难度取样；为游戏干扰项建立关系表。

### P2-18 统计查询在 D1 上重复扫描 JSON

`app.js:386-409` 多次 `json_each`/`study_events`/`v_ai_mastery`；数据增长后 rows read/CPU 增加。Phase 4 应下沉汇总/缓存，避免每次页面刷新全量扫描。

### P2-19 AI 费用/请求表无保留策略

`ai_usage/ai_cost_usage/ai_requests/ai_cache` 会持续增长；`ai_cache` 清理只在成功路径。建议日/月归档、TTL 清理、索引审查；与 D1 存储/rows read 预算一起评估。

### P2-20 旧 `vocabulary` 进度/新能力双写

`vocabulary.level/streak/tries/errors/recalls/due` 与 `word_ability/word_meta` 并存；`legacyFields` 只根据 spelling/recall 算出一部分。删词/改拼写/迁移时要同步清理。建议明确哪些字段只读兼容，停止在新流程中依赖。

### P2-21 多标签/跨设备冲突只部分保护

词汇回合是本地 `version`，服务端只校验词条 `rev/tries`；两个设备同时做不同词可能合并，但同一回合/同步冲突需要 409 + 重新加载；没有服务端锁。建议跨设备继续做“单回合 owner/lease”或明确只支持单设备并发。

### P2-22 没有 AI/统计/游戏内容审核状态机

`word_contexts` 有 verified/candidate，但 AI/游戏资源没有统一的 draft→verified→retired；Phase 5 生成内容容易直接进入掌握。建议先建资源状态、来源、审核人/时间。

---

## P3

| 项 | 位置 | 说明/建议 |
| --- | --- | --- |
| 死代码 `callModel` | `backend/ai/service.js:186` | 未被调用；删除或接入 |
| 死代码 `releaseScope`/`releaseCost` | `service.js:81,151` | 未使用；预留回收/删除 |
| `reviews` 无写路由 | `database/init.sql:26`；`app.js` 路由无 `/review` | 旧复盘表；确认是否需要 |
| `tasks` 旧任务 | `init.sql:27` | 与 Phase 2 计划并存，UI 仍可能显示旧任务；标记 legacy |
| `learner_settings_user` | `init.sql:995` | 单用户化后仅兼容；无读写 |
| `vocabulary_occurrences` | `init.sql:714` | 无读写；Phase 4/5 预留，删除或实现 |
| `smart_migrations` | `init.sql:509` | 未统一登记 |
| `atlas_features` | `init.sql:197` | 只 seed words，代码不读 |
| `oldStats` | `web/js/app.js:749-757` | 功能重复/未用；清理需确认 |
| `oldTools` | `web/js/app.js:1039-1089` | 仍是工具页的一部分；保留但拆出 |
| `api/index.html` | `api/index.html` | 错误页快照（P2-9） |
| `web/index.html` 版本重复 | index/boot | 统一 `?v=`（P2-11） |
| `package.json` version/health | `app.js:54` | 同步 release |
| README 构建命令矛盾 | README 17 vs 293 | 明确 `npm run build:api` |
| 源文件中 `//` 注释/代码风格 | app.js 巨行、模板字符串 | 不是功能 bug；可读性 |
| `day.marks`/exam plans UI provider | 仅部分 | 日历计划有 UI；AI 服务商无 UI |

---

## 测试盲区

1. 真实 Workers AI Binding/第三方 Key/真实计费（BLOCKED）。
2. `budget_provider` 正式回归（临时脚本，未入库）。
3. 真实网络丢包/429/5xx/流式（明确不支持流式）。
4. 跨设备/多标签同时学习、Token 轮换后的所有 AI/词库操作。
5. `tests/browser.py` 主基线（FAIL）。
6. 删除/改拼写后的历史统计和事件对账。
7. 90 天/60% 低正确率仅是模拟，不是实际用户长周期。
8. Phase 4 的 AE 采样/查询/失败隔离（未实现）。
9. 游戏化答案唯一性/刷新恢复/assist 判定（未实现）。
10. 无真实移动设备（只有 Chromium viewport/fixture）。

## 性能瓶颈

- D1：`learning_batches` JSON 展开 + `v_ai_mastery`/`history`/`word_book` join；每次 stats 14 query。
- 前端：全量词库/候选、`innerHTML`、大 CSS/JS。
- AI：无重试/无异步；不缓存 provider models；`getAIStatus` 每次 list providers + usage。
- 存储：双事件/无 AI 费用归档。
- 规模测试 `scale-learning.mjs` 证明 3000 词 plan/folio 15 SQL 毫秒级（本地），但未覆盖统计/AI/多用户。

## 模块耦合

- `backend/app.js` 同时负责路由、鉴权、SQL、业务、校验、旧接口；`backend/ai` 已拆出，但 `/folio` 与 `engine`/receipt/legacy 仍强耦合。
- `web/js/app.js` 全局函数 + DOM 模板 + 状态；`folio.js` 依赖 `app.js` 的 `api`, `E`, `btn`, `readRound`, `saveRound` 全局。
- 统计/日历/首页/计划使用不同事件源，跨模块口径耦合。
- 迁移文件与 `init.sql` 手工同步，无自动 schema diff。

## 废弃/兼容负担

- 旧 `vocabulary`/`word_path`/`learning_batches`/旧 `/practice`/旧 `tasks`/`reviews`/`points`。
- `learner_settings_user`、`atlas_features`、`vocabulary_occurrences`。
- 旧 `AI 接入` 与新的 `/ai-service` 两套 AI 概念，用户容易混淆。
- 旧试卷知识点 `v_ai_mastery` 与新 `word_meta.mastery` 同名不同义。
- `api/health`/README/旧版本文档。

## 建议的最小修复顺序（不等同于 Phase 4 开发授权）

1. 修 P1-1 币种（AI 付费前）。
2. 定 P1-2/P1-3/P1-4 唯一事件源与字段（Phase 4 前）。
3. 修 P1-5 回收 + P2-13 测试（AI 启用前）。
4. 修 P2-1/P2-2/P1-6（学习口径/设置）。
5. 修 P2-9/P2-10/P2-11/P2-12（交付卫生）。
6. 拆 P2-16/P2-17，做 Phase 4 汇总/缓存。
7. 最后再评估游戏化（P2-22/07）。
