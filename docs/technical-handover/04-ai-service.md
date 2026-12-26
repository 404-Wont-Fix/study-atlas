# 04 · 第三阶段 AI 服务架构

> 状态：`[已实现]`、`[已测试]`、`[已实现未验证]`、`[未实现]`、`[建议]`、`[无法确认]`。事实来自当前 `backend/ai/*`、`backend/app.js`、`tests/ai-*.mjs`，不是早期 Phase 3 设计稿。

## 1. 当前真正接入 AI 的功能

### 1.1 Workers AI / 第三方 AI 服务层

`[已实现]`，但**没有业务前端消费**：

- `POST /ai-service/task` 可以执行 `example`、`translation`、`context`、`hint`、`report` 五类任务。
- 这些任务只返回内容，不写 `word_ability`、不写掌握、不改 FSRS、不判分。
- 搜索 `runAITask`：只有 `backend/app.js:97` 的 `/ai-service/task` 路由调用；`web/` 没有任何 `ai-service/task` 调用。
- 因此当前网页的词汇例句、语境、提示、报告仍来自模板/人工数据，不是 Workers AI 自动生成。

### 1.2 外部 AI 出卷/复习（旧结构，不是 Workers AI）

`[已实现]`：

- 设置页/学习桌的出卷便笺复制指令；外部 ChatGPT 通过 Cloudflare D1 插件或 `/api/ai` + `sai_` 密钥读取学科、试卷、作答，按 `/publish` 发卷。
- `backend/app.js:60-66` 把 `sai_` 请求限制在 `words/publish/subject/category/regrade` 等白名单；不允许 AI 直接写学习进度、交卷、删除试卷。
- 这是**外部 AI 的使用说明/数据接口**，不是 `backend/ai/service.js` 的模型调用。

### 1.3 结论

| 能力 | 真实状态 |
| --- | --- |
| Workers AI 自动生成例句/翻译 | `[已实现]` 后端任务，`[未实现]` 业务接入/前端 |
| 第三方 OpenAI Compatible 调用 | `[已实现]` 后端，`[已实现未验证]` 真实 Key |
| AI 服务商管理 UI | `[未实现]` |
| 外部 AI 发卷/复盘 | `[已实现]` 旧通道，`[已测试]` Mock/旧接口 |
| AI 判分/改掌握/改 FSRS | `[未实现]`，明确禁止 |

## 2. 已实现但尚未被前端使用的 API

全部 `ai-service/*` 管理/任务能力：

| 方法/路径 | 作用 | 前端 |
| --- | --- | --- |
| `GET /ai-service/status` | 应用 Neurons 预算、当前 provider/cost budget/usage、缓存/超时配置 | 无 |
| `GET/POST /ai-service/config` | 应用级开关、模型/允许列表、Neurons、并发、调用数、缓存 | 无 |
| `POST /ai-service/task` | 五类内容任务 | 无 |
| `GET /ai-service/providers` | 服务商列表（Key 掩码） | 无 |
| `POST /ai-service/providers` | 新增/更新服务商、价格、币种、费用上限、加密 Key | 无 |
| `POST /ai-service/providers/delete` | 删除服务商；仅默认项删除时清默认 | 无 |
| `POST /ai-service/providers/test` | 测试连接（`/models`，不要求价格） | 无 |
| `GET /ai-service/providers/models?id=` | 模型列表 | 无 |
| `POST /ai-service/providers/default` | 切换默认 provider，校验价格/Key/启用 | 无 |

网页“系统设置 → AI 接入方式”管理的是旧的外部 AI `sai_` 密钥/插件连接（`web/js/app.js:264-285`），不是上述服务商配置。截图 `assets/10-settings-ai.png` 是这一真实 UI，不能宣称已有 AI 服务商管理页。

## 3. 完整调用链

```mermaid
sequenceDiagram
  participant C as Client/Owner
  participant R as app.js /ai-service/task
  participant S as ai/service.js
  participant P as ai/providers.js
  participant D as D1
  participant M as Workers AI / OpenAI
  C->>R: POST task,input,requestId
  R->>S: runAITask
  S->>D: loadAIConfig + cache/request lookup
  S->>P: resolveProvider(defaultProviderId)
  P->>D: ai_providers + decrypt AI_SECRET
  P-->>S: provider/model/price/baseUrl/key
  S->>D: ai_requests pending + budget reserve
  S->>P: chatProvider
  P->>M: env.AI.run or POST /chat/completions
  M-->>P: response + usage
  P-->>S: response/usage
  S->>S: parse JSON + validateTaskResult
  S->>D: settle budget + ai_usage/ai_cost_usage + ai_requests + ai_cache
  S-->>C: result or degraded
```

