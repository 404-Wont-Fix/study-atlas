# 10.2 分模块迁移中

当前路径和待续事项见 [10.2 清单](CHECKLIST-10.2.md)。下文是各阶段的历史设计记录。

# 10.1 核心页面

参见 [本次迁移边界](CHECKLIST-10.1.md)。统计主页面改用 report 模型。旧版图表仅在查看明细时挂载。交卷解析与错题共用 Review 组件。个人词库与结算分别传入 ledger 和 receipt 模型。正文中提到的 10.0 结构为历史参考。

# 10.0 前端构建

Vite 编译 ui/index.tsx 和主题样式。scripts/site.mjs 按 web/index.html 的顺序组装兼容脚本为 engine.js，并写入带内容指纹的引用。React 管理导航及已迁移页面，原业务层通过 Atlas.present 传入视图数据，兼容页继续传入 HTML。既有学习调度、IndexedDB 和 API 契约保持不变。完整范围见 [CHECKLIST.md](CHECKLIST.md)。

## 前端边界（10.0 起）

- **唯一入口**：`Atlas.present(el, page)` 只接受对象，`page.kind` 是唯一判别式。未迁移页面用 `{kind:'legacy', html, page}` 显式声明；`Atlas.presentLegacy` 与 `Atlas.legacyPageNames()` 用于审计，`window.__atlasLegacy` 记录已出现的 legacy 页面。
- **富文本**：`ui/rich.tsx` 先渲染原文，再通过 `window.atlasRich` 复用 `web/js/core/rich.js` 的 Markdown/KaTeX/Mermaid 管线。React 不再让老 JS 直接改写它渲染的 DOM。
- **考试状态**：模型存在 `ui/exam-store.ts`，`ExamView` 通过 `useSyncExternalStore` 订阅；`Atlas.replaceItem` 只做 patch，不再由模块级可变变量 + `key` 强制重挂载。
- **外壳**：`display()` 复用同一个 React root，切换页面不再卸载重建导航。
- **版本号**：源码统一写 `__VERSION__`，由 `scripts/site.mjs` 从 `package.json` 注入；禁止再做 `replaceAll("8400")` 这类字符串替换。
- **样式归属**：`web/css/**` 属 legacy 页面，`ui/*.css` 属 React UI，加载顺序固定为 legacy 在前。共享类名登记在 `scripts/css-collisions.json`，`npm run check:css`（已并入 `build:web`）拒绝新增冲突。
- **模块拆分**：`web/js/core/rich.js`（富文本/图表）、`web/js/pages/settings.js`（设置与 AI 面板）已从 `web/js/app.js` 拆出；仍为 classic script，由 `web/index.html` 顺序加载。

## 以下为 8.4 基线资料

> **当前版本 8.4**　[本次更新](RELEASE-8.4.md)　·　[测试清单](verification/results-8.4.txt)　·　6.x/7.x 资料见 [docs/archive/6.x-7.x](docs/archive/6.x-7.x/)。

# 拾页架构说明

- 版本：8.4（2026-12-28）
- 说明：本文记录当前已实现的后端构建链、九能力、FSRS、L0–L5、短语/词形、每日计划、AI 服务层、8.x 场景与 8.4 草稿对象/数学键盘；Analytics Engine、真题覆盖、真实考试评估仍属后续。

## 1. 当前目录与职责

