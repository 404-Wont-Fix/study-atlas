# 测试报告

- 阶段：第一阶段（现有系统审查与学习判定修复）
- 环境：Windows / PowerShell 7 / Node `v24.22.1` / npm `12.2.3` / Python `3.13.0` / Playwright / Google Chrome
- 数据库：`node:sqlite` 内存库（`database/init.sql` + `database/upgrade-ai.sql`）
- 最后更新：2026-12-24

## 状态定义

- PASS：实际执行并通过。
- FAIL：实际执行但失败。
- BLOCKED：因环境、权限或入口不可用无法执行。
- NOT TESTED：尚未验证。

## 基线回归（Phase 1 开始前）

| 测试 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| AI API / 删除 | `node tests/ai.mjs` | PASS | 输出 `AI API integration checks passed`、`Deletion checks passed` |
| 旧版学习 | `node tests/learning.mjs` | PASS | 输出 `Learning suite passed` |
| 日历/词汇/工具 | `node tests/studio.mjs` | PASS | 输出 `Calendar, vocabulary, training, permissions, idempotency and deletion passed` |
| 新版词汇/统计 | `node tests/folio.mjs` | PASS | 输出 `Folio study and analytics passed` |
| 前端语法 | `node --check web/app.js` 等 | PASS | `app.js/folio.js/night.js/stage.js/insights.js/library.js` 无输出 |

## Phase 1 新增/修改后测试

| 测试 | 命令 | 结果 | 说明 |
| --- | --- | --- | --- |
| 判定理由 | `node tests/solo-reasons.mjs` | PASS | 首轮/同轮/跨轮/猜测/提示/订正/搁置/答错/首次练习/reason 审计/幂等 |
| 计划编译器 | `node tests/compile-plan.mjs` | PASS | 已学词不再进入 `newIds`，也不再带 `study=true` |
| 旧回归 | `node tests/ai.mjs/learning.mjs/studio.mjs/folio.mjs` | PASS | 修改后重跑全部通过 |
| 前端语法 | `node --check web/folio.js web/night.js` | PASS | 无输出 |
| Phase 1 UI | `python tests/phase1-ui.py` | PASS | 真实浏览器：发牌、翻牌、收牌、练习事件 `reason=skipped` 且 `solo=false` |
| 主浏览器回归 | `python tests/browser.py` | FAIL（既有） | 在基线 `aa1105e` 的独立 worktree 中同样失败；失败点为自定义路线测试与窄屏导航可见性，不是 Phase 1 改动引入。详见下方“既有失败”。 |

## 既有失败（基线可复现）

`python tests/browser.py` 在基线 `aa1105e` 和当前代码上都在同一处失败：

- 第 64 行：完成首轮后打开“自定路线”，默认范围已无新词，测试却先点“下一步”再设置范围，导致 `当前范围没有可练的词`，找不到 `nxPreview`。
- 在基线 worktree 中把测试顺序改为“先设置范围 all，再进入下一步”后，测试继续通过自定义路线、结果、统计、深色模式，最终在第 69 行窄屏导航 `nav:12` 不可见处失败；该点与 Phase 1 改动无关。
- 结论：主浏览器套件存在既有测试/响应式选择器问题；Phase 1 不修改它来“通过”，另用 `tests/phase1-ui.py` 验证本阶段实际改动。

## 环境检查

| 项目 | 结果 | 说明 |
| --- | --- | --- |
| Node 版本 | PASS | v24.22.1，支持 `node:sqlite` |
| Wrangler | PASS | 4.68.1 可用 |
| Cloudflare 登录 | BLOCKED（QA） | 当前登录主账户 `废物`，无 `study-atlas`/`api-study-atlas` Pages 项目，无 `study-atlas`/`study-atlas-qa` D1；正式账户未登录 |
| 正式环境 | BLOCKED | 未授权，不操作 |
| Playwright | PASS | Chrome 可启动；Playwright 自带 Chromium 未安装，使用 `CHROMIUM` 指向本机 Chrome |

## 未验证事项

- QA 部署与真实 Cloudflare 环境验证：BLOCKED。
- 1/3/7/30 天 FSRS 模拟、100/1000/3000 词性能：第二阶段。
- Workers AI/Analytics Engine：第三、四阶段。
- 九项能力/L0–L5/短语/词形/真题覆盖：第二、五阶段。
- 主浏览器套件的既有失败未修复；Phase 1 不通过修改测试标准掩盖。

## 数据与安全

- 未连接正式 D1，未修改正式数据。
- 未调用真实 Workers AI，未写入 Analytics Engine。
- 未创建 Cloudflare 资源。
- 未提交任何 Token/密钥。
- 未升级套餐或启用付费服务。
