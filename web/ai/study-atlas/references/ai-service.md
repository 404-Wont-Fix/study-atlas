# Workers AI 服务层（6.1）

这是服务器端的增强内容服务，不替代现有教学 API。AI 只生成例句、翻译、语境、提示和基于事实的报告；**不判分、不计算掌握等级、不修改 FSRS 到期、不判断权限**。

## HTTP

- `GET /ai-service/status`：模型、应用级预算、调用数、缓存/超时配置。Owner 可读。
- `POST /ai-service/task`：`{task,input,requestId?}`。任务为 `example`、`translation`、`context`、`hint`、`report`。返回 `{ok,degraded,cached,result,reason?}`；额度不足、超时、输出无效或服务异常时 `degraded=true`，HTTP 仍为 200。
- `GET/POST /ai-service/config`：仅 Owner；应用级预算、模型允许列表、并发、调用数、缓存和开关。`n- `GET /ai-service/providers`、`POST /ai-service/providers`：添加/查看多个服务商；API Key 只在后端加密保存，不回传。支持 Workers AI、OpenAI Compatible（`/v1/chat/completions`）和预留 Gemini；明确拒绝 Anthropic 原生协议。`n- `POST /ai-service/providers/test`、`GET /ai-service/providers/models?id=`：测试连接和获取模型列表。`n- `POST /ai-service/providers/default`：切换默认服务商；`POST /ai-service/providers/delete` 删除。

## 预算与降级

- 默认 `AI_ENABLED=false`；必须同时具备 `AI` Binding、`AI_ENABLED=true` 和 `ai_config.enabled=true`。
- 单用户应用预算默认 7,000 Neurons/UTC 日；调用数和并发另有上限。
- 调用前按模型价格和最大输出保守预留；成功后按 usage 结算；超时/异常按保守成本结算。
- 先查持久缓存和请求去重；缓存命中不消耗 AI 预算。
- 不自动充值、不升级套餐；无可核算价格的模型拒绝启用。

## 第三方服务商\n\n- OpenAI Compatible Base URL 通常以 `/v1` 结尾；服务端拼接 `/chat/completions` 和 `/models`。\n- API Key 使用 `AI_SECRET` 派生的 AES-GCM 密钥加密后写入 D1；没有配置 `AI_SECRET` 时拒绝保存自定义 Key。\n- 自定义服务商需填写输入/输出成本（Neurons/百万 tokens，默认保守值 100,000/300,000）以继续执行应用预算保护。\n- Gemini 原生协议只保留类型和预留提示，当前不发起调用；Anthropic 原生协议不支持。\n\n## 数据边界

AI 输入只接受任务白名单内的最小字段；输出经过 JSON 解析、字段/长度/内容校验。拒绝执行输出中的代码、SQL 或指令，不把输出写回学习记录。
