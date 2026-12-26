# 03 · 第二阶段学习引擎与 FSRS

> 状态：`[已实现]`、`[已测试]`、`[已实现未验证]`、`[建议]` 按项标注。实现以 `backend/learning/*`、`backend/app.js`、`web/js/learning/folio.js`、`web/js/learning/night.js` 为准；不以早期设计文档代替。

## 1. FSRS 版本、依赖与参数

| 项 | 实际值 | 位置 |
| --- | --- | --- |
| 依赖 | `ts-fsrs@6.0.1` | `package.json` |
| 调度器 | `DefaultScheduler`，`version: 'FSRS-6'` | `backend/learning/scheduler.js:26` |
| 学习步骤 | `learningSteps: ['1m','10m']` | `scheduler.js:29` |
| 重学步骤 | `relearningSteps: ['10m']` | `scheduler.js:30` |
| 模糊 | `enableFuzz: false` | `scheduler.js:31` |
| 最大间隔 | `maximumInterval: 180` 天 | `scheduler.js:32` |
| 初始 card | `scheduler.newCard({now})`，应用层再强制 `due = now + 600` | `scheduler.js:73-76` |
| 能力保留率 | meaning 0.9、context 0.9、recall 0.9、spelling 0.85、dictation 0.85、audio 0.85、phonics 0.8 | `scheduler.js:8-16` |
| 用户设置中的 `desiredRetention` | 保存/校验，但**没有传给 scheduler** | `app.js:280-292`；`scheduler.js` 使用固定 `ABILITY_RETENTION` |

FSRS-6 默认权重由 ts-fsrs 提供（未自定义 `w`）：

```text
[0.212, 1.2931, 2.3065, 8.2956, 6.4133, 0.8334, 3.0194, 0.001,
 1.8722, 0.1666, 0.796, 1.4835, 0.0614, 0.2629, 1.6483, 0.6014,
 1.8729, 0.5425, 0.0912, 0.0658, 0.1542]
```

结论：**用户可以在设置里保存目标保持率，但当前不改变实际 FSRS 调度**。这是实现与界面语义的差异，不是本轮新引入的 FSRS 版本差异。

## 2. 完整调度流程

```mermaid
flowchart TD
  A[/folio?mode=fresh|due|weak/] --> B[加载 word_book + word_ability]
  B --> C[night.js compile5 / compilePlan5 生成 prompts]
  C --> D[浏览器本地 round3：发牌、题型、事件]
  D --> E[批次最多 180 项 / 250]
  E --> F[POST /api/folio]
  F --> G[校验 batch/round/rev/tries；读 entries + abilities]
  G --> H[processLearningBatch 逐事件]
  H --> I[输入精确匹配 + soloReason]
  I --> J{effective?}
  J -->|是| K[ts-fsrs review: Again/Hard/Good/Easy]
  J -->|否| L[只更新计数/streak/weak；设置短期 due]
  K --> M[能力行 + 单词 L0–L5 + legacy 镜像]
  L --> M
  M --> N[db.batch 原子写回执/events/meta/path/session]
  N --> O[/study/plan 读取 due 能力行 + fresh 词]
  O --> P[计划按预算/优先级选择]
```

- `word_ability.due` 是能力级 FSRS due；`word_meta.mastery` 是教学 L0–L5；两者不互相替代。
- 新词只在 初识 时不创建能力行；第一次能力练习才创建 `word_ability`。
- `study/plan` 查询 `due<=now` 的能力行，不修改 due；实际任务选择由 `buildDailyPlan` 完成。

## 3. 九项能力及内部标识

