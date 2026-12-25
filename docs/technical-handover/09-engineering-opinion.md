# 09 · 开发者独立意见

> 这是以实际维护者视角写的独立判断，允许与现有规划不一致。事实依据在 01–08；不是产品承诺。

## 1. 当前系统最严重的三个问题

### 第一：学习事实存在两套日志，未来分析没有单一真相

`word_events` 和 `learning_batches.events` 同时写入（`backend/app.js:240-263`），而统计页主要用 `learning_batches`（`app.js:386-409`），计划页的今日新词用 `word_events`（`app.js:294`）。两套字段不同：`word_events` 有 `duration_ms/input_len/bad_positions/context_id`，`learning_batches` 有 `retry/hour`；`word_events` 反而没有 `retry` 列。

这不是“多存一份备份”，而是两个口径会慢慢分叉。只要出现一次部分迁移、删除词、旧 `/practice`、同步重试，首页/统计/计划就可能各说各话。Phase 4 如果直接在这上面做 14 项分析，只是把分叉放大。**这是我认为最严重的问题。**

### 第二：AI 服务已经是可演示的后端，但还不是可交付的付费功能

- 第三方费用跨币种直接相加（P1-1，已复现）。
- 没有服务商前端；网页只有旧 `sai_` AI 接入。
- 没有真实 Workers AI/第三方 Binding 冒烟。
- pending/预留没有回收，真实失败/中断可能长期占用预算。
- 没有自动重试/跨 provider fallback，和用户对“AI 服务”的直觉不一致。

如果现在对外说“第三阶段 AI 完成”，用户会期待能在设置里配置 provider、看到费用、真实调用成功；实际只有 API 和 Mock。**应明确交付边界，先修币种/回收/测试，再谈付费或上线。**

### 第三：学习模型的名义目标和实际判定不完全一致

- `meaning_zh_en` 被 `ABILITY_PROFILES.exam` 列为核心，但 `computeMastery` 的 L2/L3 只看 `meaning_en_zh`（`mastery.js:14-31`）。
- `desiredRetention` 可保存，但实际 scheduler 使用固定 `ABILITY_RETENTION`，设置不生效（`app.js:280-292`、`scheduler.js:8-16`）。
- `CORE_ABILITIES` 把 spelling/recall 标为核心，`exam` plan 又把它们当辅助；同名“核心”不一致。
- L5 依赖 recall + spelling/dictation，但 UI 可能把拼写当辅助，用户不知道 L5 为什么卡住。

这不是单个公式错误，而是“产品目标、计划、掌握、统计”四层语义没有完全对齐。对外解释“为什么 L2/L3 这样判”会变得困难。

## 2. 哪些现有设计可能限制后续发展

1. **题面生成和判分分散在客户端**：`prompt4` 生成题，`grade4` 先算 reason，服务端再重算；客户端持有 `opts/mask/labels` 和 `solo` 提示。Phase 5 的拼图/排序/配对要动态生成，如果继续这样，答案唯一性、刷新恢复、反作弊都会变成补丁。
2. **没有统一 question spec/answer hash**：`queue` 是前端对象；服务端只接收事件，不知道“这题原本长什么样”。同一个事件重放/同词多题型很难审计。
3. **双事件/JSON 镜像**：见上。事件 schema 无版本、无稳定 event_id；Phase 4 的 AE 契约不能建立在不稳定字段上。
4. **D1 view 和旧表强耦合**：`word_book` 混合旧/新字段；home/insights/calendar 依赖不同查询源。任何字段迁移都要同时改多个页面。
5. **单文件前端**：`app.js` 95KB、`style.css` 58KB，全局函数/变量；新玩法会继续扩大它，测试只能靠 Playwright 端到端。
6. **没有 schema version/migration ledger**：`system_meta.version` 是协议 1.0，`smart_migrations` 没有统一使用；升级/回滚依赖人工文档。
7. **本地回合是唯一恢复源**：`round3` 在 localStorage；跨设备/清缓存/多标签只能靠冲突提示。要支持跨设备继续学习，需要服务端会话/事件快照。
8. **AI 服务与旧 AI 接入概念并存**：用户无法区分 `sai_`/`sy1_`/provider Key；UI 只有旧 AI 接入，导致“AI 已接入”的认知偏差。

