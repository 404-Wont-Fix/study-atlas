> **当前版本 6.2.0-rc.1**　请先读 [升级与使用说明](RELEASE-6.2.md) 和 [本地验证结果](verification/results.txt)。以下为历史记录。正式环境未更新。

# 开发进度

- 当前阶段：第三阶段（Workers AI 后端服务与成本控制）
- 当前状态：第三阶段有条件通过；技术交底完成，待产品负责人审阅
- 第一阶段提交：`4573a0a`（文档更新 `3fd41f9`、`f422aa1`）
- 第二阶段提交：`4455776`；第三阶段提交：`a2a27d4`、`280259f`（费用拆分补充）
- 第二阶段压缩包：`dist/study-atlas-phase2-2026-12-25.zip`（SHA256 见同名 `.sha256`）
- 第三阶段压缩包：`dist/study-atlas-phase3-2026-12-25.zip`（SHA256 见同名 `.sha256`）
- 第三阶段技术交底：`docs/technical-handover/00-overview.md`
- 补充验证：2026-12-25 已提交；第三阶段费用拆分补充已提交 `280259f`
- 最后更新：2026-12-25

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
   - 旧 state 回填复制次数，并保留显式 `solo` 计数；普通 `good` 不转为独立；
   - 旧事件回填到 `word_events`，保留原 solo；有日期证据的 solo 跨两日可到 L3；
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
   - `session` 与 `pass`：结算页新增“新一轮复测”，90 秒后可产生独立正确；同日独立可到 L2，跨日稳定验证才到 L3；
   - 独立正确原因、L 等级、分能力明细；
   - 语境题（句中词义）基础题面；
   - 短语入口与短语练习；
   - 首页显示 `/study/plan` 计划摘要。
6. 测试：
   - 旧四组回归继续通过；
   - `tests/smart-learning.mjs`：判定、FSRS、L0–L5、短语、词形、计划、迁移；
   - `tests/fsrs-intervals.mjs`：1/3/7/30 天间隔；
   - `tests/simulate-30-days.mjs`：30 天 ×10 新词；
   - `tests/simulate-90-days.mjs`：60/75/85% 正确率，90 天；报告实际时间、完整到期复习、新词、核心/辅助积压、最久延期、掌握与保持率；
   - `tests/independent-judgment.mjs`：同日 L2、跨日 L3、订正与薄弱入口判定；
   - `tests/legacy-migration.mjs`：历史普通正确/有证据独立正确/仅计数状态；
   - `tests/entry-consistency.mjs`：旧 `/practice` 与新 `/folio` 写入同一能力/事件状态；
   - `tests/scale-learning.mjs`：100/1000/3000 词；
   - `tests/phase2-ui.py`：浏览器完整流程自然达到 L2；
   - `tests/phase1-ui.py` 继续通过。

## 数据库变化

- 新增表/视图见 `database/upgrade-6.0.sql`。
- `database/init.sql` 已同步全部 Phase 2 schema。
- 旧数据不删除、不重写；只回填新表。
- 旧普通正确不会迁移为独立正确；显式 legacy `solo` 计数保留为弱证据（最多 L2），有日期/事件证据的 solo 才可参与 L3。
- 新表可保留用于回滚；`database/rollback-6.0.sql` 恢复旧 `word_book` 形状。
- 旧 `/practice` 现在同时写入 `word_events`、`word_ability`、`word_path.state` 和版本号，避免新旧入口长期分叉。

## 补充验证（2026-12-25）

- 同日独立条件：可达到 L2；同日第二次独立仍为 L2，`solo_days=1`；跨日独立后才到 L3。
- 90 天预算调度（10 新词/天，5 拼写 + 3 语境/天，25 分钟预算）：
  - 60%：实际平均 23.97 / 最长 24.97 分钟；完整到期复习平均 86.6 / 最长 187.4 分钟；到期均值 399.7、最高 873；核心 due/安排/积压 247.2/79.7/167.5；辅助 152.5/11/141.5；最久延期 all/core/aux 22/10/22 天；L0–L5 = 0/88/245/443/124/0；reviewed/all 保持率 0.873/0.753，目标占比 53.8%。
  - 75%：实际平均 23.61 / 最长 24.98 分钟；完整到期复习平均 46.9 / 最长 104.4 分钟；到期均值 203.9、最高 446；核心 103.6/70.4/33.1；辅助 100.4/12.4/87.9；最久延期 18/6/18 天；L0–L5 = 0/24/73/590/213/0；保持率 0.924/0.848，目标占比 78.9%。
  - 85%：实际平均 22.52 / 最长 24.98 分钟；完整到期复习平均 20.1 / 最长 41 分钟；到期均值 93.8、最高 186；核心 63.9/55.8/8；辅助 30/16.9/13.1；最久延期 6/5/6 天；L0–L5 = 0/14/47/590/249/0；保持率 0.943/0.911，目标占比 90.7%。
  - 实际时间包含新词；完整到期复习量不含新词。60/75% 核心或辅助积压无法在 25 分钟 + 10 新词下清零，报告取舍，不伪造通过。60% 主要原因是核心 due 超量、24 小时内短期重排、同词多能力 due；辅助保留 10% 时间份额只防止饥饿，不能解决核心超载。
  - 耗时是模拟估算：新卡 50 秒，英选中 8 秒、拼写 15 秒、句中词义 20 秒；L5 为 0 因为本次模拟没有独立回忆/听写。