- API 路由在 `backend/app.js:90-124`；统一服务在 `backend/ai/service.js:278-391`。
- `resolveProvider` 选择 `defaultProviderId`；没有默认时使用 Workers Binding（`providers.js:186-212`）。
- 第三方 `chatProvider` 只支持 `/chat/completions` 和 `/models`；Workers 使用 `env.AI.run(...)`。
- 费用/预算写入在 `service.js:305-369`。

## 4. Workers AI 默认模型和可配置模型

默认：

```text
@cf/qwen/qwen3.8-27b
```

官方允许列表（`backend/ai/models.js`）：

- `@cf/qwen/qwen3.8-27b`
- `@cf/ibm-granite/granite-4.0-h-micro`
- `@cf/meta/llama-3.3-70b-instruct-fp8-fast`
- `@cf/google/gemma-4-26b-a4b-it`
- `@cf/openai/gpt-oss-20b`
- `@cf/mistralai/mistral-small-3.1-24b-instruct`

这些模型的 Neurons 价格硬编码在 `MODEL_PRICING`，官方核对日期 `2026-12-25`。`paidOnly` 当前都为 false，但模型目录/价格可能变化，部署前必须重新核对。默认 `@cf/qwen/qwen3.8-27b` 官方价：40,909 input Neurons/M、290,909 output Neurons/M。

## 5. 第三方接口兼容范围

| 能力 | 支持 |
| --- | --- |
| Base URL | HTTPS，通常以 `/v1` 结尾；服务端拼 `/chat/completions`、`/models` |
| 认证 | `Authorization: Bearer <apiKey>` |
| 请求 | `model`, `messages`, `max_tokens`, 白名单参数（temperature/top_p/top_k/presence_penalty/frequency_penalty/max_tokens） |
| 响应 | `choices[0].message.content`（字符串）+ 可选 `usage` |
| usage 缓存字段 | `cached_tokens`、`prompt_tokens_details.cached_tokens`、`prompt_cache_hit_tokens` |
| 流式 | **不支持** |
| 工具/函数调用 | **不支持** |
| OpenAI JSON Schema / structured outputs | **不支持**；只解析文本 JSON |
| Anthropic 原生 | **不支持**，保存时拒绝 |
| Gemini 原生 | **预留**，`AI_GEMINI_RESERVED`，当前不发起调用 |
| 模型列表 | 只读 `/models`，最多 200 个；不是所有兼容网关都实现 |
| 真实连通性 | 仅 Mock，`[已实现未验证]` |

## 6. 模型选择、切换、重试与降级

- 选择顺序：`ai_config.defaultProviderId` > Workers 默认（无默认 provider）。
- 默认 provider 必须启用、非 Gemini；第三方还必须通过价格/上限/Key 校验。
- `/ai-service/providers/default` 切换；删除当前默认时才清空默认；删除其他 provider 不清空。
- 模型允许列表在 `updateAIConfig` 校验：模型必须 priced 且在 `allowedModels`。
- **没有自动重试**。`chatProvider` 只调用一次；超时/错误直接返回 degraded。
- **没有跨 provider 自动 fallback**；默认 provider 失败不会自动改走 Workers。`fallback()` 只返回 `degraded:true`。
- 降级原因：`disabled`、`budget_app`、`budget_provider`、`price_unknown`、`price_limit`、`provider_reserved`、`provider_error`、`timeout`、`invalid_output`、`duplicate_pending`、`unpriceable`。
- 客户端可自行以新 `requestId` 重试；同一 requestId 成功则缓存，pending 则 `duplicate_pending`。

## 7. 缓存结构、键、有效期、更新/失效

`ai_cache`（`database/init.sql:1088`）：

```text
cache_key TEXT PK
task, model, prompt_version, result_json, expires, hits, created
```