## 3. 已实现但没有真正发挥作用的功能

| 功能 | 事实 |
| --- | --- |
| `/ai-service/task` 五类任务 | 没有业务路由/前端调用；只可直接 API 调用 |
| 第三方 provider 管理 | 后端 CRUD/测试/切换完整，前端无管理页 |
| `desiredRetention`/`reviewTarget`/`weakTarget`/`contextTarget`/`fatigue` | 保存/读取；plan/scheduler 实际不使用（fatigue 实时计算） |
| `learner_settings.mode` | seed 为 exam；UI 没有保存 full 的入口，plan 实际固定 exam |
| `word_forms` | 表/接口/生成器有，前端没有完整词形练习流程 |
| `word_contexts` | 表/API/`study/context` 有，前端语境题目前主要用 `example` |
| `learning_sessions.plan_json` | 永远 `'{}'`，没有读取 |
| `reviews`/`tasks` | 旧表，当前路由没有完整新写入/UI |
| `vocabulary_occurrences` | 表/索引存在，**没有任何代码读写** |
| `smart_migrations` | 表存在，未统一登记 |
| `solo-audit` | 有 API，前端没有入口/报告页 |
| `word_meta.exam_weight` | 有字段，没有 UI 设置，默认 1 |
| `AI report/hint/context` 生成 | API 有 validator，但没有业务消费/入库 |
| `api/index.html` | 不是可用页面；只是错误页快照 |

这些不等于“应该立刻删除”；有些是 Phase 5 的合理预留。但**不能把它们算作当前用户体验已完成**。

## 4. 如果长期维护，优先调整什么

1. **先定事件契约**：`word_events` 作为唯一权威，补 `schema_version/event_id/retry`；`learning_batches` 降为兼容/只读；所有统计/首页/计划用同一口径。
2. **修 AI 费用/预算**：按币种分组或锁定 provider 币种；pending/reserve 回收；provider 预算正式测试；真实 QA Binding。
3. **对齐学习语义**：决定 `meaning_zh_en` 是否参与 L2/L3；`desiredRetention` 要么生效要么删；统一 `CORE_ABILITIES` 命名。
4. **抽出 question spec/评分服务**：服务端生成 seed/资源/答案 hash，客户端只渲染；这是 Phase 5 的前置，不要等游戏化再改。
5. **拆前端模块**：先拆 `app.js` 的试卷/词库/设置；`folio.js` 已有边界，可以保留但不要再扩大。
6. **交付卫生**：统一版本、修 `api/index.html`、更新 README/构建命令、修复或下线 `browser.py`。
7. **真实 QA/监控/备份**：没有这些，功能越多越难回滚。

## 5. 是否认同“先 Analytics Engine 再游戏化”

**有条件同意，但不完全同意。**

- 同意“先把分析做扎实，再做玩法”：没有稳定事件，游戏化只会制造更多口径。
- 不同意“先接 AE 再整理事件”：如果现在直接建 AE Binding、写当前 `learning_batches`/`word_events` 双源，AE 只会固化坏口径。正确顺序是：
  1. 统一 D1 事件契约/去重；
  2. 做 D1 汇总/对账；
  3. 再接 AE 影子写入；
  4. 再做 14 项查询/UI；
  5. 最后游戏化。
- 如果产品目标只是“让学习更有趣”，游戏化不必等 AE；但**必须有 question spec/资源/判分前置**。这两条路可以并行，不应互相阻塞。