- 旧 `/practice` 正确盲拼按旧 `solo` 条件保留独立证据；新 `/folio` 继续写同一 `word_ability`/`word_events`，两入口状态一致。
- 迁移测试：普通正确 `good=3, solo=0` → 仍 L1；有两条跨日 solo 事件 → L3；只有 legacy solo 计数、无日期证据 → L2，不冒充 L3。

## 每日预算调度（2026-12-25）

- `backend/learning/plan.js`：默认每日 10 新词（用户可设 0–100）；默认 25 分钟预算（5–180 可调）；FSRS due 与每日任务分离。
- 专升本核心能力（英选中、中选英、语境）优先；独立回忆与拼写/听写/听音/拼读归辅助，保留 10% 时间份额；按过期天数、遗忘风险、weak/lapses、exam_weight 动态评分；每个词每核心/辅助桶最多一个任务，避免重复题。
- `/study/plan` GET 返回 items、budget、new、due（core/aux 积压、oldest、fullDue）、deferred；POST `/study/plan` 可调整 `dailyMinutes`/`dailyNew`，新词 0–100（0 表示只复习）。
- 前端首页新增“按今日计划开始”，计划预排不自动追加复测；设置面板增加每日分钟预算。
## 第二阶段补充调整（进入第三阶段前，2026-12-25）

- 专升本 `exam` 挡位核心能力改为英选中、中选英、语境；独立回忆、拼写、听写、听音、拼读转为辅助，`plan.js` 使用 `ABILITY_PROFILES.exam`；其他挡位保留扩展入口。
- 每日新词默认 10，允许 0–100；0 表示只复习；设置面板提供 0/5/10/15/20/30/50 快捷项与自定义输入。
- 单用户可以跨设备同步：学习数据全局、个人设置写回 `learner_settings` 单例；Token 轮换不清除学习数据或设置。`learner_settings_user` 仅保留为旧迁移兼容表，不再作为当前账户体系。
- 当天改目标时按已完成新词扣减；词库不足报告 `shortfall`，时间不足报告 `requiredMinutes/insufficient`，不降低目标、不重置进度。
- 测试：`tests/plan-targets.mjs` 覆盖 0/5/10/20/50/100、0 只复习和旧 Owner 配置保留；`docs/personalization-audit.md` 记录单用户定位与硬编码审计。
## 第三阶段 · Workers AI 服务层（2026-12-25）

- 官方资料核对：免费 10,000 Neurons/UTC 日、Paid $0.011/1k、Text Generation 300 rpm；默认模型 `@cf/qwen/qwen3.8-27b`；记录见 `docs/phase3-ai-research.md`。
- 统一服务：`backend/ai/models.js`、`tasks.js`、`providers.js`、`crypto.js`、`service.js`；只有服务层触发模型，支持多服务商。
- 单用户应用级预算 `appDailyNeurons`（默认 7,000）；UTC 日切、调用数、并发、预留/结算、超时保守结算；已取消多用户额度分配。支持 OpenAI Compatible 第三方服务商、加密 Key、模型列表/测试连接/默认切换；Gemini 原生预留，Anthropic 不支持。
- 第三方费用独立：新增 `ai_cost_budget`、`ai_cost_usage`；按服务商币种（USD/CNY/EUR/JPY/HKD）、输入/输出/缓存单价和每日费用上限独立预留与结算，不占用 Workers Neurons。`/ai-service/status` 返回当前服务商当日/累计 Token、缓存命中、费用和预算。
- 价格安全：删除未验证的 100,000/300,000 默认估算；价格未知显示 `unknown` 并禁止付费调用；零价免费接口必须 `freeConfirmed`，否则每日费用上限为 0 时拒绝启用。缓存价缺省按输入价；兼容 `cached_tokens`、`prompt_tokens_details.cached_tokens`、`prompt_cache_hit_tokens`。
- 安全：Base URL 仅 HTTPS，拒绝本机、内网、保留地址，手动拦截重定向，避免 SSRF 和 API Key 泄露；Key 轮换只替换密文，保留服务商与预算数据。
- 缓存/去重：`ai_cache`、`ai_requests`；缓存命中不调用模型，pending 重复请求直接降级。
- 权限：`AI_ENABLED=false` 默认关闭；配置接口仅 Owner Token 可修改；Token 轮换不清除设置或 AI 服务商数据。
- 边界：AI 不判分、不写掌握、不改 FSRS/权限；所有失败返回 degraded，不阻断基础学习。
- 迁移：`database/upgrade-6.1.sql`，回滚 `database/rollback-6.1.sql`；Mock 测试 `tests/ai-service.mjs`、`tests/ai-providers.mjs`、`tests/phase3-migration.mjs`。真实绑定冒烟因无 QA Binding 标记 BLOCKED。