- key：SHA-256(`task\nprovider.id\nmodel\nprompt_version\ninputJSON`)（`service.js:303`）。
- `prompt_version` 来自 `tasks.js` 的 `example-v1`、`context-v1` 等；改 validator/prompt 必须提升版本。
- TTL：默认 14 天，可配 1–90 天；`expires = now + ttl`。
- 命中：不调用模型，不消耗 AI 预算；`hits++`。
- 成功写入使用 `ON CONFLICT DO UPDATE` 覆盖同 key；不是内容版本表。
- 过期清理只在成功任务后执行 `DELETE expires<=now`；没有后台定时清理。
- 容量上限默认 200，可配 10–1000；成功任务后按 `created DESC` 删除超额。
- `ai_requests` 也保存单次结果并可按 request key 命中，过期时间 `max(3600, cacheTtlDays*86400)`；pending 无超时清理。

## 8. 输出结构校验与错误处理

`backend/ai/tasks.js`：

- 输入清洗：example/context/hint 需要 word + meaning；translation 需要 ≤700 字；report 需要 title + facts（≤12）。
- 固定 system prompt 要求只返回 JSON；不把 JSON mode 当作安全边界。
- `parseJSONResponse` 去掉 Markdown code fence，再 `JSON.parse`；JSON 非法 → `AI_INVALID_OUTPUT`。
- validator：
  - example/context：sentence/translation 非空、≤240，英文句子必须包含目标 word；
  - translation：translation 非空、≤600；
  - hint：hint 非空、≤180；
  - report：summary ≤500、actions ≤3、每项 ≤160。
- 校验失败：返回 `degraded:true, reason:'invalid_output'`，不写缓存，结果不写学习记录。
- 模型输出不会执行 SQL/代码；服务层不把 output 当指令。

## 9. 人工编辑、重新生成、版本管理

- **没有** AI 结果编辑界面/API；没有 `draft` 内容表。
- **没有** 内容版本管理；只有 `prompt_version` 和 `ai_cache` 覆盖。
- **没有**“重新生成并保留旧版本”的语义；新 requestId 或清缓存可重新生成，旧结果被覆盖或保留为不同 cache key（取决于输入/provider/model）。
- AI 生成内容当前不进入 `vocabulary`/`word_contexts`；人工编辑只针对词条 `meaning/example/lesson info` 和短语，不是 AI 结果。

## 10. 7,000 Neurons 预算的实际计算

默认配置（`service.js:12-26`）：

```json
{
  "appDailyNeurons": 7000,
  "concurrency": 2,
  "maxCallsPerApp": 200,
  "maxOutputTokens": 600,
  "maxInputChars": 4000,
  "timeoutMs": 12000,
  "cacheTtlDays": 14
}
```

- 日切：`utcDay(now)`，不是上海学习日。
- 估算输入 token：`ceil(字符数/4)` 对 system+user+inputJSON；`estimateTokens`（`models.js`）。
- 预留（保守）：

```text
reserve = ceil(inputTokens * inputNeuronsPerM / 1e6
             + max_tokens * outputNeuronsPerM / 1e6)
```

- 实际（usage 存在）：

```text
actual = ceil(prompt_tokens * inputNeuronsPerM / 1e6
             + completion_tokens * outputNeuronsPerM / 1e6)
```

- `reserve` 最少 1；`ai_budget` 原子条件：`reserved+spent+reserve<=appDailyNeurons` 且 `in_flight+1<=concurrency` 且 `calls+1<=maxCallsPerApp`。
- 成功后 `settleScope` 释放 reserve、增加 spent；错误/超时/usage 缺失时 `actual` 初始为 reserve，所以**也会按保守预留计入 spent**。
- 7,000 是应用预算，不是 Cloudflare 的 10,000 免费额度；Cloudflare 免费额度/计费是另一个边界。
- 缓存命中不扣预算；重复 pending 不扣。

## 11. 第三方费用单位与公式

- 单位：每百万 tokens，币种在 provider 上（USD/CNY/EUR/JPY/HKD）。
- 预留（保守）：`(inputEstimate * inputPrice + max_tokens * outputPrice) / 1e6`，使用输入价计算全部输入、不享受缓存折扣。
- 实际：

```text
cost = ((input - cached) * inputPrice
        + cached * cachedPrice
        + output * outputPrice) / 1e6
```