| 路径 | 职责 |
| --- | --- |
| `web/` | 静态前端，`index.html` 按顺序加载经典 script（无构建）。`js/app.js` 是主应用外壳，`js/boot.js` 是启动壳；`js/learning/` 词汇学习（`night.js` 路线、`folio.js` 回合、`stage.js` 回合界面、`library.js` 词库）；`js/pages/` 独立页面（`calendar.js` 日历、`insights.js` 统计、`studio.js` 教学工具、`refine.js` 语音设置）；`js/practice/` 练习与测验（`practice.js`、`quiz.js`）；`js/scenes/` 场景玩法（`scratch.js` 草稿对象、`mathpad.js` MathLive 数学键盘、`voyage.js`、`atelier.js`、`rail.js`/`rail-art.js`、`typewriter.js`）；`js/core/` 公共能力（`controls.js` 控件增强、`media.js` 录音朗读、`sounds.js` 音素资料、`mathlive.js` 懒加载、`answer-norm.js` 判分镜像）。`css/` 按同一功能域分层；`web/vendor/` 内置 MathLive/KaTeX；`web/audio/` 是音素录音，`web/ai/` 是对外 Agent Skill。 |
| `api/_worker.js` | Pages Functions 高级模式后端。负责 CORS、Token、AI 密钥、D1 读写、词汇同步、试卷、提交、统计。 |
| `database/init.sql` | 全新 D1 建库：表、视图、触发器、AI 指引、初始学科。 |
| `database/upgrade-*.sql` | 历史增量迁移。 |
| `tests/*.mjs` | Node 24 + `node:sqlite` 内存库后端测试。 |
| `tests/*.py` | Python Playwright 浏览器测试。 |

## 2. 前端架构（当前）

- 无构建步骤，classic script 按 `index.html` 顺序加载。
- 页面路由为 `page` 变量（0 学习桌、1 试卷夹、2 答题记录、3 错题、4 知识点、5 统计、6 学科档案、7 设置、8 答题、10 记单词、11 学习工具、12 日历）。
- 词汇页面 `page===10` 由 `folio.js` 渲染；`night.js` 负责路线/计划编译；`stage.js` 负责发牌、舞台和结算；`library.js` 负责词库。
- 本地轮次保存于 `localStorage`（`atlas.plan4` 相关键），包含 `round`、`batch`、`events`、`queue`、`words`、`newIds`、`seen`、`history` 等。
- 同步：`sync4()` 每约 180 个事件、暂停或结算时 POST `/folio`；服务端返回后合并词条状态。
- 资源缓存：Service Worker stale-while-revalidate，通过 `?v=` 控制版本。

## 3. 后端架构（当前）

- 单文件 `api/_worker.js`，`export default { fetch(req, env) }`。
- 入口流程：CORS → 限流（每 IP 60/分钟）→ 健康检查 → `/api/` 前缀 → 方法检查 → 鉴权 → 业务分支。
- 鉴权：
  - 网页：`Authorization: Bearer sy1_...`，与 `TOKEN`/`owner_auth` 摘要比较，支持轮换。
  - 教学 AI：`Authorization: Bearer sai_...`，与 `atlas_ai_access.digest` 比较；只开放只读路由和 `words/publish/subject/category/regrade` 写路由。
- 响应：`Response.json`，`Cache-Control: no-store`，`X-Content-Type-Options: nosniff`，`Vary: Origin`。
- 数据库：`env.DB` D1；`stmt/first/all/batch` 包装；`cnDay()` 返回上海自然日。
- 幂等：`study_receipt(batch,digest)`；同 batch 同 digest 返回已保存行；同 batch 不同 digest 409。
- 并发：`word_path.rev` 乐观版本；`vocabulary.tries` 作为基础版本；更新条件不匹配则 409。

## 4. 数据库（当前）

### 核心表

- `subjects`：学科（`s,name,rules,progress,goal`）。
- `points`：知识点。
- `papers(p,v)`：试卷版本，JSON `doc`。
- `attempts`：交卷；`responses`：逐题作答；`reviews/corrections/tasks/doubts`。
- `vocabulary`：英语词条与旧版字段 `level/streak/tries/errors/recalls/due`。
- `word_path`：新版词汇路径 `added/met/last/rev/state`。
- `lesson_notes`：词条教学资料 `info` JSON。
- `learning_batches`：同步批次，`events` JSON 数组。
- `study_receipt`：批次幂等回执。
- `study_events` 视图：从 `learning_batches.events` 展开 `batch,kind,day,item,ok,fresh,seconds,solo`。
- `skill_totals` 视图：按 `kind,item` 汇总训练次数、正确、独立。
- `word_book` 视图：`vocabulary + lesson_notes + word_path`，`seen = tries>0 OR met IS NOT NULL`。

### 当前学习状态

