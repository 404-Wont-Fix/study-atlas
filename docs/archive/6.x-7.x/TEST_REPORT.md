> **当前版本 6.2.0-rc.1**　请先读 [升级与使用说明](RELEASE-6.2.md) 和 [本地验证结果](verification/results.txt)。以下为历史记录。正式环境未更新。

# 测试报告

- 阶段：第三阶段（Workers AI 后端服务与成本控制）；有条件通过，技术交底已交付
- 第二阶段：有条件验收通过
- 环境：Windows / PowerShell 7 / Node `v24.22.1` / npm `12.2.3` / Python `3.13.0` / Playwright / Google Chrome / wrangler `4.68.1`
- 数据库：`node:sqlite` 内存库；本地 D1（`wrangler d1 execute --local` / `wrangler pages dev`）
- 最后更新：2026-12-25

## 状态定义

- PASS：实际执行并通过。
- FAIL：实际执行但失败。
- BLOCKED：因环境、权限或入口不可用无法执行。
- NOT TESTED：尚未验证。

## 构建

| 检查 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| 后端 bundle | `npm run build:api` | PASS | esbuild 生成 `api/_worker.js`，约 289 KB |
| 无 Node 内置依赖 | 检查 bundle | PASS | 未发现 `node:` 内置模块 |
| 语法 | `node --check api/_worker.js` | PASS | 无输出 |
| 前端语法 | `node --check web/*.js`（关键文件） | PASS | 无输出 |

## 回归与学习机制

| 测试 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| AI/删除 | `node tests/ai.mjs` | PASS | 旧接口 |
| 旧版学习 | `node tests/learning.mjs` | PASS | 旧词汇/试卷 |
| 日历/工具 | `node tests/studio.mjs` | PASS | 旧统计/权限/幂等 |
| 新版词汇 | `node tests/folio.mjs` | PASS | 旧事件兼容、幂等、统计 |
| 判定原因 | `node tests/solo-reasons.mjs` | PASS | 首轮/同轮/跨轮/猜测/提示/订正/搁置 |
| 计划编译 | `node tests/compile-plan.mjs` | PASS | 已学词不进入 newIds |
| Phase 2 内核 | `node tests/smart-learning.mjs` | PASS | 九能力、FSRS、L0–L5、短语、词形、计划、迁移 |
| FSRS 间隔 | `node tests/fsrs-intervals.mjs` | PASS | 1/3/7/30 天、错误后稳定性/遗忘 |
| 30 天负担 | `node tests/simulate-30-days.mjs` | PASS | 10 新词/天，5 拼写/天，3 语境/天，85% 正确；最高约 84 个待复习项、约 25 分钟、积压 0 |
| 90 天预算调度 | `node tests/simulate-90-days.mjs` | PASS | 60/75/85% 三档；实际时间、完整到期复习量、新词、核心/辅助积压、最久延期、L0–L5、预计保持率；见下表 |
| 每日计划 API | `node tests/plan-scheduler.mjs` | PASS | 预算、核心优先、辅助延后、不重复题、due 不被修改、预算可调 |
| 每日目标 API | `node tests/plan-targets.mjs` | PASS | 0/5/10/20/50/100、0 只复习、旧 Owner 配置保留、Token 轮换不丢失 |
| AI 服务 Mock | `node tests/ai-service.mjs` | PASS | Workers 应用预算、缓存、去重、并发、超时、无效输出、额度不足、降级 |
| AI 服务商与费用 | `node tests/ai-providers.mjs` | PASS | 多服务商、AES-GCM Key 轮换、独立成本预算/币种、免费确认、未知价拒绝、SSRF/重定向、OpenAI 模型列表/测试、默认切换、Gemini 预留、Anthropic 拒绝 |
| Phase 3 迁移 | `node tests/phase3-migration.mjs` | PASS | 旧 Phase 2 schema 增量建表、新计价字段/成本表、可重复执行 |
| 独立判定 | `node tests/independent-judgment.mjs` | PASS | 同日 L2、同日不升 L3、跨日 L3、订正、薄弱入口与提示/猜测 |
| 历史迁移 | `node tests/legacy-migration.mjs` | PASS | 普通正确不升级；有跨日 solo 事件到 L3；仅 legacy solo 计数到 L2；重复执行幂等 |
| 新旧入口 | `node tests/entry-consistency.mjs` | PASS | 旧 `/practice` 与新 `/folio` 共享 spelling 能力、事件、state、rev；旧盲拼 solo 保留 |
| 规模性能 | `node tests/scale-learning.mjs` | PASS | 100/1000/3000 词；计划/词库共 15 条 SQL；本地毫秒级 |