| 代码 | 显示名 | 权重 | `ABILITIES.core` | `exam` plan 核心 | 保留率 |
| --- | --- | ---: | --- | --- | ---: |
| `meaning_en_zh` | 英选中 | 30 | 是 | 是 | 0.90 |
| `meaning_zh_en` | 中选英 | 15 | 是 | 是 | 0.90 |
| `context` | 句中词义 | 25 | 是 | 是 | 0.90 |
| `audio_meaning` | 听音选义 | 5 | 否 | 否（辅助） | 0.85 |
| `audio_word` | 听音选词 | 5 | 否 | 否（辅助） | 0.85 |
| `spelling` | 字母补全 | 10 | 是 | **否（exam 辅助）** | 0.85 |
| `recall` | 独立回忆 | 5 | 是 | **否（exam 辅助）** | 0.90 |
| `dictation` | 听写 | 5 | 否 | 否（辅助） | 0.85 |
| `phonics` | 自然拼读 | 0 | 否 | 否（辅助） | 0.80 |

**注意两个“核心”定义不同**：

- `CORE_ABILITIES`（`abilities.js`）包含英选中、中选英、语境、拼写、独立回忆；用于旧兼容 due 镜像和 `isCoreAbility`。
- `ABILITY_PROFILES.exam.core` 只有英选中、中选英、语境；`full.core` 再加入拼写、独立回忆。`plan.js` 采用 profile，所以专升本计划把拼写/独立回忆当辅助。
- `computeMastery` 的 L5 又必须依赖 recall 与 spelling/dictation。因此拼写/回忆不是 L2/L3/L4 的前置，但可能是 L5 的前置。

## 4. 每个词是否按能力独立维护记忆状态

**是**。

- `word_ability` 主键 `(word_id, ability, form)`，每个能力一行，各自有 `stability/difficulty/due/fsrs_state/reps/lapses/streak/solo_days`。
- `word_meta` 只保存聚合 `mastery`，不替代能力行。
- `phrase_ability` 为短语重复同一结构，短语不从组成词继承。
- `form` 允许同一词的不同词形单独一行；`engine.js` 以 `ability + form` 读写。前端 `prompt4` 的 `form` 字段目前主要传空字符串，完整词形玩法尚未成为主流程。

## 5. 新词、学习、复习、重新学习状态转换

FSRS 的内部状态由 ts-fsrs 管理，数据库 `fsrs_state` 为 0–3；`scheduler.js` 的显示映射是：

| 数值 | FSRS 含义 | 代码显示 |
| ---: | --- | --- |
| 0 | New | `new` |
| 1 | Learning | `learning` |
| 2 | Review | `review` |
| 3 | Relearning | `learning`（显示名丢失 relearning 区分） |

实际转换：

1. 新能力行：`newAbilityCard` → `newCard`，应用层 `due=now+600`。
2. 普通评分（Good/Hard/Easy）进入 Learning 步骤；`1m/10m` 步骤走完后进入 Review。
3. Again（错误）进入 Learning/Relearning，`lapses` 增加；`due` 采用 scheduler 结果，可能被“早期 solo 跨日强制”覆盖。
4. 正常的 `reviewAbility` 写入 `last_review`、`stability/difficulty/retrievability`、`scheduled_days`、`learning_steps`。
5. 没有单独的“暂停/归档/删除”FSRS 状态；暂停是前端回合行为，不改变 FSRS 状态。
6. 新词初识本身不创建 FSRS 能力行；初识之后再练该能力才创建行。

## 6. 答题结果到 FSRS 评分

`backend/learning/scheduler.js:80`：

```js
if (!ok) return Rating.Again
if (help || guess) return Rating.Hard
if (solo && reps >= 2 && durationMs > 0 && durationMs <= 9000) return Rating.Easy
return Rating.Good
```

- **Again**：正常答错（不是 skip/unknown/retry/study/same-round/too-soon）。
- **Hard**：使用提示或标记“猜的”，即使答对。
- **Easy**：服务端判定 solo，且此前该能力 `reps>=2`，本次耗时在 1–9000ms。
- **Good**：其余有效答对。

服务端的 `ok` 由 `inputOk` 精确比较决定：

