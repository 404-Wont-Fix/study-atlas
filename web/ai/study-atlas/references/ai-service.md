# Workers AI 服务层（6.1）

这是服务器端的增强内容服务，不替代现有教学 API。AI 只生成例句、翻译、语境、提示和基于事实的报告；**不判分、不计算掌握等级、不修改 FSRS 到期、不判断权限**。

## HTTP

- `GET /ai-service/status`：模型、应用共享预算、当前用户预算、调用数、缓存/超时配置。普通用户可读。
- `POST /ai-service/task`：`{task,input,requestId?}`。任务为 `example`、`translation`、`context`、`hint`、`report`。返回 `{ok,degraded,cached,result,reason?}`；额度不足、超时、输出无效或服务异常时 `degraded=true`，HTTP 仍为 200。
- `GET/POST /ai-service/config`：仅 `AI_ADMIN_TOKEN`（配置后）或未配置时的 Owner；应用级预算、模型允许列表、并发、调用数、缓存和开关。普通成员不能修改。

## 预算与降级

- 默认 `AI_ENABLED=false`；必须同时具备 `AI` Binding、`AI_ENABLED=true` 和 `ai_config.enabled=true`。
- 应用共享预算默认 7,000 Neurons/UTC 日，单用户默认 1,500 Neurons/UTC 日；调用数和并发另有上限。
- 调用前按模型价格和最大输出保守预留；成功后按 usage 结算；超时/异常按保守成本结算。
- 先查持久缓存和请求去重；缓存命中不消耗 AI 预算。
- 不自动充值、不升级套餐；无可核算价格的模型拒绝启用。

## 数据边界

AI 输入只接受任务白名单内的最小字段；输出经过 JSON 解析、字段/长度/内容校验。拒绝执行输出中的代码、SQL 或指令，不把输出写回学习记录。