- `word_path.state` 是 JSON，键为中文能力名：`词义认读、拼写、独立回忆、听音选词、听音选义、听写、自然拼读`。
- 每个键包含 `at,round,streak,weak,n,errors,due`。
- 旧 `vocabulary.level` 只表示拼写/独立回忆的旧阶梯；`streak/tries/errors/recalls` 也是旧版词级字段。
- 统计视图 `study_events` 从服务端分组事件生成，`solo` 是服务端判定，不信任前端。

## 5. 当前词汇学习数据流

1. 前端 `smart6()`/`begin4()` 读取 `/folio` 或 `/words`，得到词条与 `state`。
2. `compile5()` 生成本地轮次：`round`、`batch`、`queue`、`newIds`、`words`。
3. 发牌阶段翻卡：每张卡写一条 `初识` 事件（`log4`）。
4. 练习阶段：`prompt4()` 出题；`grade4()` 判分、写事件到 `r.events/r.history`。
5. `sync4()` POST `/folio`，服务端逐条：
   - 校验词条 `rev/base`；
   - 计算 `ok`、`solo`；
   - 更新 `w.state[kind]`；
   - 更新旧 `vocabulary` 字段；
   - 写 `learning_batches` 分组事件；
   - 写 `word_path`；
   - 返回 `rows`。
6. 前端 `Object.assign(w,saved)` 合并状态。

## 6. 当前独立正确判定（关键）

服务端 `/folio` POST 中，每条非初识事件：

```text
solo = ok
  && !(w.met && at - w.met < 90)
  && !e.study
  && !e.help
  && !e.guess
  && !e.retry
  && !e.skip
  && prev.round !== round
  && (!prev.at || at - prev.at >= 90)
```

`prev = w.state[kind] || {}`。`w.met` 是词级首次接触；`round` 是前端轮次 UUID。

### 当前行为解释

- 首轮新词：发牌写 `初识`，`met=at`；后续同轮练习因 `at-met<90`、`e.study=true`、`prev.round===round`，不产生 solo。
- 跨轮：新 round 且间隔足够时，可产生 solo；`tests/folio.mjs` 已验证。
- `初识`：`firstLook=true`，不算 ok/solo，只记录接触和 `met`。
- 猜测/提示/订正/搁置/答错：均不 solo。
- 词级 `due`：取所有 state 的 `due` 最小值；非 solo 正确写 `now+180s`，所以大量词会在 3 分钟后到期。
- `level`：`拼写` 和 `独立回忆` 连对 2 次后提升；不表示总掌握。

### 已识别的设计问题（第二阶段处理）

1. `met` 是词级，首轮所有能力共享 90 秒阴影。
2. `study` 在 `compile5()` 中按词标记，首轮所有阶段都带 `study=true`。
3. `round` 是整个轮次，不是 pass；没有把 1m/10m 学习步骤作为新 round 引导。
4. “继续强化/只练薄弱项”全部 `retry=true`，永远不会 solo。
5. due 取所有能力最小值 + 非 solo 180 秒，造成到期洪泛。
6. 旧 `level/streak` 与新分项状态并存，语义容易混淆。
7. 没有 reason 字段，无法区分上述原因。
8. 九项能力、L0–L5、FSRS 尚未实现；当前仍是七项状态键 + 旧阶梯。

### 第一阶段已验证/待修 Bug

- 未接触词的第一条练习事件（无初识）可能因 `met` 为空、`study=false` 被判 solo；应加 `fresh` 保护。
- `compile5()` 在 `modes` 含“初识”时把所有 `r.words` 都放进 `newIds`，已学词会被重新发牌并标记 `study`；应只包含 `!seen` 词。
- `due: Math.min(...Object.values(w.state).map(x=>x.due), ...)` 遇到旧 state 缺 `due` 会产生 `NaN`；应过滤非有限值。
- 事件没有 reason；应写入服务端 reason 和客户端 clientReason，提供审计接口。

## 7. 目标架构（第二阶段及以后）

### 后端模块化（第二阶段）

