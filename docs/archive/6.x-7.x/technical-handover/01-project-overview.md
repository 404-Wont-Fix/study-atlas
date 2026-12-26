# 01 · 项目全貌

> 状态：`[已实现]` `[已测试]` `[已实现未验证]` `[未实现]` `[建议]` `[无法确认]` 在本文件逐项使用。审查基线 `a4d6320`。

## 1. 版本、Git、分支与工作区

| 项 | 当前事实 |
| --- | --- |
| 工作目录 | `E:\GitHub\study-atlas` |
| 分支 | `main` |
| 本地 HEAD | `a4d6320aa2398017d25060b428d12aaddb27f02a` |
| 最新功能提交 | `280259f`（第三方 AI 独立成本预算与 Base URL 安全） |
| 最新文档提交 | `a4d6320`（记录成本拆分提交与产物） |
| 远端 | `origin` = `https://github.com/404-Wont-Fix/study-atlas.git` |
| `origin/main` | `aa1105e`（仅到第一阶段前的基线） |
| 本地领先远端 | 14 个提交；远端不包含 Phase 1–3 的本地提交 |
| 开始审查时工作区 | 干净（`git status --porcelain` 无输出） |
| 应用版本 | `package.json` / `package-lock.json`：`6.1.0-phase3` |
| 协议版本 | `database/init.sql` 的 `system_meta.version = 1.0` |
| 健康接口版本 | `backend/app.js:54` 仍硬编码 `release:'6.0-phase2'`，与包版本不一致 `[已实现]`/文档债务 |
| 压缩包 | 历史产物 `dist/study-atlas-phase3-2026-12-25.zip`；本轮重新交付的压缩包见总览/根交付说明 |

结论：**本地源码是当前事实来源；远端和生产都不是**。在未取得 Cloudflare 项目访问权限前，不能把本地 `a4d6320` 说成线上版本。

## 2. 技术栈与运行环境

| 层 | 技术 | 事实 |
| --- | --- | --- |
| 前端 | 原生 HTML/CSS/JavaScript（经典 `<script>`，无框架） | `web/index.html`、`web/js/app.js` 等；无前端 npm 构建 |
| 前端富文本 | markdown-it 14.1.1、KaTeX 0.16.22、highlight.js 11.11.1 | 运行时从 jsDelivr 加载，`web/js/app.js:120-135` |
| 前端音频 | Web Speech API + 本地 MP3 | `web/js/core/media.js`、`web/js/core/sounds.js`、`web/audio/` |
| 后端 | Cloudflare Pages Functions 高级模式（Workers 运行时） | `backend/index.js` 导出 `app`；构建到 `api/_worker.js` |
| 后端语言 | JavaScript ESM，无 TypeScript | `backend/*.js` |
| 构建 | esbuild 0.25.12 | `scripts/build-api.mjs`，`platform:neutral`、`target:es2022` |
| 学习调度 | ts-fsrs 6.0.1（FSRS-6） | `package.json`；`backend/learning/scheduler.js` |
| 数据库 | Cloudflare D1（SQLite）；测试用 `node:sqlite` | `database/init.sql`；tests 内存库 |
| AI（可选） | Cloudflare Workers AI Binding `AI`，以及 OpenAI Compatible 第三方 HTTP | `backend/ai/` |
| 运行环境 | Node.js `v24.22.1`、npm `12.2.3`、Python `3.13.0`、Wrangler `4.68.1` | 本机实测 |
| 浏览器测试 | Playwright（Python）+ Google Chrome | `tests/*.py`，`CHROMIUM` 环境变量 |
| 部署目标 | 两个 Cloudflare Pages 项目 + 一个 D1；可选 Workers AI Binding | 见 README“自己部署”与 `wrangler.toml.example` |

### 依赖边界

- 生产运行时依赖只有 `ts-fsrs@6.0.1`；`esbuild` 是开发依赖。
- 测试依赖 `node:sqlite`（Node 24 内置）、Python Playwright、Chrome。
- 前端没有打包器，也没有 React/Vue/Svelte；页面更新依赖资源版本号和浏览器缓存刷新。
- CSP 在 `web/index.html` 中允许 `cdn.jsdelivr.net`、`static.cloudflareinsights.com`；富文本库若 CDN 不可用，正文保留原文并提示。

