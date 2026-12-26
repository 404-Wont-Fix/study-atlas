# 拾页 Study Atlas 技术交底 · 总览

- 交底日期：2026-12-25
- 审查对象：当前工作区 `E:\GitHub\study-atlas`
- 审查基线：`a4d6320`（本地 `main`；开始审查时工作区干净）
- 应用版本：`package.json` 为 `6.1.0-phase3`；`api/health` 仍返回旧字符串 `6.0-phase2`
- 合同边界：第三阶段为有条件通过；本轮只做源码审查、技术分析、本地验证和文档整理，不进入第四阶段实际开发，不进入第五阶段，不操作正式环境
- 状态标记：
  - `[已实现]`：当前源码有实现
  - `[已测试]`：本轮或既有测试实际执行通过
  - `[已实现未验证]`：源码存在，但没有真实环境/端到端证据
  - `[未实现]`：当前源码没有实现
  - `[建议]`：分析建议，不是现有需求或承诺
  - `[无法确认]`：缺少访问条件或原始材料，不能下结论

## 一页结论

1. **本地代码与远端仓库不等价**：本地 `main` 在 `a4d6320`，比 `origin/main` 的 `aa1105e` 多 14 个提交；GitHub 远端仍是第一阶段前的基线。当前生产部署版本无法从仓库确认，本轮未访问生产。
2. **三阶段代码已完成，但第三阶段是“后端 API 完成、前端未接入”**：Workers AI/第三方服务商管理只有 `/ai-service/*` 接口，网页端没有服务商管理页；基础学习/试卷流程不依赖它。
3. **学习内核是真实的 FSRS-6 + 能力级状态**：每个 `word_id × ability × form` 独立一行 `word_ability`；FSRS 只负责 due，L0–L5 由 `mastery.js` 另算；本轮用真实 Worker/D1 内存链路跑了示例并从 L1 演进到 L3，见 `03-learning-engine.md`。
4. **数据层有 45 张表、21 个视图、35 个触发器**；`word_events` 是详细事件，`learning_batches` 是旧兼容/统计 JSON 镜像。两者目前都被写入，统计主要读镜像，存在口径不一致风险。
5. **已确认一个费用聚合缺陷**：同一服务商先以 USD 记账、后改为 CNY 后，`/ai-service/status` 会把两种币种的历史 `cost` 直接相加，并统一标为当前币种。`ai_cost_usage` 每行币种是正确的，聚合不正确。正式启用第三方付费前必须修复。
6. **原始“14 项分析”的逐项定义没有保存在当前仓库**。当前只能找到 `AE01–AE15` 要求和“14 项分析”的数量标签；不能把推测冒充原始需求。`06-analytics-research.md` 给出“重建建议”，并明确标注为建议。
7. **既有主浏览器基线仍失败**：`python tests/browser.py` 在本轮复现失败，位置是测试脚本假设每道题都有 `q.opts`；当题型切换为输入/拼写时抛 `Cannot read properties of undefined (reading 'findIndex')`。5 个阶段 UI 测试全部通过，但主基线不能声明已修复。
8. **真实 Workers AI Binding 冒烟仍 BLOCKED**：仓库没有 `wrangler.toml`、账户/项目 ID 或已验证的 QA Binding；不能用 Mock 代替真实绑定。

## 交付文档

| 文件 | 内容 |
| --- | --- |
| `01-project-overview.md` | 版本、技术栈、目录、调用关系、资源、流程、阶段边界 |
| `02-database.md` | 全部表、主键/索引、关系、读写、权威性、迁移与风险、ER 图 |
| `03-learning-engine.md` | FSRS-6 参数、流程、能力、状态、评分、计划、会话、真实示例 |
| `04-ai-service.md` | AI 调用链、模型、预算、缓存、校验、安全、验收证据与限制 |
| `05-frontend.md` | 页面与导航、状态管理、样式、响应式、记单词全流程、截图 |
| `06-analytics-research.md` | 现有统计、缺失记录、AE 职责、事件规范、官方限制与成本 |
| `07-gamification-research.md` | 六种玩法所需数据、能力映射、确定性题目与实施前置条件 |
| `08-technical-debt.md` | 按 P0–P3 分级的问题、位置、影响与处理建议 |
| `09-engineering-opinion.md` | 工程负责人独立意见与对开发顺序的不同意见 |
| `assets/` | 本轮在本地真实运行界面截取的 20 张测试数据截图 |

## 当前验证摘要

| 验证 | 结果 | 说明 |
| --- | --- | --- |
| `npm run build:api` | PASS | 生成 `api/_worker.js`，约 289 KB |
| `node --check api/_worker.js` | PASS | 无语法错误 |
| 19 个 Node 测试脚本 | PASS | 包括学习、迁移、AI Mock、计划、规模、90 天模拟 |
| 5 个阶段浏览器测试 | PASS | phase1、phase2、weak、phrase、plan |
| `python tests/browser.py` | FAIL（既有） | 输入型题目的旧选择器假设失效；不是产品白屏 |
| 真实 Workers AI Binding | BLOCKED | 无 QA Binding/部署权限，未操作正式环境 |
| Cloudflare QA/正式部署 | BLOCKED | 未登录、未操作；不声称生产状态 |

## 本轮截图

全部截图来自 `tests/fixture.mjs` 的本地真实静态页面 + 内存 D1 工作流，使用 Chrome/Playwright 在 1440×900（另含 390×844 移动端）截取；不是设计稿。截图中的学习内容是为演示生成的测试数据。

- `assets/01-dashboard.png`：学习桌首页
- `assets/02-word-home.png`：记单词首页
- `assets/03-deal-front.png`、`04-deal-back.png`：初识发牌正反面
- `assets/05-meaning-en-zh.png`、`05-meaning-zh-en.png`：英选中/中选英
- `assets/05-spelling.png`、`05-recall.png`、`05-audio-word.png`、`05-audio-meaning.png`、`05-dictation.png`、`05-context.png`、`05-phonics.png`：其余题型
- `assets/06-receipt.png`：学习结算
- `assets/07-stats.png`：学习统计
- `assets/08-calendar.png`：学习日历
- `assets/09-settings.png`、`10-settings-ai.png`：全局设置与 AI 接入设置
- `assets/11-dashboard-mobile.png`、`12-word-home-mobile.png`：移动端

## 重要边界

- 本文档中的“生产”只指仓库/文档描述的目标部署形态；本轮没有读取生产 D1、没有调用生产 API、没有修改 Cloudflare 资源。
- 没有输出真实 Token、API Key、密码或加密主密钥。`tests/fixture.mjs` 的 Token 是运行时随机测试值，未写入文档。
- 第三方价格、Workers AI 价格和 Analytics Engine 限制均以官方文档核实日期为准；具体价格会变化，部署前应重新核对。
