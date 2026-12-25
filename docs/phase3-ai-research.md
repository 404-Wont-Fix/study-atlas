# Phase 3 · Workers AI 官方资料核对

核对日期：2026-12-25。以下内容来自 Cloudflare 官方文档；本阶段不升级套餐、不启用付费服务。

## 计费与额度

- Workers AI 包含在 Workers Free 和 Paid 计划中，按 Neurons 计费；Paid 价格为 **$0.011 / 1,000 Neurons**。
- 免费额度为 **每天 10,000 Neurons**；超过后需要 Workers Paid。每日限额在 **00:00 UTC** 重置，和上海学习日不是同一个边界。
- 来源：https://developers.cloudflare.com/workers-ai/platform/pricing/

## 运行限制

- Text Generation 默认 **300 requests/minute**；需要 Paid 的前沿模型有自己的更低限额，标准 Workers AI 账单常见为 20 requests/minute。应用另外设置自己的并发和每日预算，不依赖平台限额作为保护。
- 错误码示例：`3007` timeout、`3036` daily free allocation exhausted、`3040` out of capacity。应用会将它们转为可降级结果。
- 来源：https://developers.cloudflare.com/workers-ai/platform/limits/ 、https://developers.cloudflare.com/workers-ai/platform/errors/
- Workers AI **没有本地模拟**；本地/开发调用会走远端并产生标准用量。自动化测试必须使用 Mock，真实绑定只在授权的 QA/部署环境进行小规模冒烟。
- 来源：https://developers.cloudflare.com/workers-ai/configuration/bindings/

## 本阶段模型决策\n\n2026-12-25 在本机执行 `npx wrangler ai models` 核对账户目录：默认 `@cf/google/gemma-4-26b-a4b-it`、`@cf/ibm-granite/granite-4.0-h-micro`、`@cf/meta/llama-3.3-70b-instruct-fp8-fast`、`@cf/qwen/qwen3.8-27b`、`@cf/openai/gpt-oss-20b`、`@cf/mistralai/mistral-small-3.1-24b-instruct` 可见。

默认使用当前账户目录可用、可核算的 `@cf/google/gemma-4-26b-a4b-it`；允许列表只包含当前目录可见且官方定价表有明确输入/输出价格的模型。预算按输入 token + 最大输出 token 保守预留，实际 usage 存在时再结算。

| 模型 | 官方输入 Neurons / M tokens | 官方输出 Neurons / M tokens |
| --- | ---: | ---: |
| `@cf/google/gemma-4-26b-a4b-it` | 9,091 | 27,273 |
| `@cf/ibm-granite/granite-4.0-h-micro` | 1,542 | 10,158 |
| `@cf/meta/llama-3.3-70b-instruct-fp8-fast` | 26,668 | 204,805 |
| `@cf/qwen/qwen3.8-27b` | 40,909 | 290,909 |
| `@cf/openai/gpt-oss-20b` | 18,182 | 27,273 |
| `@cf/mistralai/mistral-small-3.1-24b-instruct` | 31,876 | 50,488 |

来源：https://developers.cloudflare.com/workers-ai/platform/pricing/ （LLM model pricing）。

## JSON Mode 注意事项

Cloudflare JSON Mode 文档明确说明：JSON Schema 不能保证模型一定满足，失败会返回错误；且支持模型列表不等于所有模型。本实现不把 JSON Mode 作为唯一安全边界，仍会在服务端做严格 JSON 解析、结构校验、长度/内容校验和降级。

来源：https://developers.cloudflare.com/workers-ai/features/json-mode/

## 本阶段安全默认值

- `AI_ENABLED=false` 默认关闭；没有 `AI` Binding、没有完成预算/模型核验时不启用。
- 应用共享日预算默认 7,000 Neurons，保留 3,000 Neurons 作为共享安全余量；单用户日预算默认 1,500 Neurons。
- 不自动充值、不升级套餐、不开启 AI Gateway 付费功能。
- 任何 AI 失败、超时、额度不足、输出无效都返回降级结果，不阻断 `/folio`、`/study/plan` 等基础学习接口。