## 3. 目录与核心职责

```text
study-atlas/
├─ backend/                 后端源码（构建输入）
│  ├─ index.js              export default app
│  ├─ app.js                HTTP 路由、鉴权、CORS、D1 读写、旧接口兼容
│  ├─ learning/
│  │  ├─ abilities.js       九能力/显示名/老键映射/计划 profile
│  │  ├─ reason.js         独立正确原因枚举与判定
│  │  ├─ scheduler.js      ts-fsrs 封装、保留率、Rating
│  │  ├─ engine.js         批量事件处理、FSRS、能力状态、L0–L5、镜像
│  │  ├─ mastery.js        L0–L5 计算、标签、提示
│  │  ├─ forms.js          规则/不规则词形生成
│  │  └─ plan.js           每日预算计划、核心/辅助、积压/延期
│  └─ ai/
│     ├─ models.js         官方 Workers AI 模型价目表/允许列表
│     ├─ tasks.js          固定 prompt、输入清洗、输出 validator
│     ├─ providers.js      Workers/OpenAI Compatible/Gemini 预留、CRUD、SSRF
│     ├─ crypto.js         AES-GCM Key 加密
│     └─ service.js        预算、成本、缓存、去重、超时、降级
├─ web/                    静态前端（独立 Pages 项目）
│  ├─ index.html            外壳、CSP、启动 splash、脚本版本
│  ├─ boot.js               启动/错误兜底
│  ├─ app.js                页面路由、旧试卷/设置/词库、动作分发
│  ├─ folio.js              新词汇回合、题型场景、评分、同步
│  ├─ night.js              夜航首页、路线规划、计划编译
│  ├─ stage.js              发牌/结算/音效粒子
│  ├─ library.js            本机回合持久化、词库/短语/批量
│  ├─ quiz.js               听音/拼写工具小测
│  ├─ refine.js             音色、朗读、跟读、智能开始
│  ├─ insights.js           学习统计页面
│  ├─ calendar.js           学习日历、考试计划、打卡
│  ├─ studio.js             学习工具、训练同步、计时
│  ├─ media.js/sounds.js    语音与音效/教学词典
│  ├─ scratch.js            Canvas 草稿纸
│  ├─ style.css/…           主题、页面、响应式
│  └─ ai/study-atlas/       AI 使用目录（Markdown、SKILL、references）
├─ database/
│  ├─ init.sql              新库完整 schema + seed
│  ├─ upgrade-*.sql         历史增量迁移
│  ├─ rollback-*.sql        可选回滚/保留数据
│  └─ diagnose-6.0.sql      诊断查询
├─ api/
│  ├─ _worker.js            esbuild 产物（Pages 高级模式）
│  └─ index.html            非业务静态页；内容为一次 API 域名错误页快照（见 08）
├─ tests/                   Node 内存 D1 测试 + Python Playwright
├─ docs/                    阶段研究/审计/本交底
├─ scripts/build-api.mjs    esbuild 脚本
├─ web/ai/study-atlas/      AI 直连/Cloudflare 插件使用说明
├─ package.json             Node 版本、构建/测试脚本、依赖
├─ wrangler.toml.example    QA/部署示例，不是真实配置
└─ README.md               用户、部署、升级说明
```

### 文件规模（本轮实测）

| 文件 | 大小 | 备注 |
| --- | ---: | --- |
| `api/_worker.js` | 约 289 KB | 构建产物，约 296,178 bytes |
| `backend/app.js` | 69 KB | 单文件路由/业务，明显偏大 |
| `web/js/app.js` | 95 KB | 单文件页面/动作，最大前端文件 |
| `web/css/style.css` | 58 KB | 主题与页面样式 |
| `web/js/learning/night.js` | 26 KB | 词汇计划/编译 |
| `web/js/learning/folio.js` | 22 KB | 词汇回合 |
| `web/phrase/…` | — | 短语仍由 app.js/library.js 承载 |
| `web/audio` | 0.52 MB / 74 个文件 | 本地发音音频 |