- 选择题/听音题：前端把选中项的 `word` 作为 `input`，服务端与目标 `word` 比较。
- 拼写/回忆/听写：归一化小写后与单词比较。
- 自然拼读：`entry.info.parts[event.part][1]` 是答案；音素标签必须精确匹配。
- 例句/语境：本质仍是目标词的精确输入；语境质量由前端生成和 `word_contexts` 状态控制。

## 7. 耗时、错误、重试、提示是否参与

| 因素 | 是否影响 solo | 是否影响 FSRS |
| --- | --- | --- |
| 耗时 | 不直接；`too_soon` 使用上次 `last_at` 的 90 秒间隔，`durationMs` 只影响 Easy | Easy 需要 1–9000ms；超过 120s 被截断 |
| 正常答错 | 不 solo；streak 清零、weak=1、error 计数 | Again |
| 重试（`retry`） | 不 solo（reason `retry`/`corrected`） | **不更新 FSRS**，只设短期 due |
| 提示（`help`/工具） | 不 solo（hinted） | 有效答对时 Hard；仍算一次能力练习 |
| 猜的（`guess`） | 不 solo | 有效答对时 Hard |
| 主动不会/搁置 | 不 solo | **不更新 FSRS**，due=at+60 |
| 同轮同能力 | 不 solo | 不更新 FSRS |
| 90 秒内 | 不 solo（too_soon） | 不更新 FSRS |
| 初识练习（`study`） | 不 solo（first_exposure） | **不更新 FSRS**，due=at+600/60 |

前端 `grade4` 会先算一个 `reasonCode` 并在本地显示；服务端 `processLearningBatch` 会重新计算 reason 并返回，前端在 `sync4` 中覆盖本地事件 reason/solo。**服务端是权威**。

## 8. 同一词在一次会话内多次出现的更新

- 同一能力、同一 `form`：同一批次内第一次会创建/更新行，后续事件读到 `prev.last_round === round` → `same_round`；不 solo、不更新 FSRS；但会更新 `n/errors/last_at/weak` 等计数。
- 不同能力：每个能力有独立行；同一词可以在同一会话中分别获得 `meaning`、`spelling` 等状态。第一次能力事件若 `entry.seen` 仍为 false，会被判 `first_exposure`（不 solo）；如果该词此前已 seen，则按该能力的 prev/round 判断。
- 同一词不同 `form`：独立行。
- 同一批次中 `初识` 事件没有 ability，只标记 `met/seen`；之后同批次的练习仍可能因为 `fresh`（batch 开始时的 `entry.seen`）被判定为不独立，这正是首轮全非独立的原因。
- `engine.js` 逐事件处理，后一事件读取前一事件更新后的 row；批内顺序是有意义的。`event_key = batch:index` 保证批内唯一，但不保证跨批次幂等。

## 9. 每日新词和 25 分钟预算如何共同决定计划

`backend/learning/plan.js:111-241` 的实际规则：

1. `dailyNew=0–100`（默认 10）；`dailyMinutes=5–180`（默认 25）。
2. 今日已完成新词 `newDone` 从 `word_events` 的 `fresh=1` 计算；`freshTake = target - done`。
3. 新词每小时预算估算 50 秒；复习能力按 `PLAN_ESTIMATE`（英选中 8s、中选英 10s、语境 20s、回忆 25s、拼写 15s、听写 15s、听音 12s 等）。
4. 核心池按优先级排序：基础权重 + 考试权重 + overdue 天数 + 检索风险 + weak + lapses + errors + 语境可用性。
5. **一个词在一个桶最多一个任务**：`usedCoreWords`/`usedAuxWords` 去重；不同能力对同一个词不会在同一桶重复排。
6. 辅助池保留最多 10% 预算（`auxReserve`），避免被核心饿死；剩余预算按优先级填辅助。
7. 输出 `items`（真正要做的题）、`counts`、`budget`、`due`、`deferred`、`new.shortfall`。
8. `due` 总量、核心/辅助 due、已安排、积压、最久延期、完整到期秒数分别报告；不修改数据库 due。
9. 时间不足时 `budget.insufficient=true`、`shortBySeconds`、`requiredMinutes`；词库不足时 `new.shortfall`。
10. 前端“按今日计划开始”使用 `compilePlan5`；自定路线 `compile5` **不强制执行** `buildDailyPlan` 的 25 分钟预算，用户可以设置自己的分钟/词数/阶段，这是有意的自由度，但也是预算约束绕过点。

