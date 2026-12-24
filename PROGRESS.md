# 开发进度

- 当前阶段：第一阶段（现有系统审查与学习判定修复）
- 当前状态：代码与测试完成，待用户验收
- 基线提交：`aa1105e`
- 第一阶段提交：`4573a0a`
- 阶段压缩包：`dist/study-atlas-phase1-2026-12-24.zip`（SHA256 见同名 `.sha256`）
- 开始前工作区：干净（`git status --short` 无输出）
- 最后更新：2026-12-24

## 已完成

1. 读取项目根目录、`api/_worker.js`、`web/` 关键脚本、`database/init.sql`、`database/upgrade-folio.sql`、`database/upgrade-studio.sql`、`tests/*.mjs`、AI 文档。
2. 确认当前架构：Pages 静态前端 + Pages Functions 高级模式单文件 + D1；无后端构建。
3. 确认当前学习判定：`/folio` POST 的 `solo` 依赖词级 `met`、`study`、同 round、90 秒间隔、非 guess/help/retry/skip。
4. 运行现有后端回归测试，全部通过。
5. 建立 `IMPLEMENTATION_PLAN.md`、`ARCHITECTURE.md`、`TEST_REPORT.md`、`PROGRESS.md`。
6. 在 `/folio` 增加服务端 `reason`、`clientReason`、响应 `reasons`；新增只读 `GET /solo-audit`。
7. 修复：
   - 未接触词的第一条练习事件不再可能被算作 solo（`fresh` → `first_exposure`）。
   - `compile5()` 不再把已学词放入 `newIds`，也不再给已学词标 `study=true`。
   - 旧 state 缺 `due` 时不再产生 NaN 到期时间。
   - 前端 reason 字符串在答错/订正失败/提示失败时不再误显示“独立正确”。
8. 前端 `sync4()` 使用服务端返回的 `reasons` 校正本地事件，回执/统计使用服务端 solo。
9. 新增测试：
   - `tests/solo-reasons.mjs`
   - `tests/compile-plan.mjs`
   - `tests/phase1-ui.py`
10. 新增 `database/diagnose-6.0.sql` 只读诊断 SQL。
11. 更新 `web/index.html` 资源版本：`folio.js?v=59`、`night.js?v=57`。
12. 修改后重跑全部后端测试，全部通过；Phase 1 UI 测试通过。

## 修改文件

- `api/_worker.js`
- `web/folio.js`
- `web/night.js`
- `web/index.html`
- `tests/README.md`
- 新增 `tests/solo-reasons.mjs`
- 新增 `tests/compile-plan.mjs`
- 新增 `tests/phase1-ui.py`
- 新增 `database/diagnose-6.0.sql`
- 新增 `IMPLEMENTATION_PLAN.md`、`ARCHITECTURE.md`、`TEST_REPORT.md`、`PROGRESS.md`
- 待新增 `HANDOFF.md`

## 数据库变化

- 第一阶段没有表结构变更、没有正式迁移、没有修改正式数据。
- 只新增只读诊断 SQL；reason 写入现有 `learning_batches.events` JSON，旧代码会忽略。
- 第二阶段再引入 `word_ability/word_events/...` 增量迁移。

## 测试结果

- PASS：`node tests/ai.mjs`、`learning.mjs`、`studio.mjs`、`folio.mjs`、`solo-reasons.mjs`、`compile-plan.mjs`。
- PASS：`python tests/phase1-ui.py`（Chrome）。
- FAIL（既有）：`python tests/browser.py`；基线 `aa1105e` 同样失败，详见 `TEST_REPORT.md`。
- BLOCKED：QA 部署；主账户无 study-atlas 项目/D1，正式账户未登录。
- NOT TESTED：FSRS 1/3/7/30 天、100/1000/3000 词性能、AI、AE（后续阶段）。

## 已知问题

- 首轮所有能力共享词级 `met` 阴影（设计问题，第二阶段 session/pass 重构）。
- `study` 仍按词/轮次标记，尚未改为按能力/首次接触（第二阶段）。
- 没有 pass 概念；1m/10m 学习步骤不能作为新 round（第二阶段）。
- “继续强化/只练薄弱项”全部 retry，永不 solo（第二阶段）。
- 非 solo 正确 180 秒 due + 词级 due 取最小值，导致到期洪泛（第二阶段 FSRS）。
- 旧 `level/streak` 与新分项状态并存（第二阶段迁移）。
- 九项能力、L0–L5、FSRS、短语/词形、真题覆盖、AI、AE 尚未实现（后续阶段）。

## 阻塞

- QA 部署：当前主账户没有项目/D1；正式账户未登录。只能本地验证。
- 主浏览器套件有既有失败；Phase 1 用 `tests/phase1-ui.py` 做针对性验证，不修改测试标准掩盖。

## 后续开发计划

1. 用户审查第一阶段；批准后才进入第二阶段。
2. 第二阶段：后端模块化/esbuild/ts-fsrs、九能力、L0–L5、session/pass、due 洪泛修复、短语/词形、增量迁移、1/3/7/30 天与规模测试。
3. 第三至第六阶段按 `IMPLEMENTATION_PLAN.md` 推进。