## 4. 调用关系

```mermaid
flowchart LR
  B[浏览器 web/] -->|HTTPS Bearer sy1_| API[Pages Function api/_worker.js]
  A[外部 AI / ChatGPT] -->|Cloudflare 插件 或 Bearer sai_| API
  API --> D1[(Cloudflare D1 DB)]
  API -->|可选 env.AI.run| WAI[Workers AI]
  API -->|可选 HTTPS| P[第三方 OpenAI Compatible]
  API -->|可选 Analytics SQL / binding| AE[Analytics Engine（未接入）]
  B -->|localStorage/IndexedDB| LS[本机回合/草稿/设置]
  B -->|/api/ai 指令复制| A
```

- 浏览器只访问自己的 API 根地址；API 根地址在 `web/js/app.js:2` 默认值中，自部署需替换。
- 浏览器用 `sy1_` Owner Token；外部 AI 用 `sai_` 独立 Token；两者在 `backend/app.js:58-75` 分开校验。
- D1 是业务权威数据；浏览器 IndexedDB `study.connection.v1` 保存 URL/Token，localStorage 保存词汇回合、偏好、草稿索引；`web/js/app.js:11-19`。
- AI 服务不直接写学习记录；只有外部 AI 通过 `/api/ai/publish` 写试卷，属于旧题库通道。

## 5. Cloudflare 资源、Binding、环境变量

> 仓库只有 `wrangler.toml.example`，没有真实 `wrangler.toml`、账户 ID、项目 ID、D1 ID 或密钥。下面是代码/文档声明的资源，**不是已验证的生产清单**。

| 资源/Binding | 名称 | 用途 | 代码位置 | 状态 |
| --- | --- | --- | --- | --- |
| D1 | `DB` | 所有业务数据的权威库，库名文档为 `study-atlas` | `backend/app.js:45` | `[已实现]`，本地测试使用内存 D1 |
| Pages 前端 | `web` 输出目录 | 静态学习桌、AI 文档、音频 | README 部署章节 | `[已实现未验证]` |
| Pages 后端 | `api` 输出目录 | 高级模式 Worker，构建为 `_worker.js` | README、`scripts/build-api.mjs` | `[已实现未验证]` |
| Workers AI | `AI` | `env.AI.run(model, payload)` | `backend/ai/providers.js:290` | `[已实现未验证]`；本地 Mock |
| 环境变量 | `TOKEN` | Owner Token，必须 `sy1_` 开头 | `backend/app.js:68-74` | `[已实现]` |
| 环境变量 | `ORIGIN` | 允许的跨域前端来源，逗号分隔 | `backend/app.js:48-50` | `[已实现]` |
| 环境变量 | `AI_ENABLED` | AI 环境总开关，必须字符串 `true` | `backend/ai/service.js:52` | `[已实现]` |
| Secret | `AI_SECRET` | 第三方 Key AES-GCM 派生密钥，至少 16 字符 | `backend/ai/crypto.js` | `[已实现]` |
| Analytics Engine | `ANALYTICS`（计划名） | Phase 4 事件写入/查询 | 尚未出现在代码/Binding | `[未实现]` |
| KV / R2 / Durable Objects / Queues / Cron | 无 | 当前代码未使用 | — | `[未实现]` |
| 自定义域名 | `study.tianjiaji.top`、`api-study.tianjiaji.top`；README 还列 `study-atlas.pages.dev`、`api-study-atlas.pages.dev` | 前端/API | `web/js/app.js:2`、README | `[无法确认]` 实际 DNS/绑定 |

- `AI_SECRET` 不是 Worker 的 `TOKEN`；没有 `AI_SECRET` 时第三方 Key 保存会返回 503。
- `AI_ENABLED=true` 只是环境开关，还需要 `ai_config.enabled=true`；两者都满足才 `isAIReady`。
- 本地 `wrangler pages dev` 需要另行绑定 D1，仓库未提交本地 D1 ID；本轮未执行云端部署。