`todayNew` 在 `/study/plan` 用 `word_events`，而 `/folio` 首页 summary 的 `newDone` 用 `study_events`（`learning_batches`）。如果两者不同步，可能显示不同“今日新词”，见 08。

## 10. 积压、低正确率、长期未学习

- **积压**：`coreBacklog = coreDue - selectedCore`，`auxBacklog` 同理；`oldestCoreDays/oldestAuxDays/oldestDeferredDays` 由 deferred 列表计算。
- **优先级**：`planPriority` 使用 `ageDays`、`risk=1-retrievability`（无复习历史时 0.85）、`weak`、`lapses`、`errors`、`exam_weight`、`gap`；语境没有 verified context 时 `context_ready=0` 会被重罚 `-1000`。
- **低正确率**：近 10 条 `word_events` 中错误 ≥3 且样本 ≥5 时返回 `fatigue.level='tired'`、`suggestBreak=true`，但**不强制**停学，也不改计划。页面显示建议。
- **长期未学习**：没有单独的“休眠/暂停”逻辑；FSRS `due` 过期加上 `ageDays/retrievability/lapses` 会提高优先级。预算不足时仅延后，不删除、不重置。
- **重置**：改拼写会重置 `vocabulary` 进度并清 `lesson_notes`/`learning_batches` 中相关 key；不会清 `word_events`。没有普通“重置学习进度”API。

## 11. 单词掌握判定

`backend/learning/mastery.js:14-31`：

| 等级 | 条件 |
| --- | --- |
| L0 未学习 | 无 `met`，所有能力 `n=0` |
| L1 已接触 | 已 met 或有任一能力记录，但 `meaning_en_zh.solo < 1` |
| L2 初步认识 | `meaning_en_zh.solo >= 1`，但不满足 L3 |
| L3 稳定识别 | `meaning_en_zh.streak >= 2` 且 `meaning_en_zh.solo_days >= 2` |
| L4 语境掌握 | 在 L3 基础上，`context.solo >= 2` 且不同 `solo_contexts` 数 >= 2 |
| L5 主动回忆 | 在 L4 基础上，`recall.streak>=2`、`recall.solo_days>=2`，且 `spelling.streak>=2` 或 `dictation.streak>=2` |

补充：

- `meaning_zh_en`（中选英）虽然是 exam 核心，但**不参与 `computeMastery`**；同样 audio、phonics 不参与。L2/L3 只看 `meaning_en_zh`。
- L2 可在同日获得；L3 必须跨日（`solo_days>=2`）；L4 需要不同例句（context 去重 id）；L5 需要主动回忆 + 拼写/听写。
- 一次错误会把该能力 `streak=0`；如果已有 meaning solo，等级从 L3 可降为 L2；因为 L1 条件已不满足（solo 仍存在），不会回到 L1。
- `word_meta.mastery` 在每次处理完事件后重新计算并 upsert；`word_book` 读取它。

## 12. 独立回忆、拼写、听写是否阻塞核心

- **L1–L4 不阻塞**：核心路径是 `meaning_en_zh`（L2/L3）和 `context`（L4）；`spelling/recall/dictation` 不是前置。
- **L5 会阻塞**：L5 明确要求 recall 两连跨日 + spelling 或 dictation 两连。
- **计划层面**：exam profile 把 recall/spelling/dictation 放辅助，只保留 10% 预算份额；full profile 把它们当核心。`CORE_ABILITIES` 与 plan profile 的不一致需要明确解释/后续统一。
- 产品定位“专升本以 L4 为主”与这套实现一致：L5 是更高目标，不会阻止 L4 学习。