- `cachedPrice` 未填时等于 `inputPrice`；`cached` 取 `usage.cached_tokens` / `prompt_tokens_details.cached_tokens` / `prompt_cache_hit_tokens`。
- `ai_cost_usage` 逐行保存 `currency`、`input/output/cached_tokens`、三项单价、`cost`、`status`。
- 价格未知：`AI_PRICE_UNKNOWN`，不能设为默认/调用；零价免费必须 `freeConfirmed`；非免费且 `dailyCostLimit<=0` → `AI_PRICE_LIMIT`。

### 已确认的币种聚合缺陷

复现：同一 provider 先 USD 调 1 次，随后把 provider 改为 CNY 再调 1 次；`ai_cost_usage` 两行分别为 USD 0.024、CNY 0.024；`/ai-service/status` 返回：

```json
{"providerCurrency":"CNY","providerUsage":{"period":{"currency":"CNY","calls":2,"cost":0.048}}}
```

`getCostUsage`（`service.js:119-132`）只按 `provider_id/period` 求和，不按 `currency` 分组；`reserveCost` 的 UPDATE 也没有刷新 `ai_cost_budget.currency`。因此：

- 历史行币种是正确的；
- **当前状态聚合不正确**，把 USD 和 CNY 当成同一币种；
- 修改现有 provider 币种会造成预算/费用口径混淆。

建议修复前禁止修改已有历史 provider 的币种，或按 `currency` 分组返回；正式启用第三方付费前必须解决。见 08 P1。

## 12. 并发调用如何避免预算超支

- Workers：`reserveScope` 条件 UPDATE 是原子的；D1 单库串行写入，多个并发请求只能有一个满足余额/并发条件。
- 第三方：`reserveCost` 同构，按 `provider_id/period` 隔离；不同 provider 不共享预算。
- 初次并发插入：`INSERT` 失败被捕获为 false（`try/catch`），不会超卖；但会返回预算不足而不是重试。
- `in_flight` 在结算时减 1；如果 Worker 在预留后被终止，没有回收任务，可能永久占用（P1/P2）。
- `calls` 递增也在同一 UPDATE；`maxCallsPerApp` 是应用级/第三方 provider 调用的上限（代码用 provider 的 budget 行，但 `config.maxCallsPerApp` 共享）。
- 没有跨 provider 的全局第三方预算；每个 provider 独立。

## 13. 失败、流式中断、缺失 usage 的费用

| 情况 | 费用 |
| --- | --- |
| HTTP/网络错误、超时、无 usage | `actual` 保持 `reserve`，按保守预留结算并记 `status=error` |
| 有 usage 但 JSON/validator 无效 | 先按 usage 算 `actual`，再 status error；结果不缓存 |
| skip/正常? | AI 服务没有“skip”；任务失败统一 fallback |
| 流式中断 | 服务层**不支持流式**；若上游仍返回无 usage，按 reserve 计费 |
| 预算不足 | 不调用模型，`ai_requests status=error`，不写 usage；返回 `budget_app`/`budget_provider` |
| 价格未知 | 不进入 reserve/调用；无费用行 |
| 免费 provider | reserve=0、actual=0；`ai_cost_usage` 记 0 |

这不是精确账单：真正的第三方账单可能按上游计量，当前是**应用侧保守预算/估算**。

## 14. 不同币种历史费用如何独立统计

数据库层面：`ai_cost_usage.currency` 每行保存调用时币种，单价也逐行保存，**可以**按 `provider_id + currency + period` 独立聚合。

应用层面：当前 `/ai-service/status` 的 `providerUsage` 未按币种分组，**不能**直接用于多币种历史；如要正确统计，应：

1. 保持 provider 币种不可变（推荐先做）；或
2. 按 currency `GROUP BY` 返回数组，并在 UI 分币种显示；预算也应按币种独立。
3. 不要把不同币种直接相加。

## 15. Owner Token、模型 Key、加密主密钥的保护