## 6. 本地开发、测试、构建、部署、迁移

### 本地开发/构建

```sh
# 安装（Node 24）
npm ci
# 后端构建：把 backend/index.js 打包成 api/_worker.js
npm run build:api
node --check api/_worker.js
# 前端不需要构建；用任意 HTTPS 静态服务器或 Pages 本地模式
```

- `web/index.html` 通过资源版本参数 `?v=...` 更新缓存；修改前端后需要更新对应版本号，避免浏览器旧缓存。
- `scripts/build-api.mjs` 无外链依赖，esbuild bundle 不包含 Node 内置模块。

### 本地测试

```sh
# Node 24: 内存 D1 + 真实 worker bundle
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

浏览器：

```powershell
$env:CHROMIUM='C:\Program Files\Google\Chrome\Application\chrome.exe'
python tests/phase1-ui.py
python tests/phase2-ui.py
python tests/phase2-weak-ui.py
python tests/phase2-phrase-ui.py
python tests/phase2-plan-ui.py
```

`tests/fixture.mjs` 启动内存 D1 + 真实 `_worker.js`，并在进程内把请求注入固定测试 Token；它不是生产部署脚本，不能把 `FIXTURE_PORT` 暴露到公网。

### 部署（文档声明，本轮未执行）

1. `wrangler login`，`wrangler d1 create study-atlas`，`wrangler d1 execute ... --file=database/init.sql`。
2. 创建两个 Pages 项目：前端输出 `web`，后端输出 `api`；后端绑定 `DB`，设置 `ORIGIN`、`TOKEN`，可选 `AI`、`AI_ENABLED`、`AI_SECRET`。
3. 先发布 API，再发布 Web；验证 `/api/health`、学科列表、发布/交卷、AI 状态。
4. Preview 不绑定生产库/生产凭证。

README 有一处不一致：部署章节说“构建命令留空”，前文又说 Pages 后端建议 `npm ci && npm run build:api`。实际仓库提交了 `api/_worker.js`，留空可用；但只要改 `backend/`，必须重新构建。

### 数据库迁移

新库：`database/init.sql`。
已有 Phase 2 → Phase 3：`upgrade-6.0.sql` → `help-6.sql` → `upgrade-6.1.sql`（具体执行顺序见 02）。
如果曾执行过早期 Phase 3 预览：先运行一次 `upgrade-6.1-preview.sql` 补计价列，再运行当前 `upgrade-6.1.sql`；该预览修复不可重复执行。
回滚：先回退 API/Web，再按 `rollback-6.0.sql` / `rollback-6.1.sql`；新事件表默认保留。

## 7. 生产版本与本地版本差异

| 维度 | 本地 | 远端/生产 |
| --- | --- | --- |
| 源码 | `a4d6320` + 本轮交底文档 | `origin/main` 为 `aa1105e`；生产无法确认 |
| 包版本 | `6.1.0-phase3` | 未知 |
| 数据库 | 测试使用 `init.sql` 全量 schema；本地 D1 未提交 | 正式库版本未知；文档称 QA/正式部署 BLOCKED |
| AI | 代码有完整 API/Mock；无真实 QA Binding | 未验证；没有生产 AI 调用证据 |
| 前端 | 当前 `web/` 版本；含新词汇夜航 | 无法确认 CDN/Pages 部署资源版本 |
| 结论 | 本地全貌可按源码审计 | 不能声称生产功能/数据状态 |

`README` 的公开域名和 `web/js/app.js` 的默认 API 地址是目标/历史部署信息，不是本轮生产核验结果。

## 8. 三阶段完成度

### 第一阶段（提交 `4573a0a` 等）

`[已实现]`：

- reason 枚举、`/solo-audit`、`newIds` 修复、首轮/同轮/90 秒/猜测/提示/订正/搁置判定审计。
- 旧 `/practice` 与新 `/folio` 状态/事件兼容；删除和冲突保护。
- 测试：`solo-reasons.mjs`、`compile-plan.mjs`、`ai.mjs`、`learning.mjs`、`studio.mjs` 等。

### 第二阶段（`3dbaadb`、`4455776`、`4425f73` 等）

`[已实现]`：

- 九能力、`word_ability`、`word_events`、L0–L5、FSRS-6、`word_meta`。
- 短语、词形、语境表、学习会话、`learner_settings`。
- `/folio`、`/study/plan`、`/meta/learning`、`/phrases`、`/forms`、`/study/context`、`/study/feedback`。
- 前端词汇夜航/发牌/题型/结算/计划；`night.js`、`folio.js`、`stage.js`。
- 90 天预算调度、积压、延期、保持率模拟。
- 旧 `/practice` 兼容镜像；旧词库/试卷不受新引擎强制改写。

`[建议]`：第二阶段仍有“旧词卡练习/旧统计视图”和“新事件表”双轨，后续应统一（见 08）。

### 第三阶段（`6a00693`、`101140e`、`a2a27d4`、`280259f`、`3024e1c`、`a4d6320`）

`[已实现]`：

- 统一 `backend/ai` 服务层、Workers AI 官方模型价目表、默认 `@cf/qwen/qwen3.8-27b`。
- `AI_ENABLED`/`AI_SECRET`/`TOKEN` 权限；Workers 应用 Neurons 预算（默认 7,000）、UTC 日切、预留/结算、并发/调用数。
- 第三方 OpenAI Compatible（含百炼/兼容网关）Key AES-GCM、服务商 CRUD、模型列表、测试连接、默认切换。
- 第三方独立 `ai_cost_budget`/`ai_cost_usage`、币种/单价/缓存价/每日费用上限、价格未知拒绝、免费确认。
- 缓存、请求去重、输出 validator、超时/错误降级。
- Base URL HTTPS/内网/保留地址/重定向防护。
- 迁移与 Mock/成本测试。

`[已实现未验证]`：

- 真实 Workers AI 调用（没有 QA Binding/授权部署）。
- 第三方真实服务商连通性（仅 Mock；没有真实 Key）。
- 第三方服务商前端管理界面（后端接口存在，网页没有）。

`[未实现]`：Phase 4 Analytics Engine、Phase 5 智能教学/游戏化、Phase 6 管理界面。

## 9. 关键接口分组

| 分组 | 代表路由 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| 公共 | `GET /api/health`、`GET /api/check` | 无/协议 | 健康与协议版本 |
| Owner 学习 | `GET/POST /api/folio`、`GET /api/study/plan`、`POST /api/study/plan` | `sy1_` | 词汇事件与计划 |
| Owner 词库 | `/words`、`/word`、`/phrases`、`/forms`、`/lesson`、`/word-batch` | `sy1_` | 词条/短语/资料 |
| Owner 试卷 | `/papers`、`/paper`、`/attempt`、`/result`、`/shelf`、`/mistakes` | `sy1_` | 旧题库主流程 |
| Owner 管理 | `/subject`、`/subject-delete`、`/erase`、`/rotate`、`/ai-key` | `sy1_` | 学科/删除/Token/AI Key |
| Owner AI 服务 | `/ai-service/*` | `sy1_`（仅 Owner） | 状态、任务、配置、服务商、成本 |
| 外部 AI | `/api/ai/...` | `sai_` | 查卷/发卷/重判等白名单；不开放学习写操作 |
| 日历/工具 | `/calendar`、`/mark`、`/plan`、`/training`、`/insights` | `sy1_`/部分 `sai_` | 打卡/考试计划/旧训练/统计 |

具体路由条件在 `backend/app.js:76-811`；外部 AI 白名单在 `backend/app.js:65`。

## 10. 尚未实现/未来方向

- Phase 4：Analytics Engine Binding、统一事件 emitter、SQL API 查询、14 项分析、采样权重、缓存/额度、D1 汇总。
- Phase 5：AI 例句/语境批量资源、易混词、动态挖空、真题、考试评估、报告、六种游戏化题型。
- Phase 6：管理 UI、统计/报告 UI、完整回归、QA、迁移/回滚演练、压缩包交付。

这些是计划状态，不是当前功能；详见 `06-analytics-research.md`、`07-gamification-research.md`。