## 13. 会话暂停、恢复、刷新、退出、跨日

- **本地持久化**：新回合保存到 `localStorage[prefix+'round3']`，`library.js:2-28`；旧回合仍可读 sessionStorage `prefix+'round'`。
- **暂停**：`fxPause` → `sync4(r,false)` 保存事件；`r.paused=true`；首页显示“继续本轮”。
- **恢复**：`fxResume` → 若 pending 先同步；`resumeDesk()` 恢复当前题号/位置。
- **刷新**：`wordDesk` 先 `readRound()`；新回合 `folio=true` 直接 `scene`；旧回合走 `practiceCard`。
- **退出**：`fxDone`/`fxEnd` 触发结算保存；`discardRound` 清本地 key；`fxBook`/`fxHome` 返回。
- **多标签**：`saveRound` 用本地 `version` 拒绝旧版本覆盖；`window.storage` 监听另一标签更新并重载；考试另有 `navigator.locks`，词汇回合没有服务端锁，只有本地版本检查。
- **跨日**：`studyDay` 用 +8；服务端 `dayAt` 覆盖事件 day；前端 `civilToday` 只在主页/日历刷新，不会自动结束正在做的词汇回合。跨午夜继续做题时，事件按实际 `at` 的上海日期拆分。
- **服务端 session**：`learning_sessions` 记录 session start/end/reasons/rounds；`plan_json` 永远是 `'{}'`，当前没有从服务端恢复回合的 API。恢复依赖浏览器本地。

## 14. 重复提交与并发

- `/folio` 同一 batch + 相同 digest：幂等返回，不重复更新 FSRS。
- `/folio` 同一 batch + 不同 digest：409，不覆盖。
- 新 batch 携带旧事件：会被视为新事件；事件键 `batch:index` 不跨 batch，故**可以**重复更新。客户端应保证“未完成的 round 不换 batch”，服务端没有内容级去重。
- 旧 `/practice` 同一 batch 相同 payload 幂等；不同 payload 409。
- 词条乐观锁：`rev`（`word_path`）与 `tries`（`vocabulary`）同时校验；冲突返回 409，前端让用户重新加载。
- D1 `db.batch` 原子；失败回滚；`study_receipt` 在同一个 batch 内写入。

## 15. 硬编码与可配置

### 硬编码（实际不可由 UI 改）

- 九能力列表、权重、exam/full profile；`ABILITY_RETENTION`；学习/重学步骤；最大间隔 180 天；`enableFuzz=false`。
- `soloReason` 的 90 秒门槛；初识/首轮不可独立。
- 新能力 due +600s；skip/unknown 错误 +60s；早期 solo 跨日强制 +86400s。
- `PLAN_ESTIMATE` 时间、`NEW_CARD_SECONDS=50`、10% 辅助份额、优先级权重、每桶一词。
- `computeMastery` 的 L2/L3/L4/L5 条件；`CORE_ABILITIES`。
- 批次上限 180/250、计划 480 项上限、前端 90 秒等待提示。

### 可配置（当前实际）

| 配置 | 入口 | 是否真正生效 |
| --- | --- | --- |
| `dailyNew` 0–100 | `/study/plan` POST；自定路线保存 | 生效（plan） |
| `dailyMinutes` 5–180 | `/study/plan` POST；自定路线 | 生效（`buildDailyPlan`） |
| `desiredRetention` 0.70–0.99 | `/study/plan` POST | **保存但不生效**（scheduler 固定能力保留率） |
| `mode` `exam/full` | `learner_settings` seed / DB 可改；UI 没有保存入口 | `plan.js` 读取；UI 默认 exam |
| `reviewTarget/weakTarget/contextTarget/fatigue` | 设置 JSON 读取 | 计划当前不引用；fatigue 由最新事件实时判断 |
| AI 预算/模型/并发/缓存 | `/ai-service/config` | 生效 |
| AI 服务商/价格/币种/限额 | `/ai-service/providers` | 生效 |