```text
backend/
  index.js                 入口、CORS、鉴权、路由、ctx.waitUntil
  core.js                  DB helper、hash、utcDay/cnDay、错误、响应
  handlers/
    folio.js               词汇/短语同步与查询
    study.js               计划、语境、反馈
    admin.js               AI/Analytics/学习设置
  learning/
    abilities.js           九能力、权重、标签、映射
    scheduler.js           ts-fsrs 封装、评级、retrievability
    events.js              事件校验、solo reason、批量写入
    mastery.js             L0–L5、能力 mastered
    plan.js                每日计划、去重、疲劳
    context.js             语境选择/校验
    spelling.js            编辑距离/挖空
    confusions.js          易混关系
    phrases.js             短语独立学习
    forms.js               词形变化
    coverage.js            真题覆盖
    exams.js               真实考试评估
    strategy.js            策略评估
  ai/                      provider/budget/cache/prompts/validator/tasks/fallback
  analytics/               emitter/queries
```

- `scripts/build-api.mjs` 用 esbuild 打包到 `api/_worker.js`；源码不再直接部署。
- 依赖：`ts-fsrs`（FSRS-6）、`esbuild`；提交 `package-lock.json`。
- 保留旧 `practice`、试卷、错题等 handler 行为。

### 数据模型（第二阶段）

新增：`word_ability`、`word_events`、`word_meta`、`word_contexts`、`word_confusions`、`learning_sessions`、`learner_settings`、`phrases`、`phrase_ability`、`word_forms`、`vocabulary_occurrences`、`exam_corpora`、`exam_corpus_tokens`、`exam_corpus_coverage`、`exam_sources`、`attempt_meta`、`strategy_snapshots`、`strategy_changes`、AI/AE/缓存/额度表。

- `word_ability` 主键 `(word_id, ability, form)`；`form=''` 为原形。
- `word_events` 是权威明细；`learning_batches` 保留兼容。
- 迁移只新增表/视图，不 ALTER 旧表；旧字段保留。
- 历史普通正确不迁移为 solo；显式 legacy `solo` 计数保留为弱证据（最多 L2）；有日期/事件证据的 solo 才可参与 L3。

### 调度与掌握（第二阶段）

- FSRS 负责 `due/nextReview`；每能力/短语/词形一张 card。
- L0–L5 由事件证据计算；只影响报告/计划/达标，不计算 due。
- `sessionId` 一次会话；`roundId` 一次 pass；同 round 不 solo、不改长期 stability。
- 1m/10m 学习步骤作为新 pass，引导用户获得跨轮独立正确。

### AI / Analytics（第三、四阶段）

- 统一 AI 服务层：唯一模型调用出口；Workers 使用 D1 原子 Neurons 预算/预留/结算，第三方按服务商币种与单价使用独立成本预算；并发、缓存、validator、fallback。
- 价格边界：Workers 只允许官方可核算模型；第三方价格未知默认拒绝，零价免费需显式确认；不使用未验证默认估算。
- 安全边界：第三方 Base URL 仅 HTTPS，拒绝本机/内网/保留地址和重定向；API Key 使用 `AI_SECRET` 派生密钥加密，配置不回传明文。
- AE 只做统计；D1 权威；绑定 `ANALYTICS`，查询用 SQL API + `_sample_interval`。
- 正式/QA 隔离；AI/AE 均可关闭。

### P1/P2（第五、六阶段）

语境、易混、挖空、每日计划、跨课程复现、短语/词形训练、真题覆盖、真实考试评估、策略评估、报告、教学 AI 接口、管理界面。

## 8. 关键技术决策

1. **不在第一阶段引入 FSRS/AI/AE**：先修判定审计，避免把新算法叠加在未解释的旧状态上。
2. **服务端权威**：solo、reason、掌握、due 由服务端计算；前端只预判/展示。
3. **D1 权威**：AE 可采样、只保留 3 个月；成绩/掌握/复习时间以 D1 为准。
4. **旧数据兼容**：旧 `state` 键和旧字段保留；新表通过回填或镜像衔接；不伪造独立记录。
5. **可回退**：每阶段独立提交；迁移只新增；AI/AE 可关闭；页面可回退上一部署。
6. **前端保持经典脚本**：第一阶段不改构建方式，只做局部函数修复；避免大规模重构。

