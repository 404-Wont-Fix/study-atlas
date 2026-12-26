> **当前版本 6.2.0-rc.1**　请先读 [升级与使用说明](RELEASE-6.2.md) 和 [本地验证结果](verification/results.txt)。以下为历史记录。正式环境未更新。

# 第三阶段交接说明

- 项目：study-atlas（拾页）
- 阶段：第三阶段（Workers AI 后端服务与成本控制）；第二阶段有条件验收通过
- 状态：第三阶段有条件通过；技术交底完成，待产品负责人审阅
- 第二阶段提交：`4455776`；第三阶段提交：`a2a27d4`、`280259f`（费用拆分补充）
- 第二阶段压缩包：`dist/study-atlas-phase2-2026-12-25.zip`（SHA256 见同名 `.sha256`）
- 第三阶段压缩包：`dist/study-atlas-phase3-2026-12-25.zip`（SHA256 见同名 `.sha256`）
- 补充验证：2026-12-25 已提交；第三阶段费用拆分补充已提交 `280259f`
- 授权边界：第二阶段有条件验收；第三阶段仅实现 Workers AI 服务层，未进入 Analytics Engine，未操作正式环境
- 最后更新：2026-12-25

## 1. 本阶段完成

### 构建链

- 根 `package.json`、`package-lock.json`；
- `ts-fsrs@6.0.1`、`esbuild@0.25.12`；
- `scripts/build-api.mjs` 将 `backend/index.js` 打包为 `api/_worker.js`；
- 前端保持现有静态部署，不改构建方式。

### 后端

- `backend/learning/abilities.js`：九项能力、权重、旧键映射。
- `backend/learning/reason.js`：`first_exposure/same_round/too_soon/retry/corrected/guessed/hinted/incorrect/skipped/independent_correct`。
- `backend/learning/scheduler.js`：ts-fsrs FSRS-6；per-ability retention；`Again/Hard/Good/Easy`。
- `backend/learning/mastery.js`：L0–L5；L4 需要不同语境独立正确，L5 需要主动回忆+拼写/听写。
- `backend/learning/engine.js`：分能力事件处理、session/pass、跨日验证、兼容镜像。
- `backend/learning/forms.js`：规则/不规则词形、lemma 候选。`plan.js`：10 新词、25 分钟预算、核心/辅助优先级、到期/积压/延期计算。
- `backend/app.js`：新增/改造 `/folio`、`/study/plan`、`/meta/learning`、`/skills?smart=1`、`/phrases`、`/forms`、`/study/context`、`/study/feedback`。
- `/folio` POST 用 JSON 批量写 `word_ability`、`phrase_ability`、`word_events`、`word_meta`、`word_path`、`learning_sessions`，保持 receipt 幂等。

### 前端

- 默认“专升本应试”路线：初识 + 英选中 + 拼写；完整学习/听力/语境路线仍可自选。
- 结算页“新一轮复测”生成新 pass，建议间隔 90 秒以上；服务端按 reason 判定独立；同日独立可到 L2，跨日稳定验证才到 L3。
- `nextSkill` 在核心词义未独立前强制英选中，避免先练冷门能力。
- 词库显示 L 等级和九项能力；短语入口/短语练习；语境题基础展示；首页显示 `/study/plan` 摘要并可“按今日计划开始”。
- 资源版本已提升。

### 数据库

- 新增 `database/upgrade-6.0.sql`、`database/rollback-6.0.sql`、`database/help-6.sql`；
- `database/init.sql` 同步全部 Phase 2 schema 和 AI help；
- 新表：`word_ability`、`word_meta`、`word_events`、`learning_sessions`、`learner_settings`、`phrases`、`phrase_ability`、`word_forms`、`word_contexts`、`vocabulary_occurrences`；
- 旧 state 复制次数并保留显式 solo；普通 good 不变成独立；有跨日 solo 事件证据可到 L3；
- 迁移可重复执行；D1 复合 SELECT 上限问题已修复（9 个 UNION ALL 改为 9 条 INSERT）。