| 秘密 | 存储/保护 |
| --- | --- |
| Owner Token | 环境变量 `TOKEN`，客户端发送 `sy1_`；D1 `owner_auth.digest` 只存摘要；`/rotate` 生成新值，旧值失效；不存明文 |
| 外部 AI Key | `sai_` 独立；`atlas_ai_access.digest` 只存摘要；`/ai-key` 只返回一次明文 |
| 第三方 provider Key | `AI_SECRET`（至少 16 字符）派生 SHA-256 → AES-GCM；D1 只存 `v1.base64(iv).base64(cipher)` |
| Workers AI | 不需要 Key；使用 Cloudflare Binding `AI` |
| AI_SECRET 缺失 | `encryptSecret/decryptSecret` 返回 503；第三方 Key 不能保存/调用 |
| 前端 | 不回传 `api_key_cipher`/明文；`hasKey`/掩码仅用于展示 |
| 日志 | 当前代码没有把 Token/Key 写入日志；错误信息也不回显 Key |

边界：Worker 运行时可读取环境秘密；Cloudflare 账户级安全、日志、D1 访问控制不在应用内。不要把 `AI_SECRET` 和 `TOKEN` 写进仓库/文档。

## 16. 是否支持生成结构化词汇学习资源

**当前不支持完整的结构化词汇资源生成**：

- `tasks.js` 只允许五类输出：例句+翻译、翻译、提示、报告；没有 `word`、`pos`、`ipa`、`syllables`、`senses[]`、`confusables[]`、`parts[]` 等 schema。
- `word_contexts` 可存 `options/answer_key/explanation`，但 AI 服务没有写入该表的任务/路由；`study/context` 只读预置 verified 行。
- `word_forms`/`phrases` 由人工/API 写入，不由 AI 服务自动写入。
- 可以加上任务白名单和 validator 实现“结构化词汇资源”，但这是 Phase 5/建议，不是现状。

## 17. AI 完全不可用时基础学习能否完整运行

**能**，前提是不使用需要 AI 的旧出卷功能：

- `/folio`、`/study/plan`、`/practice`（旧兼容）、试卷读取/交卷/结果、词库/日历/统计均不依赖 `backend/ai/service.js`。
- `AI_ENABLED=false` 时 `/ai-service/task` 返回 HTTP 200 + `degraded`，不会阻断页面。
- 旧出卷是外部 AI/用户主动操作，不是基础学习必须；没有新试卷时仍可复习已有词/卷。
- 唯一需要外部 AI 的用户流程是“出卷便笺复制指令 → 外部 AI 发布”，它不是核心学习 API。

已测：`tests/ai-service.mjs` 在无 Binding/无配置时 status `enabled:false`；`AI_ENABLED=false` 的 fallback 通过。

## 18. 验收证据与缺口

### 18.1 AI 异常降级

`node tests/ai-service.mjs`（本轮实测 PASS）覆盖：

- `duplicate_pending`（`tests/ai-service.mjs:49`）
- `appDailyNeurons=1` → `budget_app`（`:59`）
- 并发 `budget_app`（`:68`）
- 上游抛异常 → `provider_error`（`:75`）
- 非 JSON → `invalid_output`（`:80`）
- 1000ms 超时 → `timeout`（`:84-86`）
- 应用调用数上限 → `budget_app`（`:109`）
- 无 AI 环境 → 降级（`:117` 附近）

### 18.2 预算耗尽

- Workers：`ai-service.mjs` 的 `appDailyNeurons=1` 和 `maxCallsPerApp=1` 用例 PASS。
- 第三方 provider：**现有仓库测试没有专门的 `budget_provider` 断言**（这是测试盲区）。本轮另用临时 Worker + 内存 D1 验证：把 `dailyCostLimit=0.0005` 设在保守预留以下，第一次调用返回 `degraded:true, reason:'budget_provider'`；没有产生 `ai_cost_usage` 行。该临时脚本不在仓库。
- 结论：Provider 预算分支可工作；但应在 Phase 4 前补成正式回归测试。

### 18.3 原 `browser.py` 基线

**没有解决。** 本轮执行：

```text
python tests/browser.py
→ 在 tests/browser.py:56 的 answer() 中
  q.opts.findIndex(...) TypeError: Cannot read properties of undefined
```

原因不是页面崩溃，而是旧脚本假设每道题都有选择题 `q.opts`；当前引擎在候选不足/拼写/回忆/听写/语境等场景会返回 `q.mask`、`q.opts=undefined` 或输入题，脚本没有覆盖。5 个阶段 UI 测试已覆盖这些场景的一部分；不能说主基线已修复。