### 90 天预算调度结果（10 新词/天，25 分钟，5 拼写 + 3 语境/天）

时间模型：新卡 50 秒；英选中 8 秒、拼写 15 秒、句中词义 20 秒；任务按 `backend/learning/plan.js` 的 25 分钟预算编排，不按半场硬截断。实际时间包含 10 个新词；完整到期复习量不含新词。

| 正确率 | 实际平均/最长 | 完整到期复习平均/最长 | 到期均值/最高 | 核心 due/安排/积压均值 | 辅助 due/安排/积压均值 | 最久延期 all/core/aux | L0–L5 | 保持率 reviewed/all，目标占比 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 60% | 23.97 / 24.97 分钟 | 86.6 / 187.4 分钟 | 399.7 / 873 | 247.2/79.7/167.5 | 152.5/11/141.5 | 22/10/22 天 | 0/88/245/443/124/0 | 0.873/0.753，53.8% |
| 75% | 23.61 / 24.98 分钟 | 46.9 / 104.4 分钟 | 203.9 / 446 | 103.6/70.4/33.1 | 100.4/12.4/87.9 | 18/6/18 天 | 0/24/73/590/213/0 | 0.924/0.848，78.9% |
| 85% | 22.52 / 24.98 分钟 | 20.1 / 41 分钟 | 93.8 / 186 | 63.9/55.8/8 | 30/16.9/13.1 | 6/5/6 天 | 0/14/47/590/249/0 | 0.943/0.911，90.7% |

- 所有日子实际计划均不超过 25 分钟；新词实际每天 10 个。`due`、`coreBacklog`、`auxBacklog`、`fullDueMinutes`、`deferred` 都单独报告，任务不会被删除或清空。
- 60% 时核心 due 平均约 247、实际只能安排约 80，完整到期复习平均 86.6 分钟；核心积压和保持率目标无法同时满足。
- 75% 时核心积压平均约 33，辅助积压约 88；完整到期复习平均 46.9 分钟，仍有明显取舍。
- 85% 接近可维持：核心积压平均 8，辅助积压平均 13，最久延期 6 天，目标保持率占比 90.7%。
- L5 为 0 是因为该模拟只安排英选中、拼写、句中词义，没有独立回忆/听写；这不是 L5 判定失败。
- 60% 的原因：核心 due 量超过 25 分钟可处理量；短于 24 小时的 FSRS 学习步骤/错误重排平均 167 次/天；同一词多能力的 due 同时出现（每个词只安排一个核心和一个辅助任务，其余成为可解释延后）；辅助能力保留 10% 份额，避免长期饥饿但不能解决核心超载。

## Phase 3 · Workers AI 服务层

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| 官方模型/计费/限制核对 | PASS | 官方文档：免费 10,000 Neurons/UTC 日、Paid $0.011/1k、Text Generation 300 rpm；默认 `@cf/qwen/qwen3.8-27b` 目录可见 |
| 统一服务边界 | PASS | 只有 provider/service 层调用 Workers 或 OpenAI Compatible；业务路由只调用服务 |
| 单用户应用预算 | PASS | Mock 验证 Workers 应用预算、UTC 日切、调用数、并发；已取消用户额度 |
| 第三方独立费用 | PASS | `ai_cost_budget`/`ai_cost_usage` 按服务商和币种独立预留/结算；Token、缓存命中、费用可在状态接口查看；不占用 Neurons |
| 价格未知/免费 | PASS | 未填价格 `pricingLabel=unknown` 且默认服务商/任务拒绝付费调用；零价免费需 `freeConfirmed`；不再使用未验证默认估算 |
| Key 轮换与 URL 安全 | PASS | Owner Token 轮换后服务商仍可读；服务商 Key 更换后新请求使用新 Key，预算保留；Base URL 拒绝本机/内网/保留地址；3xx 重定向被阻止 |
| 缓存/去重 | PASS | 同输入缓存命中不调用模型；重复 pending 请求降级；缓存 TTL |
| 超时/无效输出/额度不足 | PASS | 均返回 `degraded`，不抛 500，不写学习记录 |
| 权限 | PASS | 单用户 Owner Token 才能修改应用级 AI 配置 |
| 真实 Workers AI 冒烟 | BLOCKED | 没有 QA 项目的 AI Binding/授权部署；未操作正式环境、未启用付费；只用 Mock 和模型目录核对 |
## 浏览器

