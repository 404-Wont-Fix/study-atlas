# 测试报告

- 阶段：第二阶段（核心学习系统与记忆调度重构）
- 环境：Windows / PowerShell 7 / Node `v24.22.1` / npm `12.2.3` / Python `3.13.0` / Playwright / Google Chrome / wrangler `4.68.1`
- 数据库：`node:sqlite` 内存库；本地 D1（`wrangler d1 execute --local` / `wrangler pages dev`）
- 最后更新：2026-12-24

## 状态定义

- PASS：实际执行并通过。
- FAIL：实际执行但失败。
- BLOCKED：因环境、权限或入口不可用无法执行。
- NOT TESTED：尚未验证。

## 构建

| 检查 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| 后端 bundle | `npm run build:api` | PASS | esbuild 生成 `api/_worker.js`，约 230 KB |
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
| 规模性能 | `node tests/scale-learning.mjs` | PASS | 100/1000/3000 词；计划/词库各 16 条 SQL；本地毫秒级 |

## 浏览器

| 测试 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| Phase 1 UI | `python tests/phase1-ui.py` | PASS | 发牌、翻牌、原因记录 |
| Phase 2 UI | `python tests/phase2-ui.py` | PASS | 第一轮无独立；90 秒后新一轮自适应回到核心词义，达到 L2 |
| 短语 UI | `python tests/phase2-phrase-ui.py` | PASS | 词库短语入口、短语独立练习、事件 `entryType=phrase` |
| 主浏览器套件 | `python tests/browser.py` | FAIL（既有） | 基线 `aa1105e` 同样失败；自定义路线测试顺序与窄屏导航选择器问题，不冒充 Phase 2 通过 |

## 数据库迁移

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| 旧库迁移 | PASS | 基线 `init.sql` + `upgrade-ai.sql` + `upgrade-folio.sql` 后执行 `upgrade-6.0.sql`；次数回填，`solo/streak` 保持 0，`mastery=L1` |
| 迁移重复执行 | PASS | 连续执行两次不重复、不覆盖新进度 |
| 新库 init | PASS | `database/init.sql` 在 Node SQLite 与本地 D1 成功执行 |
| 本地 D1 迁移 | PASS | `wrangler d1 execute --local` 成功；修复了本地/生产 D1 复合 SELECT 上限问题（9 项 UNION ALL 改为 9 条 INSERT） |
| 回滚 | PASS（脚本/审查） | `database/rollback-6.0.sql` 恢复旧 `word_book`；新表保留以保护事件 |

## 本地 Pages

| 检查 | 结果 | 说明 |
| --- | --- | --- |
| `wrangler pages dev api` | PASS | Worker 编译成功，`/api/health` 200 |
| 本地 D1 绑定 | PASS | 手动初始化本地 D1 后 `/api/check`、`/api/folio` 200 |
| 云端 QA/正式 | BLOCKED | 当前主账户没有 study-atlas Pages 项目/D1；未操作正式环境 |

## 未验证事项

- Cloudflare QA/正式环境部署与真实 D1 迁移：BLOCKED。
- Workers AI、Analytics Engine：第三/四阶段。
- 真题覆盖、真实考试评估、策略评估：第五阶段。
- 主浏览器套件的既有失败未修复。
- 旧 `/practice` 旧阶梯与新能力表的联动未做（旧轮次仅兼容）。

## 数据与安全

- 未连接正式 D1，未修改正式数据。
- 未调用真实 Workers AI，未写入 Analytics Engine。
- 未创建 Cloudflare 资源。
- 未提交 Token/密钥。
- 本地 D1 文件位于 `.wrangler/`（已忽略），未纳入源码。