## 16. 实际执行示例：alpha 从初识到遗忘再恢复

以下不是理论表格，而是在当前 `api/_worker.js` + 内存 D1 上执行真实 `/folio` 请求得到的输出（临时脚本，未提交；时间基准为 30 天前，逐日推进）。每一步均为新 `batch`/`round`，除标记外为词义认读。

| 步骤 | 事件 | 结果 reason | L | `meaning_en_zh.n/good/solo/streak/solo_days` | `stability` | `difficulty` | `lapses` | `fsrs_state` |
| --- | --- | --- | ---: | --- | ---: | ---: | ---: | ---: |
| day0 | 初识，input 空 | `first_exposure` | 1 | 无能力行 | — | — | — | — |
| day0 | 正确 `alpha`（+120s） | `independent_correct` | 2 | 1/1/1/1/1 | 2.3065 | 2.1181 | 0 | 1 |
| day0 | 同日再次正确（+300s） | `independent_correct` | 2 | 2/2/2/2/1 | 2.3065 | 2.1112 | 0 | 2 |
| day1 | 跨日正确 | `independent_correct` | 3 | 3/3/3/3/2 | 11.6948 | 1.0000 | 0 | 2 |
| day2 | 错误 `wrong` | `incorrect` | 2 | 4/3/3/0/2 | 1.4390 | 7.0270 | 1 | 3 |
| day2 | 新一次独立正确（不是 retry） | `independent_correct` | 2 | 5/4/4/1/3 | 2.5395 | 6.0188 | 1 | 2 |
| day3 | 再一次跨日正确 | `independent_correct` | 3 | 6/5/5/2/4 | 7.7960 | 4.6737 | 1 | 2 |

最终落库：

```json
{
  "word_meta": {"mastery": 3, "legacy": 1, "exam_weight": 1},
  "word_ability": {
    "ability": "meaning_en_zh", "solo": 5, "streak": 2, "solo_days": 4,
    "stability": 7.79603919, "difficulty": 4.67366535, "lapses": 1,
    "fsrs_state": 2
  },
  "word_events": 7,
  "word_path": {"rev": 7, "state": {"词义认读": {"streak": 2, "weak": 0, "n": 6, "solo": 5, "errors": 1}}}
}
```

解读：

- 第 1 次正确在同日达到 L2；同日第二次不会把 `solo_days` 加到 2，因此仍 L2。
- 第 2 天正确后 `solo_days=2`，达到 L3；这两次是真实跨日，不是 UI 假象。
- 错误使 `streak=0`、`lapses=1`、FSRS 进入 relearning，等级回落到 L2。
- 之后再独立正确会重新累计 streak；第 3 天达到 L3。**这不是“订正”**，因为示例没有传 `retry=true`；如果传 retry，服务端不会更新 FSRS。
- `word_path` 是旧镜像，`word_ability` 是 Phase 2 能力权威；`word_meta.mastery` 是聚合。
- 实际执行时 due 的绝对 epoch 会随运行日变化；上表只比较稳定性和掌握字段，绝对时间不写死。

## 17. 已知实现问题

1. `desiredRetention` 设置不生效（见上）。
2. `meaning_zh_en` 是 exam 核心但不参与 `computeMastery`，L2/L3 只看英选中。
3. `CORE_ABILITIES` 与 `ABILITY_PROFILES.exam` 对拼写/回忆的定义冲突。
4. `word_events` 没有 `retry` 列，retry 证据只能在 reason / `learning_batches` JSON 中找到。
5. 首轮所有未 `seen` 词的练习在服务端 `fresh=1`，因此不独立；这是设计，但客户端必须传 `study` 才会跳过 FSRS，不能只依赖“初识”事件。
6. 客户端 `at/seconds/guess/help/retry` 可伪造；单用户/可信客户端模型可接受，但不能作为安全多租户证据。
7. `learning_sessions.plan_json` 永远空，不能作为完整计划审计。

详见 `08-technical-debt.md`。