### 18.4 5 个浏览器测试覆盖范围

| 测试 | 覆盖 | 结果 |
| --- | --- | --- |
| `tests/phase1-ui.py` | 进入词汇页、加入新词、发牌/收牌、初识练习、`fxSkip` → 服务端 reason `skipped`、solo=false、kind 词义 | PASS |
| `tests/phase2-ui.py` | 首轮 deal + 英选中 + 拼写；所有首轮非独立；等待 95s 新一轮达到 L2 | PASS |
| `tests/phase2-weak-ui.py` | 制造真实错误、结算出现薄弱入口、等待约 100s 后薄弱练习产生 solo | PASS |
| `tests/phase2-phrase-ui.py` | 创建短语、词库短语入口、`entryType=phrase`、短语选择题 | PASS |
| `tests/phase2-plan-ui.py` | 调用 `/study/plan`、新词目标/items、从计划进入发牌 | PASS |

不覆盖：真实网络失败、真实 Workers AI、多浏览器/多设备同步、暂停/刷新/跨日完整链路、所有题型截图（截图是额外本地验证）。

### 18.5 真实 Workers AI Binding 缺少条件

BLOCKED，缺少：

- Cloudflare 账户中可用的 Workers AI 授权/配额。
- 后端 Pages 项目的 `AI` Binding。
- 真实 D1 绑定/迁移后的 QA 库。
- `TOKEN`、`AI_ENABLED=true`、`AI_SECRET`（第三方才需要）等环境配置。
- 不操作正式的授权和可回滚的 QA 部署。
- Workers AI 本地开发也要走远端/消耗额度；不能用静态 Mock 冒充真实冒烟。

当前仓库只有 `wrangler.toml.example`，没有真实 `wrangler.toml`/账户/项目/D1 ID。`[无法确认]` 生产 Binding 是否存在。

### 18.6 第三方服务商前端

**没有完整前端界面**：

- 只有旧的“AI 接入方式/管理 AI 密钥”面板，管理 `sai_` 外部 AI 凭证。
- `/ai-service/providers*` 全是 API，无表单、列表、测试、切换默认、价格/币种/上限 UI。
- 截图 `assets/10-settings-ai.png` 只能证明旧 AI 接入面板，不是服务商管理。

### 18.7 Base URL 防护范围与限制

`backend/ai/providers.js:52-108`、`228-241`：

| 防护 | 范围 |
| --- | --- |
| 协议 | 仅 `https:` |
| URL 凭证/查询/片段 | 拒绝 username/password/query/hash |
| 主机名 | `localhost`、`*.localhost`、`*.local`、`*.internal`、`*.home.arpa` |
| IPv4 | `0/8`、`10/8`、`127/8`、`169.254/16`、`172.16/12`、`192.168/16`、`100.64/10`、`192.0.0/24`、`192.0.2/24`、`192.88.99/24`、`198.18/15`、`198.51.100/24`、`203.0.113/24`、`224/4`+ |
| IPv6 | 只允许 `2000::/3` 公网；拒绝 `::`、IPv4-mapped、ULA/link-local/文档段等 |
| 重定向 | `redirect:'manual'`，收到 3xx 直接失败，避免 Authorization 跨主机 |
| 调用前再次校验 | 保存时 + 每次 `safeFetch` |

**已知限制**：

- 不做 DNS 解析/预解析，无法阻止“公网域名解析到私网”的 DNS rebinding；依赖 Cloudflare 网络/出口策略。
- 不限制端口（HTTPS 任意端口可填），不限制路径深度，不做证书 pinning。
- 允许公网 IPv6/IPv4 字面量；不做域名信誉/allowlist。
- 没有对 provider 响应体大小、content-type、重定向链做通用下载限制（只读 `/models`/chat，仍有响应体积风险）。
- 这些是应用层防护，不是完整 SSRF 网关；真实启用第三方前应在 QA 复核 Cloudflare egress 行为。

## 19. 结论

第三阶段的服务层代码和本地 Mock 证据可支撑“后端能力已实现”；但**不能**把它当作“AI 已接入学习”或“真实第三方可用”。前端、真实 Binding、provider 预算正式回归和币种聚合修复是验收前的主要缺口。
