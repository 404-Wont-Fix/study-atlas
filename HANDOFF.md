# 第一阶段交接说明

- 项目：study-atlas（拾页）
- 基线提交：`aa1105e`
- 第一阶段提交：`4573a0a`
- 阶段：第一阶段（现有系统审查与学习判定修复）
- 状态：完成，待用户验收
- 授权边界：只完成第一阶段；未进入第二阶段，未实现 FSRS/九能力/短语/词形/真题/AI/AE
- 最后更新：2026-12-24

## 1. 本阶段目标

1. 审查最新源码与数据流。
2. 建立回归基线。
3. 复现或解释“85 次作答、69 次正确、0 次独立”。
4. 建立可追踪判定原因。
5. 修复已验证的现有机制 Bug。
6. 保证历史数据、其他学科、试卷和旧接口不回归。

## 2. 结论：根因

不是秒/毫秒混用，也不是服务端完全失效。`tests/folio.mjs` 已证明跨轮 90 秒后能 solo。真实原因是结构性的：

1. 词级 `w.met` 让首轮所有能力被 `at-met<90` 挡住。
2. `study` 按词标记，首轮所有阶段都不计独立。
3. 初识与练习共用 round，同轮永不独立；1m/10m 学习步骤没有作为新 pass 引导。
4. “继续强化/只练薄弱项”全部 `retry=true`，永不 solo。
5. 非 solo 正确写 `due=now+180s`，词级 due 取所有能力最小值，导致 112 词集中到期。
6. 旧 `level/streak` 与新分项状态并存，语义容易混淆。
7. 事件没有 reason，无法区分原因。

第一阶段只修复了其中可安全修复的程序 Bug；第 1–3、5、6 条属于第二阶段结构改造，未在本阶段动刀。

## 3. 本阶段实际修改

### 后端 `api/_worker.js`

- 新增 `soloReason()`，统一服务端 reason：
  - `first_exposure / skipped / corrected / retry / guessed / hinted / incorrect / same_round / too_soon / independent_correct`
- `solo = ok && reason === 'independent_correct'`。
- 首次接触词的第一条练习事件不再可能 solo。
- 事件写入 `reason`、`clientReason`、`reasonLabel`。
- `POST /folio` 响应新增 `reasons`，供前端校正本地事件。
- `done4` 返回新增 `streak/errors/recalls`，不改旧字段。
- 旧 state 缺 `due` 时过滤非有限值，避免 NaN。
- 新增 `GET /solo-audit?days=7` 只读诊断：
  - reason × kind 次数、solo、clientReason 不一致数；
  - 词库 seen/due/invalidDue；
  - word_path met/last 范围。
- 旧接口、旧事件、其他学科逻辑未改。

### 前端 `web/folio.js`

- `grade4()` 生成 `reasonCode/clientReason`，写入事件；答错/订正失败/提示失败不再误显示“独立正确”。
- `sync4()` 用服务端 `reasons` 校正本地 `history` 的 `reason/solo`。
- 回执/统计使用服务端 solo。

### 前端 `web/night.js`

- `compile5()` 的 `newIds` 只包含 `!seen` 词；已学词不再被重新发牌或标 `study=true`。
- 修复自定义“初识”路线把已学词当新词的问题。

### 资源版本

- `web/index.html`：`folio.js?v=59`、`night.js?v=57`。

### 测试与诊断

- 新增 `tests/solo-reasons.mjs`。
- 新增 `tests/compile-plan.mjs`。
- 新增 `tests/phase1-ui.py`。
- 新增 `database/diagnose-6.0.sql`（只读）。
- `tests/README.md` 增加新测试命令。

### 文档

- `IMPLEMENTATION_PLAN.md`：全部需求、编号、六阶段、验收、风险、回滚。
- `ARCHITECTURE.md`：当前架构 + 目标架构 + 已知问题。
- `PROGRESS.md`：阶段进度、文件、测试、阻塞、后续。
- `TEST_REPORT.md`：基线/新增测试结果、既有失败、未验证事项。
- `HANDOFF.md`：本文件。