| 测试 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| Phase 1 UI | `python tests/phase1-ui.py` | PASS | 发牌、翻牌、原因记录 |
| Phase 2 UI | `python tests/phase2-ui.py` | PASS | 第一轮无独立；90 秒后新一轮自适应回到核心词义，达到 L2 |
| 薄弱入口 UI | `python tests/phase2-weak-ui.py` | PASS | 真实错题进入薄弱强化；等待 90 秒后独立作答产生 solo，入口本身不剥夺晋级 |
| 短语 UI | `python tests/phase2-phrase-ui.py` | PASS | 词库短语入口、短语独立练习、事件 `entryType=phrase` |
| 计划 UI | `python tests/phase2-plan-ui.py` | PASS | 首页读取 `/study/plan`，从调度 items 进入发牌流程 |
| 主浏览器套件 | `python tests/browser.py` | FAIL（既有） | 基线 `aa1105e` 同样失败；自定义路线测试顺序与窄屏导航选择器问题，不冒充 Phase 2 通过 |

## 数据库迁移

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| 旧库迁移 | PASS | 在 Phase 1 基线 `4573a0a` 的旧 schema 上执行 `upgrade-6.0.sql`；普通正确回填次数不升 solo；显式 `solo` 保留；有跨日 solo 事件可到 L3；新表成功建立 |
| 迁移重复执行 | PASS | 连续执行两次不重复、不覆盖新进度；`smart_migrations` 只保留一条 |
| 新库 init | PASS | `database/init.sql` 在 Node SQLite 与本地 D1 成功执行 |
| 本地 D1 迁移 | PASS | `wrangler d1 execute --local` 成功；修复了本地/生产 D1 复合 SELECT 上限问题（9 项 UNION ALL 改为 9 条 INSERT） |
| 回滚 | PASS（脚本/审查） | `database/rollback-6.0.sql` 恢复旧 `word_book`；新表保留以保护事件 |
| Phase 3 增量迁移 | PASS | 在 Phase 2 旧 init 上执行 `upgrade-6.1.sql` 两次；AI 服务商、成本预算/用量表和新计价字段建立且可重复 |
| 早期预览修复 | PASS | 旧预览 6.1 schema 上执行 `upgrade-6.1-preview.sql`，保留旧服务商并补币种/单价列，再执行当前 6.1 |
| AI 默认关闭 | PASS | `ai_config.enabled=false`；无 Binding/环境开关时状态为不可用 |

## 本地 Pages

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| `wrangler pages dev api` | PASS | Worker 编译成功，`/api/health` 200 |
| 本地 D1 绑定 | PASS | 手动初始化本地 D1 后 `/api/check`、`/api/folio` 200 |
| 云端 QA/正式 | BLOCKED | 当前主账户没有 study-atlas Pages 项目/D1；未操作正式环境 |

## 未验证事项

- Cloudflare QA/正式环境部署与真实 D1 迁移：BLOCKED。
- Workers AI 服务层：第三阶段完成，Mock/边界通过；真实 QA Binding 冒烟 BLOCKED。Analytics Engine：第四阶段。
- 真题覆盖、真实考试评估、策略评估：第五阶段。
- 主浏览器套件的既有失败未修复。
- 旧 `/training` 工具训练仍只写旧 `learning_batches`/技能统计，不参与新 L 级；它是训练工具，不是词汇学习入口。旧 `/practice` 已补兼容镜像。

## 数据与安全

- 未连接正式 D1，未修改正式数据。
- 未调用真实 Workers AI，未写入 Analytics Engine。
- 未创建 Cloudflare 资源。
- 未提交 Token/密钥。
- 本地 D1 文件位于 `.wrangler/`（已忽略），未纳入源码。