## 测试结果

- PASS：`node tests/ai.mjs`、`learning.mjs`、`studio.mjs`、`folio.mjs`、`solo-reasons.mjs`、`compile-plan.mjs`。
- PASS：`node tests/smart-learning.mjs`。
- PASS：`node tests/fsrs-intervals.mjs`。
- PASS：`node tests/simulate-30-days.mjs`：10 新词/天，5 拼写/天，3 语境/天，85% 正确；30 天最高约 84–87 个待复习项，约 21–25 分钟，积压 0。
- PASS：`node tests/scale-learning.mjs`：100/1000/3000 词，计划/词库查询共 15 条 SQL，本地毫秒级。
- PASS：`node tests/simulate-90-days.mjs`：三档正确率、90 天、实际时间/完整到期/核心辅助积压/延期/掌握/保持率。
- PASS：`node tests/plan-scheduler.mjs`：预算、新词目标、核心优先、辅助延后、due 不改。`plan-targets.mjs` 覆盖 0/5/10/20/50/100 与旧配置。`ai-service.mjs` 覆盖 Workers 预算/缓存/并发/降级；`ai-providers.mjs` 覆盖成本预算隔离、未知/免费价格、Key 轮换、SSRF/重定向、模型/切换；`phase3-migration.mjs` 覆盖增量建表和新计价字段。
- PASS：`node tests/independent-judgment.mjs`、`legacy-migration.mjs`、`entry-consistency.mjs`。
- PASS（浏览器）：`python tests/phase2-ui.py`，第一轮无独立，90 秒后新一轮达到 L2；`python tests/phase2-weak-ui.py`，薄弱入口在真实间隔后产生独立；`python tests/phase2-plan-ui.py`，从调度计划进入发牌；`python tests/phase1-ui.py` 通过。
- PASS（本地 Pages）：`wrangler pages dev` 成功编译；健康、check、folio 在手动初始化的本地 D1 上 200。
- FAIL（既有）：主 `tests/browser.py` 仍有基线可复现的自定义路线/窄屏选择器失败，未作为 Phase 2 通过依据。
- BLOCKED：Cloudflare QA/正式环境部署未执行；当前主账户无 study-atlas 项目/D1。

## 已知问题

- 60%/75% 正确率下 25 分钟 + 默认 10 新词的预算不足以清零到期量；系统选择优先核心、保留 10% 辅助份额并报告积压/延期/保持率取舍，不修改 FSRS due 或记忆稳定性。
- 语境内容目前只有基础示例题；多条不同例句、AI 语境题、易混词属于第五阶段。
- 短语 UI 是基础入口；批量管理、完整短语路线、短语统计需后续完善。
- 旧 `/practice` 已补兼容镜像；旧 `/training` 的工具训练仍只写 `learning_batches`/旧技能统计，不参与新 L 级判定（它是训练工具，不是词汇学习入口）。
- `word_events` 中历史 `词义认读` 无法区分英选中/中选英，统一回填为 `meaning_en_zh`。
- L4/L5 依赖足够的语境/回忆数据；内容不足时停留在 L3 是预期行为。
- 主浏览器套件既有失败未修复。
- AI 服务层已完成 Mock/边界测试；真实 Workers AI 绑定冒烟未执行（没有 QA Binding，未操作正式环境）；Analytics Engine、真题覆盖、策略评估属于后续阶段。

## 后续

1. 用户验收第二阶段。
2. 第三阶段：Workers AI Binding、统一预算/缓存/降级。
3. 第四阶段：Analytics Engine、14 项分析。
4. 第五阶段：语境/易混/挖坑/真题/考试/策略/报告。
5. 第六阶段：管理界面、全量回归、交付。