## 4. 数据库

- 第一阶段**没有表结构变更**，没有正式迁移，没有修改正式数据。
- reason 写入现有 `learning_batches.events` JSON；旧代码忽略。
- 新增只读 `database/diagnose-6.0.sql`。
- 第二阶段再执行 `word_ability/word_events/...` 增量迁移。

## 5. 测试结果

全部命令在项目根目录执行。

PASS：

```sh
node tests/ai.mjs
node tests/learning.mjs
node tests/studio.mjs
node tests/folio.mjs
node tests/solo-reasons.mjs
node tests/compile-plan.mjs
```

PASS（浏览器）：

```powershell
$env:CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'
python tests/phase1-ui.py
```

FAIL（既有，非本阶段引入）：

```powershell
$env:CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'
python tests/browser.py
```

- 基线 `aa1105e` 独立 worktree 同样失败。
- 失败点：自定义路线测试先点下一步再设范围；窄屏导航 `nav:12` 不可见。
- 未修改测试标准来掩盖；`tests/phase1-ui.py` 针对本阶段改动单独验证。

BLOCKED：

- QA 部署：当前登录主账户 `废物` 没有 `study-atlas`/`api-study-atlas` Pages 项目，也没有 `study-atlas`/`study-atlas-qa` D1；正式账户未登录。
- 未操作正式环境，未创建替代资源。

NOT TESTED（后续阶段）：

- FSRS 1/3/7/30 天模拟。
- 100/1000/3000 词性能。
- Workers AI / Analytics Engine。
- 九能力/L0–L5/短语/词形/真题覆盖/策略评估。
- 主浏览器套件既有失败未修复。

## 6. 如何继续第二阶段

1. 先读 `IMPLEMENTATION_PLAN.md`、`ARCHITECTURE.md`、`PROGRESS.md`、`TEST_REPORT.md`、本文件。
2. 检查 `git status` 与最近提交，确认第一阶段提交。
3. 第二阶段建议顺序：
   - 后端模块化 + esbuild + ts-fsrs 兼容性 spike；
   - 增量迁移 `word_ability/word_events/word_meta/learning_sessions/learner_settings`；
   - 九能力、reason 扩展、FSRS、L0–L5；
   - session/pass 生命周期，修复首轮 `met`/`study`/round/due 洪泛；
   - 短语/固定搭配、词形变化；
   - 1/3/7/30 天与 100/1000/3000 词测试；
   - 更新文档、提交、QA（有权限时）。
4. 不要提前做 Workers AI/Analytics/P1/P2；不要操作正式环境。

## 7. 第二阶段必须遵守

- FSRS 负责“何时复习”；L0–L5 负责“教学掌握”；不得两套调度冲突。
- 旧普通正确不得迁移为独立。
- 首次接触、同轮、猜测、提示、订正、被动接触不得冒充独立。
- 迁移只新增表/视图，不 ALTER 旧表；旧数据保留。
- 每个修复有测试；未执行不得标 PASS。
- 正式/QA 隔离；不升级套餐、不启用付费。

## 8. 回滚

- 代码：回退第一阶段提交。
- 数据：无结构变更；reason 字段旧代码忽略。
- 前端：`newIds`/reason 改动可单独回退；已保存轮次不受影响。
- 接口：`/solo-audit` 为新增只读接口，删除不影响旧功能。

## 9. 交接检查清单

- [x] 现有源码审查
- [x] 回归基线
- [x] 根因证据/复现
- [x] reason 记录
- [x] 已验证 Bug 修复
- [x] 新测试
- [x] 旧回归
- [x] 文档
- [x] Git 提交：`4573a0a`（文档更新提交见 `git log`）
- [x] 阶段压缩包：`dist/study-atlas-phase1-2026-12-24.zip`（SHA256 见同名 `.sha256`）
- [ ] 用户验收