## 9. 学习内核与 8.x 场景

- 源码：`backend/index.js` → `backend/app.js`；`backend/learning/abilities.js`、`reason.js`、`scheduler.js`、`mastery.js`、`engine.js`、`forms.js`、`plan.js`。
- 构建：`scripts/build-api.mjs` 用 esbuild 生成 `api/_worker.js`；提交 `package-lock.json`。
- 新表：`word_ability`、`word_meta`、`word_events`、`learning_sessions`、`learner_settings`、`phrases`、`phrase_ability`、`word_forms`、`word_contexts`、`vocabulary_occurrences`。
- 新流程：客户端发送 `session`/`round`/`ability`/`form`/`contextId`；`backend/learning/engine.js` 计算 reason、solo、分能力状态、FSRS、L0–L5；`backend/app.js` 以单条 JSON 批量写入 D1。
- 每日编排：`backend/learning/plan.js` 将 FSRS due 与实际任务分开；默认 10 新词、25 分钟预算；核心/语境/高遗忘/高频优先，辅助能力保留 10% 时间份额，按 overdue 天数动态评分，任务只延后不删除。
- 调度：FSRS-6 负责 due；核心能力在 solo_days<2 时强制次日验证；L0–L5 只负责教学评价，不另设第二套调度。
- 掌握语义：同日满足独立条件可到 L2；L3 必须 `streak>=2 && solo_days>=2`，即跨日稳定验证。同轮/订正/提示/猜测/短间隔不产生 solo。
- 入口语义：薄弱强化不再因为入口而强制 `retry=true`；即时订正仍标 `retry`，薄弱入口按真实作答间隔、提示、猜测和同轮条件判定。
- 兼容：旧 `word_path.state` 继续写镜像；旧 `learning_batches` 继续写；旧 `/practice` 也写 `word_events`、`word_ability`、state 和 rev；新 `word_events` 并存。
- 前端：默认“专升本应试”路线；结算页“新一轮复测”生成新 pass；短语入口；语境基础题；首页计划摘要。
- 迁移/回滚：`database/upgrade-6.0.sql`、`database/rollback-6.0.sql`；`database/init.sql` 同步。
- 负担模拟：`tests/simulate-90-days.mjs` 跑 60/75/85% 三档；同时报告 capped 时间、未处理到期卡（backlog）、完整到期工作量和 L0–L5 分布。
- Workers AI 服务层见第 10 节；Analytics Engine、真题覆盖、真实考试评估、策略评估、完整语境/易混词系统仍属后续阶段。
- 8.4 起：`response_clock(id,i,seconds)` 在 D1 权威保存每题作答计时；提交时随 `times` 数组写入（幂等，不进 digest）。AE 追加 v2 采样聚合（按学科/题型/状态写 `count/good/seconds/pts/possible/guessed/unknown`），`/analytics-shadow` 同时返回 v1 用量与 v2 节奏；学习统计页改为数据大屏，默认走 D1 精确聚合，AE 面板仅显示采样趋势。
- 10.2 起：AE 写入点扩到 v3–v7（九能力、交卷概况、AI 调用、趣味训练分项、作答动作），每条点第 3 个 blob 为应用版本（构建时从 `package.json` 注入），`/analytics-shadow` 一次返回 7 段聚合。作答动作另存 D1 权威表 `exam_actions(id,seq,i,at,kind,ms)`（迁移 `database/upgrade-10.2-actions.sql`），只记动作种类/题号/相对时间/持续时长，不记内容；交卷随 `acts` 数组写入，`GET /attempt-actions?id=` 返回逐题用时、状态与动作汇总，供 AI 按固定 schema 查询。

## 10. AI 服务层

