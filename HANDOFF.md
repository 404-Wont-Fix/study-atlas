# 第二阶段交接说明

- 项目：study-atlas（拾页）
- 阶段：第二阶段（核心学习系统与记忆调度重构）
- 状态：完成，待用户验收
- 第二阶段提交：`3dbaadb`
- 第二阶段压缩包：`dist/study-atlas-phase2-2026-12-24.zip`（SHA256 见同名 `.sha256`）
- 授权边界：只完成第二阶段；未进入 Workers AI/Analytics Engine，未操作正式环境
- 最后更新：2026-12-24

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
- `backend/learning/forms.js`：规则/不规则词形、lemma 候选。
- `backend/app.js`：新增/改造 `/folio`、`/study/plan`、`/meta/learning`、`/skills?smart=1`、`/phrases`、`/forms`、`/study/context`、`/study/feedback`。
- `/folio` POST 用 JSON 批量写 `word_ability`、`phrase_ability`、`word_events`、`word_meta`、`word_path`、`learning_sessions`，保持 receipt 幂等。

### 前端

- 默认“专升本应试”路线：初识 + 英选中 + 拼写；完整学习/听力/语境路线仍可自选。
- 结算页“新一轮复测”生成新 pass，建议间隔 90 秒以上；服务端按 reason 判定独立。
- `nextSkill` 在核心词义未独立前强制英选中，避免先练冷门能力。
- 词库显示 L 等级和九项能力；短语入口/短语练习；语境题基础展示；首页显示 `/study/plan` 摘要。
- 资源版本已提升。

### 数据库

- 新增 `database/upgrade-6.0.sql`、`database/rollback-6.0.sql`、`database/help-6.sql`；
- `database/init.sql` 同步全部 Phase 2 schema 和 AI help；
- 新表：`word_ability`、`word_meta`、`word_events`、`learning_sessions`、`learner_settings`、`phrases`、`phrase_ability`、`word_forms`、`word_contexts`、`vocabulary_occurrences`；
- 旧 state 只回填次数，不复制 solo/streak；旧普通正确不变成独立；
- 迁移可重复执行；D1 复合 SELECT 上限问题已修复（9 个 UNION ALL 改为 9 条 INSERT）。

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
node tests/scale-learning.mjs
```

PASS（浏览器）：

```powershell
$env:CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'
python tests/phase1-ui.py
python tests/phase2-ui.py
python tests/phase2-phrase-ui.py
```

- Phase 2 UI：第一轮 15 个事件全部非独立；90 秒后新一轮回到核心词义，达到 L2。
- Phrase UI：词库短语入口、独立练习、`entryType=phrase` 正确。
- 30 天模拟：10 新词/天 + 5 拼写/天 + 3 语境/天，85% 正确；最高约 84 个待复习项、约 25 分钟、积压 0。
- 100/1000/3000 词：计划/词库各 16 条 SQL，本地毫秒级。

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
```

新库：

```sh
npx wrangler d1 execute study-atlas --remote --file=database/init.sql
```

回滚：

- 先部署上一版 API/Web；
- 执行 `database/rollback-6.0.sql` 恢复旧 `word_book` 形状；
- 新表默认保留以保护 `word_events`/能力历史；如需物理删除，先备份后按脚本注释执行。

## 4. 已知问题

- 语境目前只有基础示例题；多条不同例句、AI 语境、易混词属于第五阶段。
- 短语 UI 是基础入口，完整短语路线/统计待后续。
- 旧 `/practice` 仍走旧阶梯，不写新 `word_ability`；旧轮次仅兼容。
- 旧 `词义认读` 无法区分英选中/中选英，迁移统一记 `meaning_en_zh`。
- 内容不足时 L4/L5 停留在 L3 是预期行为。
- 主浏览器套件既有失败未修复。
- AI、Analytics、真题覆盖、策略评估未做。

## 5. 下一阶段（未授权）

第三阶段：Workers AI Binding、统一 provider/budget/cache/validator/tasks/fallback、每日/小时/并发预算、缓存命中、故障降级。

第四阶段：Analytics Engine 事件、SQL 查询、采样权重、14 维分析、缓存与额度保护。

不得在本阶段未验收前提前进入第三阶段，不操作正式环境。
