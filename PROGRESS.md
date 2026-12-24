# 开发进度

- 当前阶段：第二阶段（核心学习系统与记忆调度重构）
- 当前状态：完成，待用户验收
- 第一阶段提交：`4573a0a`（文档更新 `3fd41f9`、`f422aa1`）
- 第二阶段提交：`3dbaadb`
- 第二阶段压缩包：`dist/study-atlas-phase2-2026-12-24.zip`（SHA256 见同名 `.sha256`）
- 最后更新：2026-12-24

## 已完成

1. 建立后端构建链：
   - 根 `package.json`、`package-lock.json`；
   - `ts-fsrs@6.0.1`、`esbuild@0.25.12`；
   - `scripts/build-api.mjs` 打包到 `api/_worker.js`；
   - 源码入口 `backend/index.js`，业务主体 `backend/app.js`。
2. 建立 `backend/learning/`：
   - `abilities.js`：九项能力、权重、旧键映射；
   - `reason.js`：独立正确判定原因；
   - `scheduler.js`：ts-fsrs FSRS-6 封装；
   - `mastery.js`：L0–L5、能力阶段通过；
   - `engine.js`：分能力事件处理、FSRS、跨日验证、兼容镜像；
   - `forms.js`：规则词形、不规则词形、lemma 候选。
3. 新增 D1 增量迁移 `database/upgrade-6.0.sql`：
   - `word_ability`、`word_meta`、`word_events`、`learning_sessions`、`learner_settings`；
   - `phrases`、`phrase_ability`、`word_forms`、`word_contexts`、`vocabulary_occurrences`；
   - `word_book` 扩展 `mastery`，新增 `v_ai_words_smart`、`v_ability_due`、`v_smart_events`；
   - 旧 state 回填只复制次数，不复制 solo/streak；
   - 旧事件回填到 `word_events`，保留原 solo；
   - 迁移可重复执行。
4. 后端接口：
   - `/folio` POST 新事件处理，支持 word/phrase、session/pass、九能力、reason、FSRS；
   - `/folio` GET 返回 `mastery` 与 `abilities`；
   - `/study/plan` 每日计划基础调度；
   - `/meta/learning` 能力目录；
   - `/skills?id&smart=1` 分能力明细；
   - `/phrases` GET/POST；`/forms` GET/POST；
   - `/study/context`、`/study/feedback` 基础语境接口。
5. 前端：
   - 默认“专升本应试”路线（初识 + 英选中 + 拼写）；
   - `session` 与 `pass`：结算页新增“新一轮复测”，90 秒后可产生独立正确；
   - 独立正确原因、L 等级、分能力明细；
   - 语境题（句中词义）基础题面；
   - 短语入口与短语练习；
   - 首页显示 `/study/plan` 计划摘要。
6. 测试：
   - 旧四组回归继续通过；
   - `tests/smart-learning.mjs`：判定、FSRS、L0–L5、短语、词形、计划、迁移；
   - `tests/fsrs-intervals.mjs`：1/3/7/30 天间隔；
   - `tests/simulate-30-days.mjs`：30 天 ×10 新词；
   - `tests/scale-learning.mjs`：100/1000/3000 词；
   - `tests/phase2-ui.py`：浏览器完整流程自然达到 L2；
   - `tests/phase1-ui.py` 继续通过。

## 数据库变化

- 新增表/视图见 `database/upgrade-6.0.sql`。
- `database/init.sql` 已同步全部 Phase 2 schema。
- 旧数据不删除、不重写；只回填新表。
- 旧普通正确不会迁移为独立正确；旧事件保留原 `solo` 标记。
- 新表可保留用于回滚；`database/rollback-6.0.sql` 恢复旧 `word_book` 形状。

## 测试结果

- PASS：`node tests/ai.mjs`、`learning.mjs`、`studio.mjs`、`folio.mjs`、`solo-reasons.mjs`、`compile-plan.mjs`。
- PASS：`node tests/smart-learning.mjs`。
- PASS：`node tests/fsrs-intervals.mjs`。
- PASS：`node tests/simulate-30-days.mjs`：10 新词/天，5 拼写/天，3 语境/天，85% 正确；30 天最高约 84–87 个待复习项，约 21–25 分钟，积压 0。
- PASS：`node tests/scale-learning.mjs`：100/1000/3000 词，计划/词库查询 16 条 SQL，本地毫秒级。
- PASS（浏览器）：`python tests/phase2-ui.py`，第一轮无独立，90 秒后新一轮达到 L2；`python tests/phase1-ui.py` 通过。
- PASS（本地 Pages）：`wrangler pages dev` 成功编译；健康、check、folio 在手动初始化的本地 D1 上 200。
- FAIL（既有）：主 `tests/browser.py` 仍有基线可复现的自定义路线/窄屏选择器失败，未作为 Phase 2 通过依据。
- BLOCKED：Cloudflare QA/正式环境部署未执行；当前主账户无 study-atlas 项目/D1。

## 已知问题

- 语境内容目前只有基础示例题；多条不同例句、AI 语境题、易混词属于第五阶段。
- 短语 UI 是基础入口；批量管理、完整短语路线、短语统计需后续完善。
- 旧 `/practice` 入口仍走旧词汇阶梯，不会写入新 `word_ability`；旧轮次仅兼容。
- `word_events` 中历史 `词义认读` 无法区分英选中/中选英，统一回填为 `meaning_en_zh`。
- L4/L5 依赖足够的语境/回忆数据；内容不足时停留在 L3 是预期行为。
- 主浏览器套件既有失败未修复。
- AI、Analytics Engine、真题覆盖、策略评估属于后续阶段。

## 后续

1. 用户验收第二阶段。
2. 第三阶段：Workers AI Binding、统一预算/缓存/降级。
3. 第四阶段：Analytics Engine、14 项分析。
4. 第五阶段：语境/易混/挖坑/真题/考试/策略/报告。
5. 第六阶段：管理界面、全量回归、交付。