我的建议：**先做 Phase 3.5 数据/契约整治（不叫第四阶段开发），再按上述顺序进入 Phase 4；游戏化放到 Phase 5 最后。**

## 6. 对现有规划的不同意见

1. **“14 项分析”没有逐项定义就进入 Phase 4 是高风险**。当前只有数量标签；请产品负责人补齐定义，否则开发会凭猜测写错分析。
2. **25 分钟预算不是全局强制**：`buildDailyPlan` 有预算，但自定路线 `compile5` 可绕过；“开始新词学习”也不完全按 plan。产品若对外宣称“25 分钟预算”，需要明确哪些入口受约束。
3. **第三阶段“完成”应加限定词**：后端 API/Mock 完成，前端/真实 Binding/真实 provider 未完成；否则验收预期会错位。
4. **不建议先做全部六种游戏**：先做 1–2 个高价值、低资源玩法（拼写拼图/中英配对）验证留存，再做句子排序/智能干扰；后者对资源和 validator 要求高，容易做出“看起来聪明但不准”的题。
5. **不要为了游戏化提高 L 级**：游戏只能增加练习机会，不能替代 L4 的语境独立和 L5 的主动回忆；辅助玩法不应成为“快速刷 L5”的通道。
6. **建议保留“单用户/可信客户端”定位**：如果未来多用户，当前客户端可伪造时间/答案/solo，不能直接扩展；不要在没有服务端判分的情况下承诺多租户。

## 7. 产品负责人可能尚未考虑的重要问题

1. **内容质量与版权**：AI 例句/语境/音频的版权、来源标注、审核状态；`word_contexts` 有 verified 状态，但 AI/游戏资源没有统一状态机。
2. **数据保留/隐私/导出**：D1 Time Travel、备份、删除权、导出格式；当前 `backup` 只导出旧表，不含 `word_ability/word_events` 等新表（`app.js:258` 表列表缺少 Phase 2 新表）。
3. **可访问性**：键盘/屏幕阅读器/对比度/动效敏感；只有部分 `aria`/`prefers-reduced-motion`，没有系统验收。
4. **真实移动设备**：只有 Chromium viewport，不是 iOS/Android WebView；发牌/拖拽/音频/输入法在真实设备可能不同。
5. **监控/告警/回滚**：没有 CI、错误上报、D1 预算告警、AE 查询超时告警；只有本地测试。
6. **AI 成本控制边界**：第三方币种/价格/汇率/账单差异；预算不是账单，上游可能按不同 tokenizer 计费；需要“估算 vs 实账”说明。
7. **课程/词库规模**：3000 词模拟通过，但 10k+ 词、多个学科、短语/词形/语境全量时，前端全量 pool、D1 view、JSON 扫描会先出问题。
8. **学习目标分层**：专升本 L4、L5、考试分数、每日负担是不同目标；当前 L5 需要拼写/回忆，可能让用户误以为“必须 L5 才能考试”。
9. **跨时区/跨日**：只有上海时区；旅行/夏令时/设备时区变化未测试；AI 用 UTC，学习用 +8，用户可能看到两个“今天”。
10. **产品验收定义**：没有一份把“已实现/已测试/未验证/未实现”写进验收表的清单；本交底是一个起点，但需要负责人签字确认边界。

## 8. 最终建议

**当前不应直接进入第四阶段开发。** 更稳妥的顺序是：

1. 用 1 个短周期修 P1-1/P1-2/P1-3/P1-5，并补 provider budget 测试；
2. 产品负责人确认“14 项”定义和 AI 交付边界；
3. 再做 Phase 4 的 D1 事件契约/汇总，AE 影子接入；
4. 最后做 Phase 5 的资源/题型，先 1–2 个玩法，不一次上六种。

如果必须在“先做功能”与“先修地基”之间选，我选先修地基。当前系统的学习内核已经有真实价值，但它最怕的不是功能少，而是统计/费用/掌握口径不可信。