## 1.1 第三阶段 · Workers AI 服务层

- 官方资料：`docs/phase3-ai-research.md`；默认模型 `@cf/qwen/qwen3.8-27b`，免费 10,000 Neurons/UTC 日，Paid $0.011/1k，Text Generation 300 rpm。
- 统一入口：`backend/ai/service.js`；任务白名单 `example/translation/context/hint/report`；支持 Workers、OpenAI Compatible，Gemini 原生预留，Anthropic 拒绝。
- 接口：`GET /ai-service/status`、`POST /ai-service/task`、`GET/POST /ai-service/config`、`/ai-service/providers*`。
- 预算：Workers AI 保留单用户应用级 Neurons 预算（默认 7,000）；UTC 日切、原子预留、usage 结算、超时保守结算、并发/调用数；缓存、请求去重和降级。第三方服务商改用 `ai_cost_budget`/`ai_cost_usage` 独立按币种和单价计费，不占用 Neurons；状态返回 `providerBudget`/`providerUsage`。
- 价格安全：删除未验证默认估算；价格未知禁止付费调用；零价免费需 Owner 确认；缓存价缺省按输入价；兼容 OpenAI 的缓存 token 明细字段。
- 权限：`AI_ENABLED=false` 默认关闭；仅 Owner Token 可改应用级配置；单用户部署，无多账户额度分配。第三方 Key 使用 `AI_SECRET` 加密保存，Key 轮换不丢服务商/预算；Base URL 仅 HTTPS 并拒绝内网/保留地址与重定向。
- 迁移：`database/upgrade-6.1.sql` / `rollback-6.1.sql`；Mock 测试 `tests/ai-service.mjs`、`tests/ai-providers.mjs`、`tests/phase3-migration.mjs`；真实绑定冒烟 BLOCKED（无 QA Binding，未操作正式环境）。
## 2. 测试结果

PASS：

```sh
npm run build:api
node tests/ai.mjs
node tests/learning.mjs
node tests/studio.mjs
node tests/folio.mjs
node tests/solo-reasons.mjs
node tests/compile-plan.mjs
node tests/smart-learning.mjs
node tests/fsrs-intervals.mjs
node tests/simulate-30-days.mjs
node tests/simulate-90-days.mjs
node tests/plan-scheduler.mjs
node tests/plan-targets.mjs
node tests/ai-service.mjs
node tests/ai-providers.mjs
node tests/phase3-migration.mjs
node tests/independent-judgment.mjs
node tests/legacy-migration.mjs
node tests/entry-consistency.mjs
node tests/scale-learning.mjs
```

PASS（浏览器）：

```powershell
$env:CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'
python tests/phase1-ui.py
python tests/phase2-ui.py
python tests/phase2-weak-ui.py
python tests/phase2-phrase-ui.py
python tests/phase2-plan-ui.py
```

- Phase 2 UI：第一轮 15 个事件全部非独立；90 秒后新一轮回到核心词义，达到 L2。
- Phrase UI：词库短语入口、独立练习、`entryType=phrase` 正确。
- 30 天模拟：10 新词/天 + 5 拼写/天 + 3 语境/天，85% 正确；最高约 84 个待复习项、约 25 分钟、积压 0。
- 90 天预算调度：60/75/85% 三档，实际时间 23.97/23.61/22.52 分钟平均且均不超过 25 分钟；完整到期复习平均 86.6/46.9/20.1 分钟；核心积压平均 167.5/33.1/8，辅助 141.5/87.9/13.1；最久延期最大 22/18/6 天；保持率 reviewed/all 0.873/0.753、0.924/0.848、0.943/0.911。60/75% 无法同时清零积压和达到目标保持率，报告取舍。
- 同日/跨日：同日独立到 L2；同日第二次仍 L2；跨日独立到 L3。
- 每日计划：首页“按今日计划开始”按 `/study/plan` 的 items 预排；设置面板可调每日分钟预算；计划不自动追加复测以守住预算。
- 每日目标：0/5/10/20/50/100 与自定义 0–100；0 表示只复习；旧 Owner 配置默认保留；学习数据与设置跨设备保留。
- AI：Mock 覆盖 Workers 预算、缓存、去重、并发、超时、无效输出、额度不足、权限；服务商测试覆盖独立成本预算/币种、免费确认、未知价拒绝、Key 轮换、SSRF/重定向和模型切换。真实 Workers AI Binding 冒烟未执行，标记 BLOCKED。
- 迁移：普通正确不升 solo；显式 legacy solo 只到 L2；有两条跨日 solo 事件到 L3。
- 新旧入口：旧 `/practice` 与新 `/folio` 共用 `word_ability`、`word_events`、state 和 rev。
- 100/1000/3000 词：计划/词库共 15 条 SQL，本地毫秒级。

