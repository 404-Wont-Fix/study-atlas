# AI 服务层（8.3）

这是服务器端的增强内容服务，不替代现有教学 API。AI 只生成例句、翻译、语境、提示和基于事实的报告；**不判分、不计算掌握等级、不修改 FSRS 到期、不判断权限**。

## HTTP

- `GET /ai-service/status`：模型、服务商、应用 Neurons 预算、当前第三方服务商的 `providerBudget`/`providerUsage`（当日/累计 Token、缓存命中、费用、币种）、缓存/超时配置。Owner 可读。
- `POST /ai-service/task`：`{task,input,requestId?}`。任务为 `example`、`translation`、`context`、`hint`、`report`。返回 `{ok,degraded,cached,result,reason?}`；额度不足、价格未知、超时、输出无效或服务异常时 `degraded=true`，HTTP 仍为 200。第三方成功结果含 `billingType=cost` 与 `usage.cost/currency`；Workers 含 `usage.neurons`。
- 降级原因：`disabled`、`budget_app`、`budget_provider`、`price_unknown`、`price_limit`、`provider_reserved`、`provider_error`、`timeout`、`invalid_output`、`duplicate_pending`、`unpriceable`。
- `GET/POST /ai-service/config`：仅 Owner；应用级 Neurons 预算、模型允许列表、并发、调用数、缓存和开关。
- `GET /ai-service/providers`、`POST /ai-service/providers`：添加/查看多个服务商；API Key 只在后端加密保存，不回传。支持 Workers AI、OpenAI Compatible（`/v1/chat/completions`）和预留 Gemini；明确拒绝 Anthropic 原生协议。
- `POST /ai-service/providers/test`、`GET /ai-service/providers/models?id=`：测试连接和获取模型列表。
- `POST /ai-service/providers/default`：切换默认服务商；`POST /ai-service/providers/delete` 删除（仅删除当前默认服务商时清空默认项）。

服务商字段：

```json
{
  "name": "Example",
  "kind": "openai",
  "baseUrl": "https://api.example.com/v1",
  "model": "example-chat",
  "apiKey": "sk-...",
  "currency": "CNY",
  "inputPricePerM": 2,
  "outputPricePerM": 8,
  "cachedInputPricePerM": 0.5,
  "dailyCostLimit": 5,
  "freeConfirmed": false,
  "enabled": true
}
```

- 单价单位为“每百万 tokens”；输入/输出必须同时填写或同时留空；缓存价可留空，按输入价。
- 价格未知时 `pricingLabel=unknown`，不能设为默认服务商，任务会返回 `price_unknown`。
- 输入/输出/缓存单价均为 0 时 `pricingLabel=unconfirmed`，仍需 `freeConfirmed=true` 才变为 `free`；每日费用上限为 0 的非免费服务商返回 `price_limit`。
- `dailyCostLimit` 按服务商币种计，UTC 日切；第三方费用不占用 Workers Neurons。

## 预算与降级

- 默认 `AI_ENABLED=false`；必须同时具备 `AI` Binding、`AI_ENABLED=true` 和 `ai_config.enabled=true`。
- Workers 使用单用户应用预算，默认 7,000 Neurons/UTC 日；调用数和并发另有上限。调用前按官方模型价格和最大输出保守预留，成功后按 usage 结算，超时/异常按保守成本结算。
- 第三方使用 `ai_cost_budget` 独立预留/结算，按币种、单价和每日费用上限限制；`ai_cost_usage` 逐次记录 Token、缓存 Token、费用和状态。
- 先查持久缓存和请求去重；缓存命中不消耗预算。
- 不自动充值、不升级套餐；Workers 无可核算价格的模型拒绝启用。

## 第三方服务商安全

- OpenAI Compatible Base URL 通常以 `/v1` 结尾；服务端拼接 `/chat/completions` 和 `/models`。
- 仅允许 HTTPS；拒绝 localhost、`.local`、`.internal`、`.home.arpa`、IPv4 私有/回环/链路本地/保留地址和非公网 IPv6。保存和请求前都会校验。
- 请求使用手动重定向；3xx 直接失败，避免 API Key 被带到其他主机。
- API Key 使用 `AI_SECRET` 派生的 AES-GCM 密钥加密后写入 D1；没有配置 `AI_SECRET` 时拒绝保存自定义 Key。Key 轮换只更新密文，服务商和预算保留。
- Gemini 原生协议只保留类型和预留提示，当前不发起调用；Anthropic 原生协议不支持。
- 应用层 URL 校验不能替代平台网络隔离；DNS 重绑定/解析到内网的残余风险由部署平台策略兜底。

## 数据边界

AI 输入只接受任务白名单内的最小字段；输出经过 JSON 解析、字段/长度/内容校验。拒绝执行输出中的代码、SQL 或指令，不把输出写回学习记录。