- 统一服务：`backend/ai/models.js`（官方模型价格/允许列表）、`backend/ai/tasks.js`（固定 prompt、输入清洗、输出校验）、`backend/ai/providers.js`（Workers/OpenAI Compatible/Gemini 预留）、`backend/ai/crypto.js`（AES-GCM Key 加密）、`backend/ai/service.js`（预算、缓存、去重、并发、超时、降级）。
- 路由：`GET /ai-service/status`、`POST /ai-service/task`、`GET/POST /ai-service/config`、`/ai-service/providers*`；配置仅 Owner 可改。
- 预算：单用户应用级 `ai_budget` 保存 Workers Neurons（默认 7,000/UTC 日）；调用前原子预留、成功后按 usage 结算、超时/错误保守结算；应用调用数/并发上限。第三方 `ai_cost_budget` 按服务商、币种和 `daily_cost_limit` 独立原子预留/结算，`ai_cost_usage` 记录输入/输出/缓存 token、单价、费用和状态；两者不混用。
- 状态：`/ai-service/status` 返回当前服务商 `providerBudget` 与 `providerUsage`（当日/累计 Token、缓存命中、费用、币种），Workers 分支保持 Neurons 预算。
- 价格与安全：第三方价格未知 `AI_PRICE_UNKNOWN`、每日上限为 0 且未确认免费 `AI_PRICE_LIMIT`，均在调用前拒绝；缓存价缺省按输入价；Base URL 拒绝本机/内网/保留地址，`redirect:'manual'` 阻止 3xx；Key 使用 `AI_SECRET` AES-GCM 加密，轮换保留服务商和预算。
- 缓存/去重：`ai_cache` 持久缓存，`ai_requests` 幂等/并发 pending；缓存命中不调用模型。
- 安全边界：`AI_ENABLED=false` 默认关闭；必须同时有环境开关和 Owner 配置；第三方 Base URL/Model/参数走白名单；AI 输出不写学习记录、不判分、不修改 FSRS 或掌握。
- 测试：`tests/ai-service.mjs` 使用 Mock 验证 Workers 预算、缓存、并发/重复、超时、无效输出、额度不足、权限和降级；`tests/ai-providers.mjs` 验证成本预算隔离、未知/免费价格、Key 轮换、SSRF/重定向；真实绑定冒烟因无 QA Binding 标记 BLOCKED。
- 迁移：`database/upgrade-6.1.sql`、`database/rollback-6.1.sql`；`database/init.sql` 同步。
## 11. 8.4 草稿对象与数学键盘

- 草稿数据：`sessionStorage['atlas.scratch.v2']`，`objects` 为有序对象数组。笔迹 `{k:'s',id,c,w,e,p,tx,ty,ts,gid,lock}`，公式 `{k:'f',id,x,y,latex,size,bw,bh,tx,ty,ts,gid,lock}`；`tx/ty/ts` 为变换参数，包围盒按需计算。旧 `atlas.scratch.v1` 在读取时迁移，写入 v2 成功后删除 v1。
- 渲染：主 canvas 重放笔迹（含变换）；`.scratchOverlay` 画选区与缩放把手；`.scratchFormulaLayer` 承载 KaTeX DOM，随视图 `translate/scale` 同步。
- 历史：`{before,after}` 补丁栈（对象快照 + 原索引），上限 60；拖动/缩放期间不写历史与存储，pointerup 提交一次。
- 数学键盘：`mathpad.js` 负责面板、键位与目标绑定；`MathLiveLoader` 动态 import `web/vendor/mathlive/mathlive.mjs`，并设置 `fontsDirectory`；面板按钮统一 `pointerdown` 拦截以保留光标。
- 键位模板：MathLive 占位符 `#0`（首个）与 `#?`（末尾）；平方在有选区时插入 `\left(#0\right)^{#?}`，无内容时插入 `#0^{n}` 以保证输入落在底数。
- 判分：`backend/math/answer.js` 的 `sameAnswer` 先比旧 `basicNorm`，再比 `mathNorm`；前端 `web/js/core/answer-norm.js` 为逐字镜像，`tests/math-normalize.mjs` 校验两端一致。
- 版本：静态资源 `?v=8400` 与 `sw.js` 缓存名同步；新增同源 `vendor` 资源由 Service Worker 按需缓存。`n- 部署：`main` 保存源码，GitHub Actions 自动生成 `pages-web`（web 快照）与 `pages-api`（编译后 `_worker.js`）两个部署分支，Pages 分别绑定；见 [docs/deploy-branches.md](docs/deploy-branches.md)。