PASS（本地 Pages）：

- `wrangler pages dev api` 编译成功；
- 本地 D1 初始化后 `/api/health`、`/api/check`、`/api/folio` 200；
- 未使用云端 QA/正式环境。

FAIL（既有）：

- `python tests/browser.py` 仍有基线可复现的自定义路线/窄屏选择器问题，不是 Phase 2 引入；未作为 Phase 2 通过依据。

BLOCKED：

- Cloudflare QA/正式部署：当前主账户没有 study-atlas 项目/D1；正式账户未登录。

## 3. 数据库迁移/回滚

升级：

```sh
npx wrangler d1 export study-atlas --remote --output=before-6.0.sql
npx wrangler d1 execute study-atlas --remote --file=database/upgrade-6.0.sql
npx wrangler d1 execute study-atlas --remote --file=database/help-6.sql
npx wrangler d1 execute study-atlas --remote --file=database/upgrade-6.1.sql
```

新库：

```sh
npx wrangler d1 execute study-atlas --remote --file=database/init.sql
```

> 早期第三阶段预览若已建过旧 `ai_providers`（Neurons 单价列），先执行一次 `database/upgrade-6.1-preview.sql`，再执行当前 `upgrade-6.1.sql`。标准 Phase 2 升级不需要该脚本。

回滚：

- 先部署上一版 API/Web；
- 执行 `database/rollback-6.0.sql` 恢复旧 `word_book` 形状；如只回退第三阶段，执行 `database/rollback-6.1.sql` 删除 AI 表；
- 新表默认保留以保护 `word_events`/能力历史；如需物理删除，先备份后按脚本注释执行。

## 4. 已知问题

- 语境目前只有基础示例题；多条不同例句、AI 语境、易混词属于第五阶段。
- 短语 UI 是基础入口，完整短语路线/统计待后续。
- 旧 `/practice` 已补兼容镜像，写 `word_events`/`word_ability`/`word_path.state`；旧 `/training` 是工具训练，仍只写旧技能统计，不参与 L 级。
- 旧 `词义认读` 无法区分英选中/中选英，迁移统一记 `meaning_en_zh`。
- 内容不足时 L4/L5 停留在 L3 是预期行为。
- 60/75% 正确率下，25 分钟 + 10 新词的预算不足以清零全部到期；核心优先、辅助 10% 份额和积压报告是取舍，不伪造清零。
- 主浏览器套件既有失败未修复。
- AI 服务层已完成 Mock/边界测试；真实 Workers AI Binding 冒烟 BLOCKED；Analytics、真题覆盖、策略评估未做。

## 5. 下一阶段（未授权）

第三阶段：Workers AI Binding、统一 provider/budget/cache/validator/tasks/fallback、每日/小时/并发预算、缓存命中、故障降级。

第四阶段：Analytics Engine 事件、SQL 查询、采样权重、14 维分析、缓存与额度保护。

不得在本阶段未验收前提前进入第三阶段，不操作正式环境。
